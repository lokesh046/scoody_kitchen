import logging
from datetime import datetime, timezone, timedelta

from app.core.agora_vendor.RtcTokenBuilder2 import RtcTokenBuilder, Role_Publisher
from app.core.config import settings

logger = logging.getLogger("app.agora")


def generate_agora_token(consultation, user) -> tuple[str | None, str | None, int | None]:
    """
    Generates an Agora RTC token scoped to this exact consultation's channel.
    Returns (token, channel_name, uid) if configured and allowed, otherwise (None, None, None).

    Replaces app/core/jitsi.py's generate_jaas_token -- same status gating and strict join-window
    logic, but Agora's token format fixes a real gap the old self-hosted Jitsi JWT had: that
    token's "room" claim was a wildcard ("*"), so ANY issued token could authenticate into any
    room on the server, not just the one it was meant for -- the only real protection was that
    room names were hard-to-guess UUIDs (security by obscurity). Agora's AccessToken2 has no
    wildcard option: it's cryptographically bound to one exact channel_name, so a token issued
    for consultation A's channel is rejected by Agora itself when used against consultation B's
    channel, by construction, not by convention.
    """
    # 1. Enforce Consultation Status
    raw_status = consultation.status.value if hasattr(consultation.status, "value") else str(consultation.status)
    status_str = raw_status.upper()
    if status_str in ["CANCELLED", "COMPLETED"]:
        logger.warning(f"Denied Agora token: Consultation #{consultation.id} status is {status_str}.")
        return None, None, None

    # 2. Enforce Strict Server-Time Window (same 15-min-early / 15-min-grace shape as jitsi.py)
    now = datetime.now(timezone.utc)
    sched_dt = consultation.scheduled_at
    if sched_dt.tzinfo is None:
        sched_dt = sched_dt.replace(tzinfo=timezone.utc)
    else:
        sched_dt = sched_dt.astimezone(timezone.utc)

    duration_mins = consultation.duration_minutes or 30
    early_window = timedelta(minutes=15)
    grace_period = timedelta(minutes=15)

    earliest_join_dt = sched_dt - early_window
    latest_join_dt = sched_dt + timedelta(minutes=duration_mins) + grace_period

    if now < earliest_join_dt or now > latest_join_dt:
        logger.info(
            f"Denied Agora token: Outside allowed window for Consultation #{consultation.id} "
            f"(scheduled_at: {sched_dt.isoformat()}, now: {now.isoformat()})."
        )
        return None, None, None

    if not settings.AGORA_APP_ID or not settings.AGORA_APP_CERTIFICATE:
        logger.error("Agora not configured: AGORA_APP_ID / AGORA_APP_CERTIFICATE missing.")
        return None, None, None

    # Same channel name the old Jitsi path used (meeting_room_id, a uuid.uuid4() set at booking
    # time in consultation_service.py) -- reused as-is, no model/migration change needed. The
    # predictable f"consultation-{id}" fallback (for any pre-existing row without meeting_room_id
    # set) is no longer a security concern either way, since Agora's token is bound to this exact
    # name regardless -- it was only risky combined with Jitsi's wildcard, which doesn't exist here.
    channel_name = consultation.meeting_room_id or f"consultation-{consultation.id}"
    uid = user.id

    # Both the token itself and its one privilege (joining this channel) expire at the same
    # instant -- there's no reason for one to outlive the other here. Clamped to at least 1
    # second in case now lands exactly on latest_join_dt.
    expire_seconds = max(1, int((latest_join_dt - now).total_seconds()))

    token = RtcTokenBuilder.build_token_with_uid(
        settings.AGORA_APP_ID,
        settings.AGORA_APP_CERTIFICATE,
        channel_name,
        uid,
        Role_Publisher,
        expire_seconds,
        expire_seconds,
    )

    if not token:
        logger.error(
            f"Failed to generate Agora token for Consultation #{consultation.id} "
            "(build_token_with_uid returned empty -- check AGORA_APP_ID/AGORA_APP_CERTIFICATE are valid 32-char hex)."
        )
        return None, None, None

    return token, channel_name, uid

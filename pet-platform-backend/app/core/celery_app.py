from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "pet_platform_tasks",
    broker=settings.CELERY_REDIS_URL,
    backend=settings.CELERY_REDIS_URL,
    include=["app.tasks.notification_tasks"]
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    # The beat task below runs 96 times a day in a worker that otherwise
    # lives forever, so anything that leaks slowly accumulates for the life of
    # the container. Recycling the child process caps that.
    worker_max_tasks_per_child=500,
    beat_schedule={
        "check-expired-consultations-every-minute": {
            "task": "app.tasks.notification_tasks.check_and_complete_expired_consultations_task",
            # Every 15 min, not every minute: a query each minute kept the Neon
            # database awake 24/7. Consultations auto-complete after a 15 min grace
            # period, so this adds at most one extra interval of delay.
            "schedule": 900.0,
        },
        "cleanup-stale-pending-orders-every-15-min": {
            "task": "app.tasks.notification_tasks.cleanup_stale_pending_orders_task",
            # Same 15-min cadence as the consultations check above, for the same reason --
            # frequent enough that reserved stock from an abandoned checkout doesn't stay
            # locked for long, without querying Neon so often it stays awake 24/7.
            "schedule": 900.0,
        },
        "cleanup-unverified-users-daily": {
            "task": "app.tasks.notification_tasks.cleanup_unverified_users_task",
            "schedule": 86400.0,
        },
        # Account deletion: purge accounts past their 15-day grace period, then trim the archive.
        # Old login tokens (expired or used up, over 7 days old) are removed so those tables do not grow forever.
        "prune-old-login-tokens-daily": {
            "task": "app.tasks.notification_tasks.prune_old_login_tokens_task",
            "schedule": 86400.0,
        },
        "vaccination-reminders-daily": {
            "task": "app.tasks.notification_tasks.send_vaccination_reminders_task",
            "schedule": 86400.0,
        },
        "purge-deleted-accounts-daily": {
            "task": "app.tasks.notification_tasks.purge_deleted_accounts_task",
            "schedule": 86400.0,
        },
        "prune-deletion-archives-daily": {
            "task": "app.tasks.notification_tasks.prune_deletion_archives_task",
            "schedule": 86400.0,
        },
    },
)

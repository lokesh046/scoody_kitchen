from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.pagination import paginate_query
from app.models.consultation import Consultation
from app.models.doctor import Doctor
from app.models.doctor_earning import DoctorEarning
from app.models.enums import DoctorEarningStatus
from app.models.user import User


def record_doctor_earning(db: Session, consultation: Consultation) -> DoctorEarning | None:
    """
    Create the doctor-owed ledger row for a just-completed consultation.
    Idempotent — a consultation has at most one earning row, so this is safe
    to call from every code path that can transition a consultation to
    COMPLETED without risking a duplicate.
    """
    existing = db.scalar(
        select(DoctorEarning).where(DoctorEarning.consultation_id == consultation.id)
    )
    if existing is not None:
        return existing

    doctor = consultation.doctor
    if doctor is None:
        return None

    earning = DoctorEarning(
        consultation_id=consultation.id,
        doctor_id=doctor.id,
        amount=doctor.consultation_fee,
        status=DoctorEarningStatus.PENDING,
    )
    db.add(earning)
    db.commit()
    db.refresh(earning)
    return earning


def record_no_show_earning(db: Session, consultation: Consultation) -> DoctorEarning | None:
    """
    Create a NO_SHOW ledger row for a consultation neither side paid out for.
    Kept in the same ledger as PENDING/PAID rows (so a doctor/admin can see the
    full history and who was responsible — see Consultation.doctor_notes), but
    excluded from payable totals since no one is owed money for a missed session.
    """
    existing = db.scalar(
        select(DoctorEarning).where(DoctorEarning.consultation_id == consultation.id)
    )
    if existing is not None:
        return existing

    doctor = consultation.doctor
    if doctor is None:
        return None

    earning = DoctorEarning(
        consultation_id=consultation.id,
        doctor_id=doctor.id,
        amount=doctor.consultation_fee,
        status=DoctorEarningStatus.NO_SHOW,
    )
    db.add(earning)
    db.commit()
    db.refresh(earning)
    return earning


def get_earnings_paginated(
    db: Session,
    page: int = 1,
    limit: int = 20,
    doctor_id: int | None = None,
    status_filter: DoctorEarningStatus | None = None,
) -> dict:
    query = select(DoctorEarning).options(
        joinedload(DoctorEarning.doctor).joinedload(Doctor.user),
        joinedload(DoctorEarning.consultation).joinedload(Consultation.pet),
        joinedload(DoctorEarning.consultation).joinedload(Consultation.customer),
    )
    if doctor_id is not None:
        query = query.where(DoctorEarning.doctor_id == doctor_id)
    if status_filter is not None:
        query = query.where(DoctorEarning.status == status_filter)

    query = query.order_by(DoctorEarning.created_at.desc())
    return paginate_query(db, query, page=page, limit=limit)


def get_earnings_summary(db: Session) -> list[dict]:
    """One row per doctor: how much is pending vs already marked paid."""
    rows = db.execute(
        select(
            Doctor.id,
            User.first_name,
            User.last_name,
            Doctor.specialization,
            DoctorEarning.status,
            func.count(DoctorEarning.id),
            func.coalesce(func.sum(DoctorEarning.amount), 0),
        )
        .select_from(DoctorEarning)
        .join(Doctor, Doctor.id == DoctorEarning.doctor_id)
        .join(User, User.id == Doctor.user_id)
        .group_by(Doctor.id, User.first_name, User.last_name, Doctor.specialization, DoctorEarning.status)
    ).all()

    summary: dict[int, dict] = {}
    for doctor_id, first_name, last_name, specialization, status_value, count, amount in rows:
        entry = summary.setdefault(doctor_id, {
            "doctor_id": doctor_id,
            "doctor_name": f"Dr. {(first_name or '').strip()} {(last_name or '').strip()}".strip() or f"Doctor #{doctor_id}",
            "specialization": specialization,
            "pending_count": 0,
            "pending_amount": Decimal("0.00"),
            "paid_count": 0,
            "paid_amount": Decimal("0.00"),
            "total_amount": Decimal("0.00"),
        })
        if status_value == DoctorEarningStatus.PENDING:
            entry["pending_count"] = count
            entry["pending_amount"] = Decimal(amount)
        elif status_value == DoctorEarningStatus.PAID:
            entry["paid_count"] = count
            entry["paid_amount"] = Decimal(amount)
        entry["total_amount"] = entry["pending_amount"] + entry["paid_amount"]

    return sorted(summary.values(), key=lambda e: e["pending_amount"], reverse=True)


def get_my_earnings_summary(db: Session, doctor_id: int) -> dict:
    """Pending vs paid totals for a single doctor's own earnings view."""
    rows = db.execute(
        select(DoctorEarning.status, func.count(DoctorEarning.id), func.coalesce(func.sum(DoctorEarning.amount), 0))
        .where(DoctorEarning.doctor_id == doctor_id)
        .group_by(DoctorEarning.status)
    ).all()

    summary = {
        "pending_count": 0,
        "pending_amount": Decimal("0.00"),
        "paid_count": 0,
        "paid_amount": Decimal("0.00"),
        "total_amount": Decimal("0.00"),
    }
    for status_value, count, amount in rows:
        if status_value == DoctorEarningStatus.PENDING:
            summary["pending_count"] = count
            summary["pending_amount"] = Decimal(amount)
        elif status_value == DoctorEarningStatus.PAID:
            summary["paid_count"] = count
            summary["paid_amount"] = Decimal(amount)
    summary["total_amount"] = summary["pending_amount"] + summary["paid_amount"]
    return summary


def mark_earnings_paid(db: Session, earning_ids: list[int], admin_user_id: int) -> list[DoctorEarning]:
    earnings = db.scalars(
        select(DoctorEarning).where(DoctorEarning.id.in_(earning_ids))
    ).all()

    now_utc = datetime.now(timezone.utc)
    updated = []
    for earning in earnings:
        if earning.status == DoctorEarningStatus.PAID:
            continue
        earning.status = DoctorEarningStatus.PAID
        earning.paid_at = now_utc
        earning.paid_by_admin_id = admin_user_id
        updated.append(earning)

    db.commit()
    for e in updated:
        db.refresh(e)
    return updated

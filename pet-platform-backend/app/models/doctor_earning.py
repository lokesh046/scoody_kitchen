from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Numeric, func, Enum as SQLEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import DoctorEarningStatus


class DoctorEarning(Base):
    """
    What the platform owes a doctor for one completed consultation. The platform
    collects the full consultation fee itself (Razorpay, no Route/split transfer
    exists yet), so this is the ledger of what still needs to be paid out to the
    doctor separately — not a record of money that has already moved.
    """

    __tablename__ = "doctor_earnings"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    consultation_id: Mapped[int] = mapped_column(
        ForeignKey("consultations.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )

    doctor_id: Mapped[int] = mapped_column(
        ForeignKey("doctors.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Snapshot of doctor.consultation_fee at completion time, since the
    # consultation itself doesn't store the fee it was booked at.
    amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )

    status: Mapped[DoctorEarningStatus] = mapped_column(
        SQLEnum(
            DoctorEarningStatus,
            name="doctor_earning_status",
            values_callable=lambda enum: [item.value for item in enum],
        ),
        default=DoctorEarningStatus.PENDING,
        nullable=False,
        index=True,
    )

    paid_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        default=None,
    )

    paid_by_admin_id: Mapped[int | None] = mapped_column(
        ForeignKey("user.id", ondelete="SET NULL"),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    consultation = relationship("Consultation")
    doctor = relationship("Doctor")
    paid_by_admin = relationship("User")

    # Computed passthroughs so the API response can expose consultation
    # context (when it happened, who was in it) without duplicating that
    # data onto this row. Callers should eager-load consultation/pet/customer
    # to avoid a lazy-load per row.
    @property
    def consultation_scheduled_at(self) -> datetime | None:
        return self.consultation.scheduled_at if self.consultation else None

    @property
    def pet_name(self) -> str | None:
        return self.consultation.pet.name if self.consultation and self.consultation.pet else None

    @property
    def customer_name(self) -> str | None:
        if not self.consultation or not self.consultation.customer:
            return None
        user = self.consultation.customer
        full = f"{user.first_name or ''} {user.last_name or ''}".strip()
        return full or None

    @property
    def attendance_note(self) -> str | None:
        """The no-show reason recorded on the consultation, if any."""
        if self.status != DoctorEarningStatus.NO_SHOW:
            return None
        return self.consultation.doctor_notes if self.consultation else None

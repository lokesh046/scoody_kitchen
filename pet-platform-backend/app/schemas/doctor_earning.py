from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel

from app.models.enums import DoctorEarningStatus
from app.schemas.pagination import PaginatedResponse


class DoctorEarningResponse(BaseModel):
    id: int
    consultation_id: int
    doctor_id: int
    amount: Decimal
    status: DoctorEarningStatus
    paid_at: datetime | None
    paid_by_admin_id: int | None
    created_at: datetime
    consultation_scheduled_at: datetime | None = None
    pet_name: str | None = None
    customer_name: str | None = None
    attendance_note: str | None = None

    model_config = {"from_attributes": True}


class PaginatedDoctorEarningResponse(PaginatedResponse[DoctorEarningResponse]):
    pass


class DoctorEarningSummaryItem(BaseModel):
    doctor_id: int
    doctor_name: str
    specialization: str
    pending_count: int
    pending_amount: Decimal
    paid_count: int
    paid_amount: Decimal
    total_amount: Decimal


class MarkEarningsPaidRequest(BaseModel):
    earning_ids: list[int]


class MyEarningsSummaryResponse(BaseModel):
    pending_count: int
    pending_amount: Decimal
    paid_count: int
    paid_amount: Decimal
    total_amount: Decimal

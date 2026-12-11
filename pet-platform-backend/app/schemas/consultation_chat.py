from datetime import datetime

from pydantic import BaseModel, Field

from app.models.enums import UserRole


class ConsultationChatMessageCreate(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class ConsultationChatMessageResponse(BaseModel):
    id: int
    consultation_id: int
    sender_user_id: int
    sender_role: UserRole
    message: str
    created_at: datetime

    model_config = {"from_attributes": True}

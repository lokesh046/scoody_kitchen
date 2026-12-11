from datetime import datetime

from pydantic import BaseModel

from app.models.enums import UserRole


class ConsultationDocumentResponse(BaseModel):
    id: int
    consultation_id: int
    uploaded_by_user_id: int
    uploader_role: UserRole
    file_url: str
    file_type: str
    original_filename: str
    created_at: datetime

    model_config = {"from_attributes": True}

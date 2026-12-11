from datetime import datetime

from pydantic import BaseModel


class PetDocumentResponse(BaseModel):
    id: int
    pet_id: int
    uploaded_by_user_id: int
    file_url: str
    file_type: str
    original_filename: str
    created_at: datetime

    model_config = {"from_attributes": True}

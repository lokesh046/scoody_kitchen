from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, EmailStr, Field

class InsurancePetInput(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    pet_type: str = Field(min_length=1, max_length=20)  # Dog / Cat
    breed_details: str = Field(min_length=1, max_length=255)
    breed_category: str = Field(min_length=1, max_length=20)  # Small / Medium / Large
    dob: str = Field(min_length=1, max_length=20)
    age: str = Field(min_length=1, max_length=20)
    gender: str = Field(min_length=1, max_length=20)  # Male / Female
    body_colour: str = Field(min_length=1, max_length=100)
    pet_value: Decimal = Field(ge=Decimal("0"))
    has_rfid: bool
    rfid_number: str | None = Field(default=None, max_length=100)
    commercial_use: bool
    unique_identification_mark: str | None = Field(default=None, max_length=255)
    front_image_with_owner_url: str = Field(min_length=1, max_length=500)
    back_image_url: str = Field(min_length=1, max_length=500)
    left_image_url: str = Field(min_length=1, max_length=500)
    right_image_url: str = Field(min_length=1, max_length=500)

class InsuranceApplicationCreate(BaseModel):
    email: EmailStr
    pets: list[InsurancePetInput] = Field(min_length=1, max_length=20)

class InsuranceApplicationResponse(BaseModel):
    id: int
    user_id: int
    email: str
    pet_count: int
    pets_data: str
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

class InsuranceApplicationUpdateStatus(BaseModel):
    status: str = Field(min_length=1, max_length=50)

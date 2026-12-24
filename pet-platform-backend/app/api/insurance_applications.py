import json
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_role
from app.models.enums import UserRole
from app.models.user import User
from app.models.insurance_application import InsuranceApplication
from app.schemas.insurance_application import (
    InsuranceApplicationCreate,
    InsuranceApplicationResponse,
    InsuranceApplicationUpdateStatus,
)
from app.services.storage_service import get_storage_provider, validate_image_file

router = APIRouter(prefix="/insurance-applications", tags=["Pet Insurance"])

@router.post("/upload-document")
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Upload a pet photo (front-with-owner, back, left, right) to get its secure URL."""
    file_bytes = await file.read()
    validate_image_file(file, file_bytes)

    provider = get_storage_provider()
    doc_url = provider.upload_image(
        file_bytes=file_bytes,
        original_filename=file.filename or "pet-photo.jpg",
        content_type=file.content_type or "image/jpeg",
    )
    return {"url": doc_url}

@router.post("", response_model=InsuranceApplicationResponse)
def submit_application(
    application_data: InsuranceApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Submit a pet insurance application covering one or more pets."""
    app_record = InsuranceApplication(
        user_id=current_user.id,
        email=str(application_data.email).strip().lower(),
        pet_count=len(application_data.pets),
        pets_data=json.dumps([pet.model_dump() for pet in application_data.pets], default=str),
        status="PENDING",
    )
    db.add(app_record)
    db.commit()
    db.refresh(app_record)
    return app_record

@router.get("/mine", response_model=list[InsuranceApplicationResponse])
def get_my_applications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve the logged-in user's own insurance applications, newest first."""
    statement = (
        select(InsuranceApplication)
        .where(InsuranceApplication.user_id == current_user.id)
        .order_by(InsuranceApplication.created_at.desc())
    )
    return db.scalars(statement).all()

# ==================================================
# ADMIN MANAGEMENT ENDPOINTS
# ==================================================

@router.get("", response_model=list[InsuranceApplicationResponse])
def list_applications_admin(
    status_filter: str | None = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.ADMIN)),
):
    """Admin endpoint to retrieve all insurance applications."""
    query = select(InsuranceApplication)
    if status_filter:
        query = query.where(InsuranceApplication.status == status_filter.upper())
    query = query.order_by(InsuranceApplication.created_at.desc())
    return db.scalars(query).all()

@router.patch("/{application_id}/status", response_model=InsuranceApplicationResponse)
def update_application_status_admin(
    application_id: int,
    status_update: InsuranceApplicationUpdateStatus,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.ADMIN)),
):
    """Admin endpoint to update an insurance application's review status."""
    app_record = db.get(InsuranceApplication, application_id)
    if not app_record:
        raise HTTPException(status_code=404, detail="Insurance application not found.")

    new_status = status_update.status.upper()
    if new_status not in ["PENDING", "APPROVED", "REJECTED"]:
        raise HTTPException(status_code=400, detail="Invalid status. Allowed values: PENDING, APPROVED, REJECTED.")

    app_record.status = new_status
    db.add(app_record)
    db.commit()
    db.refresh(app_record)
    return app_record

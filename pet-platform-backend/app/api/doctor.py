from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.websocket_manager import manager
from app.dependencies.auth import require_roles
from app.models.enums import UserRole
from app.models.user import User
from app.schemas.doctor import DoctorResponse, DoctorUpdateSelf
from app.schemas.consultation_chat import ConsultationChatMessageCreate, ConsultationChatMessageResponse
from app.schemas.consultation_document import ConsultationDocumentResponse
from app.services.consultation_chat_service import create_chat_message, get_other_participant_user_id, list_chat_messages
from app.services.consultation_document_service import create_consultation_document, list_consultation_documents
from app.services.storage_service import (
    generate_consultation_document_key,
    get_storage_provider,
    validate_consultation_document_file,
)
from app.services.doctor_service import (
    get_doctor_by_user_id,
    update_doctor,
)
from app.models.enums import ConsultationStatus
from app.schemas.consultation import (
    ConsultationAuditResponse,
    ConsultationJoinResponse,
    ConsultationParticipantResponse,
    ConsultationResponse,
    ConsultationStatusUpdate,
    PaginatedConsultationResponse,
)
from app.services.consultation_service import (
    get_consultation_audit_summary,
    get_consultation_by_id,
    get_doctor_consultations,
    record_participant_join,
    record_participant_leave,
    update_consultation_status,
)
from app.core.agora_token import generate_agora_token
from app.schemas.doctor_earning import (
    MyEarningsSummaryResponse,
    PaginatedDoctorEarningResponse,
)
from app.services.doctor_earning_service import (
    get_earnings_paginated,
    get_my_earnings_summary,
)
from app.models.enums import DoctorEarningStatus

from app.schemas.doctor_availability import (
    BulkScheduleCreate,
    DoctorAvailabilityCreate,
    DoctorAvailabilityResponse,
    DoctorAvailabilityUpdate,
)
from app.services.doctor_availability_service import (
    create_availability,
    delete_availability,
    get_availability_by_id,
    get_doctor_availabilities,
    replace_doctor_schedule_bulk,
    update_availability,
)

from app.models.enums import HealthRecordType
from app.schemas.health_record import (
    HealthRecordCreate,
    HealthRecordResponse,
    HealthRecordUpdate,
    PetHealthHistoryResponse,
)
from app.services.health_record_service import (
    create_health_record_by_doctor,
    get_health_record_by_id,
    get_pet_health_records_for_doctor,
    update_health_record_by_doctor,
)
from app.schemas.pet_document import PetDocumentResponse
from app.services.pet_document_service import list_pet_documents_for_doctor


router = APIRouter(
    prefix="/doctor",
    tags=["Doctor"]
)


@router.get("/test")
def doctor_test(
    current_user: User = Depends(
        require_roles(UserRole.DOCTOR, UserRole.ADMIN)
    )
):
    return {
        "message": "Doctor access granted",
        "user_id": current_user.id,
        "role": current_user.role
    }


@router.get(
    "/me",
    response_model=DoctorResponse,
)
def get_doctor_me(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(UserRole.DOCTOR, UserRole.ADMIN)
    ),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor profile not found",
        )
    return doctor


@router.patch(
    "/me",
    response_model=DoctorResponse,
)
def update_doctor_me(
    update_data: DoctorUpdateSelf,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(UserRole.DOCTOR)
    ),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor profile not found",
        )
    try:
        return update_doctor(db, doctor, update_data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )


# ==================================================
# DOCTOR AVAILABILITY SELF-SERVICE
# ==================================================



@router.get(
    "/me/availability",
    response_model=list[DoctorAvailabilityResponse],
)
def get_my_availability(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR, UserRole.ADMIN)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")
    return get_doctor_availabilities(db, doctor.id)


@router.post(
    "/me/availability",
    response_model=DoctorAvailabilityResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_my_availability(
    availability_data: DoctorAvailabilityCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")
    try:
        return create_availability(db, doctor.id, availability_data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.put(
    "/me/availability/bulk",
    response_model=list[DoctorAvailabilityResponse],
)
def set_my_schedule_bulk(
    bulk_data: BulkScheduleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")
    try:
        return replace_doctor_schedule_bulk(db, doctor.id, bulk_data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.patch(
    "/me/availability/{availability_id}",
    response_model=DoctorAvailabilityResponse,
)
def update_my_availability(
    availability_id: int,
    update_data: DoctorAvailabilityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    rec = get_availability_by_id(db, availability_id)
    if rec is None or rec.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Availability record not found")

    try:
        return update_availability(db, rec, update_data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.delete(
    "/me/availability/{availability_id}",
    status_code=status.HTTP_200_OK,
)
def delete_my_availability(
    availability_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    rec = get_availability_by_id(db, availability_id)
    if rec is None or rec.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Availability record not found")

    delete_availability(db, rec)
    return {"message": "Availability record deleted successfully"}


# ==================================================
# DOCTOR CONSULTATION MANAGEMENT
# ==================================================

@router.get(
    "/consultations",
    response_model=PaginatedConsultationResponse,
)
def list_doctor_consultations(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    status_filter: ConsultationStatus | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR, UserRole.ADMIN)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    return get_doctor_consultations(
        db=db,
        doctor_id=doctor.id,
        page=page,
        limit=limit,
        status_filter=status_filter,
    )


@router.get(
    "/consultations/{consultation_id}",
    response_model=ConsultationResponse,
)
def get_doctor_consultation_detail(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR, UserRole.ADMIN)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    from app.core.cache import cache
    cache_key = f"consultation:detail:{consultation_id}:doctor:{doctor.id}"
    cached_data = cache.get(cache_key)
    
    if cached_data is not None:
        return cached_data

    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")
    
    from app.services.consultation_service import calculate_session_timing
    timing = calculate_session_timing(consultation)

    response_dict = ConsultationResponse.model_validate(consultation).model_dump()
    response_dict["can_join"] = timing["can_join"]
    response_dict["time_until_start_seconds"] = timing["time_until_start_seconds"]
    response_dict["time_remaining_seconds"] = timing["time_remaining_seconds"]
    response_dict["is_expired"] = timing["is_expired"]
    
    # Safe to cache metadata
    cache.set(cache_key, response_dict, ttl_seconds=10)
    return response_dict


@router.post(
    "/consultations/{consultation_id}/join",
    response_model=ConsultationJoinResponse,
)
def join_doctor_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR, UserRole.ADMIN)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")
    
    from app.services.consultation_service import calculate_session_timing, update_consultation_status
    timing = calculate_session_timing(consultation)
    if not timing["can_join"]:
        if timing["is_expired"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Consultation appointment window has expired.")
        if timing["time_until_start_seconds"] > 0:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Waiting room active. Consultation has not started yet.")
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Consultation is not active.")

    # Auto-transition to IN_PROGRESS upon doctor joining
    if consultation.status in (ConsultationStatus.CONFIRMED, ConsultationStatus.PENDING):
        update_consultation_status(db, consultation, ConsultationStatus.IN_PROGRESS)

    token, channel_name, uid = generate_agora_token(consultation, current_user)
    if not token:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Unable to issue meeting credentials.")

    raw_room = getattr(consultation, "meeting_room_id", None) or f"consultation-{consultation.id}"
    room_name = raw_room if raw_room.startswith("scooby-") else f"scooby-{raw_room}"

    sched_dt = consultation.scheduled_at
    if sched_dt.tzinfo is None:
        from datetime import timezone
        sched_dt = sched_dt.replace(tzinfo=timezone.utc)
    from datetime import timedelta
    latest_join_dt = sched_dt + timedelta(minutes=consultation.duration_minutes + 15)

    # Record participant telemetry
    try:
        record_participant_join(
            db=db,
            consultation_id=consultation.id,
            user_id=current_user.id,
            role="doctor",
            room_id=room_name,
        )
    except Exception as e:
        import logging
        logging.getLogger("app.doctor").warning(f"Failed to record doctor join telemetry: {e}")

    from app.core.config import settings
    return {
        "meeting_room_id": raw_room,
        "room_name": room_name,
        "agora_app_id": settings.AGORA_APP_ID,
        "agora_token": token,
        "channel_name": channel_name,
        "uid": uid,
        "is_moderator": True,
        "role": "moderator",
        "expires_at": latest_join_dt.isoformat(),
    }


@router.post(
    "/consultations/{consultation_id}/leave",
    response_model=ConsultationParticipantResponse | None,
)
def leave_doctor_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR, UserRole.ADMIN)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None and current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or (doctor and consultation.doctor_id != doctor.id and current_user.role != UserRole.ADMIN):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    return record_participant_leave(db=db, consultation_id=consultation_id, user_id=current_user.id)


@router.get(
    "/consultations/{consultation_id}/audit",
    response_model=ConsultationAuditResponse,
)
def get_doctor_consultation_audit(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR, UserRole.ADMIN)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None and current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or (doctor and consultation.doctor_id != doctor.id and current_user.role != UserRole.ADMIN):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    audit = get_consultation_audit_summary(db, consultation_id)
    if not audit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Audit records not found")
    return audit


@router.patch(
    "/consultations/{consultation_id}/status",
    response_model=ConsultationResponse,
)
def update_doctor_consultation_status(
    consultation_id: int,
    status_update: ConsultationStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR, UserRole.ADMIN)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    try:
        return update_consultation_status(
            db=db,
            consultation=consultation,
            new_status=status_update.status,
            doctor_notes=status_update.doctor_notes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


# ==================================================
# DOCTOR HEALTH RECORDS
# ==================================================



@router.get(
    "/pets/{pet_id}/health-records",
    response_model=PetHealthHistoryResponse,
)
def list_doctor_pet_health_records(
    pet_id: int,
    record_type: HealthRecordType | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    try:
        records = get_pet_health_records_for_doctor(
            db=db,
            doctor_id=doctor.id,
            pet_id=pet_id,
            record_type=record_type,
        )
        return {
            "pet_id": pet_id,
            "records": records,
        }
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc).strip("'"))


@router.get(
    "/pets/{pet_id}/documents",
    response_model=list[PetDocumentResponse],
)
def list_doctor_pet_documents(
    pet_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    try:
        return list_pet_documents_for_doctor(db, doctor.id, pet_id)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc).strip("'"))


@router.post(
    "/pets/{pet_id}/health-records",
    response_model=HealthRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_doctor_health_record(
    pet_id: int,
    create_data: HealthRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    if create_data.pet_id != pet_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="pet_id path parameter mismatch")

    try:
        return create_health_record_by_doctor(
            db=db,
            doctor_id=doctor.id,
            create_data=create_data,
        )
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc).strip("'"))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.get(
    "/health-records/{record_id}",
    response_model=HealthRecordResponse,
)
def get_doctor_health_record_detail(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    record = get_health_record_by_id(db, record_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Health record not found")
    if record.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Doctor cannot access health records created by another doctor")

    return record


@router.patch(
    "/health-records/{record_id}",
    response_model=HealthRecordResponse,
)
def update_doctor_health_record(
    record_id: int,
    update_data: HealthRecordUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    record = get_health_record_by_id(db, record_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Health record not found")

    try:
        return update_health_record_by_doctor(
            db=db,
            doctor_id=doctor.id,
            record=record,
            update_data=update_data,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


# ==========================================================
# A doctor's own earnings — visibility only, same ledger the admin
# "Doctor Earnings" console reads, scoped to the logged-in doctor.
# Marking an earning paid stays admin-only (app/api/admin.py); a doctor
# can see what they're owed here but can't change its status.
# ==========================================================

@router.get(
    "/me/earnings",
    response_model=PaginatedDoctorEarningResponse,
)
def get_my_earnings(
    page: int = 1,
    limit: int = 20,
    status_filter: DoctorEarningStatus | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")
    return get_earnings_paginated(
        db=db,
        page=page,
        limit=limit,
        doctor_id=doctor.id,
        status_filter=status_filter,
    )


@router.get(
    "/me/earnings/summary",
    response_model=MyEarningsSummaryResponse,
)
def get_my_earnings_summary_route(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")
    return get_my_earnings_summary(db, doctor.id)


# ==========================================================
# Consultation prescriptions/lab reports and in-call chat —
# mirrors the customer-side routes in app/api/consultations.py,
# scoped to this doctor's own consultations.
# ==========================================================

@router.post(
    "/consultations/{consultation_id}/documents",
    response_model=ConsultationDocumentResponse,
)
async def upload_doctor_consultation_document(
    consultation_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    file_bytes = await file.read()
    file_type = validate_consultation_document_file(file, file_bytes)

    provider = get_storage_provider()
    file_url = provider.upload_image(
        file_bytes=file_bytes,
        original_filename=file.filename or "document",
        content_type=file.content_type or "application/octet-stream",
        storage_key=generate_consultation_document_key(file.content_type or ""),
        resource_type="image" if file_type == "image" else "auto",
    )

    return create_consultation_document(
        db=db,
        consultation_id=consultation_id,
        uploaded_by_user_id=current_user.id,
        uploader_role=UserRole.DOCTOR,
        file_url=file_url,
        file_type=file_type,
        original_filename=file.filename or "document",
    )


@router.get(
    "/consultations/{consultation_id}/documents",
    response_model=list[ConsultationDocumentResponse],
)
def list_doctor_consultation_documents(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    return list_consultation_documents(db, consultation_id)


@router.post(
    "/consultations/{consultation_id}/chat",
    response_model=ConsultationChatMessageResponse,
)
async def send_doctor_consultation_chat_message(
    consultation_id: int,
    payload: ConsultationChatMessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    chat_message = create_chat_message(
        db=db,
        consultation_id=consultation_id,
        sender_user_id=current_user.id,
        sender_role=UserRole.DOCTOR,
        message=payload.message,
    )

    other_user_id = get_other_participant_user_id(consultation, current_user.id)
    if other_user_id is not None:
        await manager.send_personal_message(other_user_id, {
            "type": "consultation_chat",
            "consultation_id": consultation_id,
            "id": chat_message.id,
            "sender_user_id": chat_message.sender_user_id,
            "sender_role": chat_message.sender_role.value,
            "message": chat_message.message,
            "created_at": chat_message.created_at.isoformat(),
        })

    return chat_message


@router.get(
    "/consultations/{consultation_id}/chat",
    response_model=list[ConsultationChatMessageResponse],
)
def list_doctor_consultation_chat_messages(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.DOCTOR)),
):
    doctor = get_doctor_by_user_id(db, current_user.id)
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    return list_chat_messages(db, consultation_id)

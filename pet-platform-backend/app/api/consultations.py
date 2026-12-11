from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.limiter import limiter
from app.core.websocket_manager import manager
from app.dependencies.auth import require_roles
from app.models.enums import ConsultationStatus, UserRole
from app.models.user import User
from app.schemas.consultation import (
    ConsultationAuditResponse,
    ConsultationCreate,
    ConsultationBookWithPayment,
    ConsultationPaymentIntentRequest,
    ConsultationPaymentIntentResponse,
    ConsultationJoinResponse,
    ConsultationParticipantResponse,
    ConsultationResponse,
    DoctorSlotsResponse,
    PaginatedConsultationResponse,
)
from app.schemas.consultation_chat import ConsultationChatMessageCreate, ConsultationChatMessageResponse
from app.schemas.consultation_document import ConsultationDocumentResponse
from app.services.consultation_chat_service import create_chat_message, get_other_participant_user_id, list_chat_messages
from app.services.consultation_document_service import create_consultation_document, list_consultation_documents
from app.services.consultation_service import (
    create_consultation,
    create_consultation_payment_intent,
    book_consultation_with_payment,
    get_consultation_audit_summary,
    get_consultation_by_id,
    get_customer_consultations,
    record_participant_join,
    record_participant_leave,
    update_consultation_status,
)
from app.services.storage_service import (
    generate_consultation_document_key,
    get_storage_provider,
    validate_consultation_document_file,
)
from app.core.agora_token import generate_agora_token


router = APIRouter(
    prefix="/consultations",
    tags=["Customer Consultations"],
)


@router.post(
    "/create-payment-intent",
    response_model=ConsultationPaymentIntentResponse,
)
@limiter.limit("10/minute")
def get_consultation_payment_intent(
    request: Request,
    intent_data: ConsultationPaymentIntentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DOCTOR)),
):
    try:
        return create_consultation_payment_intent(
            db=db,
            customer_id=current_user.id,
            intent_data=intent_data,
        )
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc).strip("'"))
    except MemoryError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc).strip("'"))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.post(
    "/book-with-payment",
    response_model=ConsultationResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/minute")
def book_consultation_paid(
    request: Request,
    data: ConsultationBookWithPayment,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DOCTOR)),
):
    try:
        return book_consultation_with_payment(
            db=db,
            customer_id=current_user.id,
            data=data,
        )
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc).strip("'"))
    except MemoryError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc).strip("'"))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.post(
    "",
    response_model=ConsultationResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/minute")
def book_consultation(
    request: Request,
    create_data: ConsultationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DOCTOR)),
):
    try:
        return create_consultation(
            db=db,
            customer_id=current_user.id,
            create_data=create_data,
        )
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc).strip("'"))
    except MemoryError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc).strip("'"))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.get(
    "",
    response_model=PaginatedConsultationResponse,
)
def list_my_consultations(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    status_filter: ConsultationStatus | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DOCTOR)),
):
    result = get_customer_consultations(
        db=db,
        customer_id=current_user.id,
        page=page,
        limit=limit,
        status_filter=status_filter,
    )

    # Without this, ConsultationResponse's can_join/is_expired just fall back to their
    # schema defaults (True/False) for every row, so a CONFIRMED appointment whose slot
    # has long passed still reads as joinable instead of expired.
    from app.services.consultation_service import calculate_session_timing
    enriched_items = []
    for consultation in result["items"]:
        timing = calculate_session_timing(consultation)
        item_dict = ConsultationResponse.model_validate(consultation).model_dump()
        item_dict["can_join"] = timing["can_join"]
        item_dict["time_until_start_seconds"] = timing["time_until_start_seconds"]
        item_dict["time_remaining_seconds"] = timing["time_remaining_seconds"]
        item_dict["is_expired"] = timing["is_expired"]
        enriched_items.append(item_dict)
    result["items"] = enriched_items
    return result


@router.get(
    "/{consultation_id}",
    response_model=ConsultationResponse,
)
def get_my_consultation_detail(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DOCTOR)),
):
    from app.core.cache import cache
    cache_key = f"consultation:detail:{consultation_id}:user:{current_user.id}"
    cached_data = cache.get(cache_key)
    
    if cached_data is not None:
        return cached_data

    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.customer_id != current_user.id:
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
    "/{consultation_id}/join",
    response_model=ConsultationJoinResponse,
)
def join_my_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DOCTOR)),
):
    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")
    
    from app.services.consultation_service import calculate_session_timing, update_consultation_status
    timing = calculate_session_timing(consultation)
    if not timing["can_join"]:
        if timing["is_expired"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Consultation appointment window has expired.")
        if timing["time_until_start_seconds"] > 0:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Waiting room active. Consultation has not started yet.")
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Consultation is not active.")

    # Auto-transition from CONFIRMED to IN_PROGRESS upon joining
    if consultation.status == ConsultationStatus.CONFIRMED:
        update_consultation_status(db, consultation, ConsultationStatus.IN_PROGRESS)

    token, channel_name, uid = generate_agora_token(consultation, current_user)
    if not token:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Unable to issue meeting credentials.")

    from app.core.config import settings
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
            role="customer",
            room_id=room_name,
        )
    except Exception as e:
        import logging
        logging.getLogger("app.consultation").warning(f"Failed to record participant join telemetry: {e}")

    return {
        "meeting_room_id": raw_room,
        "room_name": room_name,
        "agora_app_id": settings.AGORA_APP_ID,
        "agora_token": token,
        "channel_name": channel_name,
        "uid": uid,
        "is_moderator": False,
        "role": "participant",
        "expires_at": latest_join_dt.isoformat(),
    }


@router.post(
    "/{consultation_id}/leave",
    response_model=ConsultationParticipantResponse | None,
)
def leave_my_consultation(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DOCTOR)),
):
    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or (consultation.customer_id != current_user.id and current_user.role != UserRole.ADMIN):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    return record_participant_leave(db=db, consultation_id=consultation_id, user_id=current_user.id)


@router.get(
    "/{consultation_id}/audit",
    response_model=ConsultationAuditResponse,
)
def get_my_consultation_audit(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DOCTOR)),
):
    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or (consultation.customer_id != current_user.id and current_user.role != UserRole.ADMIN):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    audit = get_consultation_audit_summary(db, consultation_id)
    if not audit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Audit records not found")
    return audit


@router.patch(
    "/{consultation_id}/cancel",
    response_model=ConsultationResponse,
)
@limiter.limit("10/minute")
def cancel_my_consultation(
    request: Request,
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DOCTOR)),
):
    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    try:
        return update_consultation_status(
            db=db,
            consultation=consultation,
            new_status=ConsultationStatus.CANCELLED,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.post(
    "/{consultation_id}/documents",
    response_model=ConsultationDocumentResponse,
)
async def upload_my_consultation_document(
    consultation_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER)),
):
    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.customer_id != current_user.id:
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
        uploader_role=UserRole.CUSTOMER,
        file_url=file_url,
        file_type=file_type,
        original_filename=file.filename or "document",
    )


@router.get(
    "/{consultation_id}/documents",
    response_model=list[ConsultationDocumentResponse],
)
def list_my_consultation_documents(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER)),
):
    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    return list_consultation_documents(db, consultation_id)


@router.post(
    "/{consultation_id}/chat",
    response_model=ConsultationChatMessageResponse,
)
async def send_my_consultation_chat_message(
    consultation_id: int,
    payload: ConsultationChatMessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER)),
):
    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    chat_message = create_chat_message(
        db=db,
        consultation_id=consultation_id,
        sender_user_id=current_user.id,
        sender_role=UserRole.CUSTOMER,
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
    "/{consultation_id}/chat",
    response_model=list[ConsultationChatMessageResponse],
)
def list_my_consultation_chat_messages(
    consultation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER)),
):
    consultation = get_consultation_by_id(db, consultation_id)
    if consultation is None or consultation.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation not found")

    return list_chat_messages(db, consultation_id)

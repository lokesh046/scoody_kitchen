from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.consultation import Consultation
from app.models.consultation_chat_message import ConsultationChatMessage
from app.models.enums import UserRole


def get_other_participant_user_id(consultation: Consultation, sender_user_id: int) -> int | None:
    """The user_id of whichever side of the consultation did NOT send this message."""
    if consultation.customer_id != sender_user_id:
        return consultation.customer_id
    if consultation.doctor and consultation.doctor.user_id != sender_user_id:
        return consultation.doctor.user_id
    return None


def create_chat_message(
    db: Session,
    consultation_id: int,
    sender_user_id: int,
    sender_role: UserRole,
    message: str,
) -> ConsultationChatMessage:
    chat_message = ConsultationChatMessage(
        consultation_id=consultation_id,
        sender_user_id=sender_user_id,
        sender_role=sender_role,
        message=message,
    )
    db.add(chat_message)
    db.commit()
    db.refresh(chat_message)
    return chat_message


def list_chat_messages(db: Session, consultation_id: int) -> list[ConsultationChatMessage]:
    query = (
        select(ConsultationChatMessage)
        .where(ConsultationChatMessage.consultation_id == consultation_id)
        .order_by(ConsultationChatMessage.created_at.asc())
    )
    return list(db.scalars(query).all())

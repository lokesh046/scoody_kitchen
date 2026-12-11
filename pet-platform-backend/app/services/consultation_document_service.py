from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.consultation_document import ConsultationDocument
from app.models.enums import UserRole


def create_consultation_document(
    db: Session,
    consultation_id: int,
    uploaded_by_user_id: int,
    uploader_role: UserRole,
    file_url: str,
    file_type: str,
    original_filename: str,
) -> ConsultationDocument:
    document = ConsultationDocument(
        consultation_id=consultation_id,
        uploaded_by_user_id=uploaded_by_user_id,
        uploader_role=uploader_role,
        file_url=file_url,
        file_type=file_type,
        original_filename=original_filename,
    )
    db.add(document)
    db.commit()
    db.refresh(document)
    return document


def list_consultation_documents(db: Session, consultation_id: int) -> list[ConsultationDocument]:
    query = (
        select(ConsultationDocument)
        .options(joinedload(ConsultationDocument.uploaded_by))
        .where(ConsultationDocument.consultation_id == consultation_id)
        .order_by(ConsultationDocument.created_at.desc())
    )
    return list(db.scalars(query).all())

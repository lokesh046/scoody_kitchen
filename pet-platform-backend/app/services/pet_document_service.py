from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.pet import Pet
from app.models.pet_document import PetDocument
from app.services.health_record_service import _verify_doctor_pet_relationship


def create_pet_document(
    db: Session,
    pet_id: int,
    uploaded_by_user_id: int,
    file_url: str,
    file_type: str,
    original_filename: str,
) -> PetDocument:
    document = PetDocument(
        pet_id=pet_id,
        uploaded_by_user_id=uploaded_by_user_id,
        file_url=file_url,
        file_type=file_type,
        original_filename=original_filename,
    )
    db.add(document)
    db.commit()
    db.refresh(document)
    return document


def _list_pet_documents(db: Session, pet_id: int) -> list[PetDocument]:
    query = (
        select(PetDocument)
        .options(joinedload(PetDocument.uploaded_by))
        .where(PetDocument.pet_id == pet_id)
        .order_by(PetDocument.created_at.desc())
    )
    return list(db.scalars(query).all())


def list_pet_documents_for_customer(db: Session, customer_id: int, pet_id: int) -> list[PetDocument]:
    pet = db.get(Pet, pet_id)
    if pet is None or pet.user_id != customer_id:
        raise KeyError("Pet not found")
    return _list_pet_documents(db, pet_id)


def list_pet_documents_for_doctor(db: Session, doctor_id: int, pet_id: int) -> list[PetDocument]:
    pet = db.get(Pet, pet_id)
    if pet is None or not _verify_doctor_pet_relationship(db, doctor_id, pet_id):
        raise KeyError("Pet or clinical relationship not found")
    return _list_pet_documents(db, pet_id)


def delete_pet_document(db: Session, customer_id: int, pet_id: int, document_id: int) -> str:
    """Deletes the document row and returns its file_url so the caller can also remove the stored file."""
    pet = db.get(Pet, pet_id)
    if pet is None or pet.user_id != customer_id:
        raise KeyError("Pet not found")

    document = db.get(PetDocument, document_id)
    if document is None or document.pet_id != pet_id:
        raise KeyError("Document not found")

    file_url = document.file_url
    db.delete(document)
    db.commit()
    return file_url

"""add_pet_documents

Adds pet_documents: lab reports, prescriptions, or other records (PDF, PNG,
or JPEG) the pet's owner attaches directly to the pet's profile, not tied to
any one consultation. Any doctor with a clinical relationship to the pet
(at least one past consultation) can view these alongside health records.

Revision ID: d2e5f8a3c461
Revises: c91a4e2d8f17
Create Date: 2026-12-11 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'd2e5f8a3c461'
down_revision: Union[str, Sequence[str], None] = 'c91a4e2d8f17'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'pet_documents',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('pet_id', sa.Integer(), sa.ForeignKey('pets.id', ondelete='CASCADE'), nullable=False),
        sa.Column('uploaded_by_user_id', sa.Integer(), sa.ForeignKey('user.id', ondelete='CASCADE'), nullable=False),
        sa.Column('file_url', sa.String(500), nullable=False),
        sa.Column('file_type', sa.String(20), nullable=False),
        sa.Column('original_filename', sa.String(255), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_pet_documents_id', 'pet_documents', ['id'])
    op.create_index('ix_pet_documents_pet_id', 'pet_documents', ['pet_id'])
    op.create_index('ix_pet_documents_uploaded_by_user_id', 'pet_documents', ['uploaded_by_user_id'])
    op.create_index('ix_pet_documents_created_at', 'pet_documents', ['created_at'])


def downgrade() -> None:
    op.drop_table('pet_documents')

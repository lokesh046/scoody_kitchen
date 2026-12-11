"""add_consultation_documents_and_chat

Adds two new consultation-scoped tables:
- consultation_documents: prescriptions/lab reports (PDF, PNG, or JPEG) a
  doctor or customer attaches to a consultation.
- consultation_chat_messages: persisted in-call chat between the two
  participants (the mobile app only shows this while the video call screen
  is open, but messages are kept so a reconnect/late join sees history).

Both reuse the existing `user_role` Postgres enum (already created for
user.role) rather than defining a new one.

Revision ID: c91a4e2d8f17
Revises: b4c7e2a19f03
Create Date: 2026-12-11 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'c91a4e2d8f17'
down_revision: Union[str, Sequence[str], None] = 'b4c7e2a19f03'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    user_role_enum = postgresql.ENUM(
        'customer', 'doctor', 'admin', name='user_role', create_type=False
    )

    op.create_table(
        'consultation_documents',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('consultation_id', sa.Integer(), sa.ForeignKey('consultations.id', ondelete='CASCADE'), nullable=False),
        sa.Column('uploaded_by_user_id', sa.Integer(), sa.ForeignKey('user.id', ondelete='CASCADE'), nullable=False),
        sa.Column('uploader_role', user_role_enum, nullable=False),
        sa.Column('file_url', sa.String(500), nullable=False),
        sa.Column('file_type', sa.String(20), nullable=False),
        sa.Column('original_filename', sa.String(255), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_consultation_documents_id', 'consultation_documents', ['id'])
    op.create_index('ix_consultation_documents_consultation_id', 'consultation_documents', ['consultation_id'])
    op.create_index('ix_consultation_documents_uploaded_by_user_id', 'consultation_documents', ['uploaded_by_user_id'])
    op.create_index('ix_consultation_documents_created_at', 'consultation_documents', ['created_at'])

    op.create_table(
        'consultation_chat_messages',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('consultation_id', sa.Integer(), sa.ForeignKey('consultations.id', ondelete='CASCADE'), nullable=False),
        sa.Column('sender_user_id', sa.Integer(), sa.ForeignKey('user.id', ondelete='CASCADE'), nullable=False),
        sa.Column('sender_role', user_role_enum, nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_consultation_chat_messages_id', 'consultation_chat_messages', ['id'])
    op.create_index('ix_consultation_chat_messages_consultation_id', 'consultation_chat_messages', ['consultation_id'])
    op.create_index('ix_consultation_chat_messages_sender_user_id', 'consultation_chat_messages', ['sender_user_id'])
    op.create_index('ix_consultation_chat_messages_created_at', 'consultation_chat_messages', ['created_at'])


def downgrade() -> None:
    op.drop_table('consultation_chat_messages')
    op.drop_table('consultation_documents')

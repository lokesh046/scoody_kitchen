"""add payment status to consultations

Revision ID: c3d5f8e9a1b2
Revises: a1c2e4f7b9d0
Create Date: 2026-12-26 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c3d5f8e9a1b2'
down_revision: Union[str, Sequence[str], None] = 'a1c2e4f7b9d0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'consultations',
        sa.Column('is_paid', sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        'consultations',
        sa.Column('razorpay_payment_id', sa.String(length=255), nullable=True),
    )
    op.alter_column('consultations', 'is_paid', server_default=None)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('consultations', 'razorpay_payment_id')
    op.drop_column('consultations', 'is_paid')

"""create insurance applications table

Revision ID: a1c2e4f7b9d0
Revises: b88c1d170738
Create Date: 2026-12-24 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1c2e4f7b9d0'
down_revision: Union[str, Sequence[str], None] = 'b88c1d170738'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'insurance_applications',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('email', sa.String(length=150), nullable=False),
        sa.Column('pet_count', sa.Integer(), nullable=False),
        sa.Column('pets_data', sa.Text(), nullable=False),
        sa.Column('status', sa.String(length=50), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['user.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_insurance_applications_id'), 'insurance_applications', ['id'], unique=False)
    op.create_index(op.f('ix_insurance_applications_user_id'), 'insurance_applications', ['user_id'], unique=False)
    op.create_index(op.f('ix_insurance_applications_email'), 'insurance_applications', ['email'], unique=False)
    op.create_index(op.f('ix_insurance_applications_status'), 'insurance_applications', ['status'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_insurance_applications_status'), table_name='insurance_applications')
    op.drop_index(op.f('ix_insurance_applications_email'), table_name='insurance_applications')
    op.drop_index(op.f('ix_insurance_applications_user_id'), table_name='insurance_applications')
    op.drop_index(op.f('ix_insurance_applications_id'), table_name='insurance_applications')
    op.drop_table('insurance_applications')

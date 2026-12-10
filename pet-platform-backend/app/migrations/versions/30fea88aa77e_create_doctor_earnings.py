"""create_doctor_earnings

Ledger of what the platform owes each doctor per completed consultation,
since the platform currently collects the full fee itself via Razorpay with
no automated payout/split to doctors. Backfills one row per already-COMPLETED
consultation that doesn't have one yet, at that doctor's current fee (there's
no fee snapshot on the consultation itself to backfill from exactly).

Revision ID: 30fea88aa77e
Revises: a1b2c3d4e5f6
Create Date: 2026-12-10 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '30fea88aa77e'
down_revision: Union[str, Sequence[str], None] = 'a1b2c3d4e5f6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'doctor_earnings',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('consultation_id', sa.Integer(), sa.ForeignKey('consultations.id', ondelete='CASCADE'), nullable=False, unique=True),
        sa.Column('doctor_id', sa.Integer(), sa.ForeignKey('doctors.id', ondelete='CASCADE'), nullable=False),
        sa.Column('amount', sa.Numeric(10, 2), nullable=False),
        sa.Column('status', sa.Enum('pending', 'paid', name='doctor_earning_status'), nullable=False, server_default='pending'),
        sa.Column('paid_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('paid_by_admin_id', sa.Integer(), sa.ForeignKey('user.id', ondelete='SET NULL'), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_doctor_earnings_id', 'doctor_earnings', ['id'])
    op.create_index('ix_doctor_earnings_consultation_id', 'doctor_earnings', ['consultation_id'])
    op.create_index('ix_doctor_earnings_doctor_id', 'doctor_earnings', ['doctor_id'])
    op.create_index('ix_doctor_earnings_status', 'doctor_earnings', ['status'])

    # Backfill: one pending earning for every already-COMPLETED consultation,
    # at that doctor's current consultation_fee.
    op.execute(
        """
        INSERT INTO doctor_earnings (consultation_id, doctor_id, amount, status, created_at)
        SELECT c.id, c.doctor_id, d.consultation_fee, 'pending', now()
        FROM consultations c
        JOIN doctors d ON d.id = c.doctor_id
        WHERE c.status = 'completed'
        """
    )


def downgrade() -> None:
    op.drop_table('doctor_earnings')

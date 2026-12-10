"""add_no_show_doctor_earning_status

Adds a NO_SHOW value to doctor_earning_status so a missed consultation (by
either the doctor or the customer) shows up in the earnings ledger as "not
payable" instead of being invisible. Recreates the enum type rather than
ALTER TYPE ... ADD VALUE, since Postgres won't let a value added that way be
used by an INSERT in the same transaction. Backfills a no_show row for every
consultation already marked NO_SHOW that doesn't have an earning row yet.

Revision ID: b4c7e2a19f03
Revises: 30fea88aa77e
Create Date: 2026-12-10 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b4c7e2a19f03'
down_revision: Union[str, Sequence[str], None] = '30fea88aa77e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TABLE doctor_earnings ALTER COLUMN status DROP DEFAULT")
    op.execute("ALTER TABLE doctor_earnings ALTER COLUMN status TYPE VARCHAR(20) USING status::text")
    op.execute("DROP TYPE doctor_earning_status")
    op.execute("CREATE TYPE doctor_earning_status AS ENUM ('pending', 'paid', 'no_show')")
    op.execute(
        "ALTER TABLE doctor_earnings ALTER COLUMN status TYPE doctor_earning_status "
        "USING status::doctor_earning_status"
    )
    op.execute("ALTER TABLE doctor_earnings ALTER COLUMN status SET DEFAULT 'pending'")

    op.execute(
        """
        INSERT INTO doctor_earnings (consultation_id, doctor_id, amount, status, created_at)
        SELECT c.id, c.doctor_id, d.consultation_fee, 'no_show', now()
        FROM consultations c
        JOIN doctors d ON d.id = c.doctor_id
        WHERE c.status = 'no_show'
          AND NOT EXISTS (SELECT 1 FROM doctor_earnings de WHERE de.consultation_id = c.id)
        """
    )


def downgrade() -> None:
    op.execute("DELETE FROM doctor_earnings WHERE status = 'no_show'")
    op.execute("ALTER TABLE doctor_earnings ALTER COLUMN status DROP DEFAULT")
    op.execute("ALTER TABLE doctor_earnings ALTER COLUMN status TYPE VARCHAR(20) USING status::text")
    op.execute("DROP TYPE doctor_earning_status")
    op.execute("CREATE TYPE doctor_earning_status AS ENUM ('pending', 'paid')")
    op.execute(
        "ALTER TABLE doctor_earnings ALTER COLUMN status TYPE doctor_earning_status "
        "USING status::doctor_earning_status"
    )
    op.execute("ALTER TABLE doctor_earnings ALTER COLUMN status SET DEFAULT 'pending'")

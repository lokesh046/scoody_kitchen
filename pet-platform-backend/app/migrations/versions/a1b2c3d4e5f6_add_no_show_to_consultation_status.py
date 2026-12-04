"""add_no_show_to_consultation_status

Revision ID: a1b2c3d4e5f6
Revises: 4e8e67134b70
Create Date: 2026-12-04 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, Sequence[str], None] = '4e8e67134b70'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute("ALTER TYPE consultation_status ADD VALUE IF NOT EXISTS 'no_show'")


def downgrade() -> None:
    """Downgrade schema."""
    pass

"""add display_mode to banners

Revision ID: 1f5bf7217132
Revises: d2e5f8a3c461
Create Date: 2026-12-11 18:21:30.959285

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '1f5bf7217132'
down_revision: Union[str, Sequence[str], None] = 'd2e5f8a3c461'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "banners",
        sa.Column("display_mode", sa.String(length=10), nullable=False, server_default="cutout"),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("banners", "display_mode")

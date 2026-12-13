"""add ingredients to product

Revision ID: 5efb832ef8f8
Revises: 1f5bf7217132
Create Date: 2026-12-13 08:39:12.981664

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '5efb832ef8f8'
down_revision: Union[str, Sequence[str], None] = '1f5bf7217132'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('product', sa.Column('ingredients', sa.JSON(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('product', 'ingredients')

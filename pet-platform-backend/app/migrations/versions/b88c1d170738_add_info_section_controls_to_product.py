"""add info section controls to product

Revision ID: b88c1d170738
Revises: 5efb832ef8f8
Create Date: 2026-12-13 09:12:33.938773

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b88c1d170738'
down_revision: Union[str, Sequence[str], None] = '5efb832ef8f8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('product', sa.Column('visible_info_sections', sa.JSON(), nullable=True))
    op.add_column('product', sa.Column('custom_info_sections', sa.JSON(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('product', 'custom_info_sections')
    op.drop_column('product', 'visible_info_sections')

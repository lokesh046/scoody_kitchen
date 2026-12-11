from datetime import datetime
from sqlalchemy import Boolean, DateTime, String, Integer
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base

class Banner(Base):
    __tablename__ = "banners"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )
    title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    subtitle: Mapped[str | None] = mapped_column(String(500), nullable=True)
    image_url: Mapped[str] = mapped_column(String(500), nullable=False)
    link_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Where this banner is used: the home carousel, a landing-page hero, or a home toolkit card.
    placement: Mapped[str] = mapped_column(String(30), default="home", server_default="home", nullable=False)
    # "cutout": image_url is a transparent product cutout, shown docked to one side over the card's own background.
    # "full": image_url is a complete scene/photo, shown as the card's full-bleed background with text overlaid.
    display_mode: Mapped[str] = mapped_column(String(10), default="cutout", server_default="cutout", nullable=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

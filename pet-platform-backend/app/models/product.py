from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, ForeignKey, Numeric, String, Text, func, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship


from app.core.database import Base



class Product(Base):
    __tablename__ =  "product"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    category_id: Mapped[int] = mapped_column(
        ForeignKey("categories.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    name: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    sku: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        unique=True,
        index=True,
    )

    price: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
        index=True,
    )

    image_url: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
        index=True,
    )

    in_slider: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
        index=True,
    )

    weight_options: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True,
        default=None,
    )

    ingredients: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True,
        default=None,
    )

    # Keys of the built-in info-accordion sections to show on the product
    # page: "overview", "description", "ingredients", "additional". Null
    # means "show all" (the default, for every product created before this
    # existed).
    visible_info_sections: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True,
        default=None,
    )

    # Admin-added extra accordion rows, appended after the built-in ones:
    # [{"title": "...", "content": "..."}, ...]
    custom_info_sections: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True,
        default=None,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        index=True,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    category = relationship(
        "Category",
        back_populates="products",
    )
        
    inventory = relationship(
        "Inventory",
        back_populates="product",
        uselist=False,
        cascade="all, delete-orphan",
    )

    images = relationship(
        "ProductImage",
        back_populates="product",
        cascade="all, delete-orphan",
        order_by="ProductImage.display_order",
    )

    reviews = relationship(
        "ProductReview",
        back_populates="product",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    @property
    def average_rating(self) -> float:
        if not self.reviews:
            return 0.0
        return round(sum(r.rating for r in self.reviews) / len(self.reviews), 2)

    @property
    def review_count(self) -> int:
        return len(self.reviews)

    @property
    def available_stock(self):
        return getattr(self, "_available_stock", None)

    @available_stock.setter
    def available_stock(self, value):
        self._available_stock = value

    @property
    def is_in_stock(self):
        return getattr(self, "_is_in_stock", None)

    @is_in_stock.setter
    def is_in_stock(self, value):
        self._is_in_stock = value

    @property
    def inventory_id(self):
        return self.inventory.id if self.inventory else None

    @property
    def reserved_stock(self):
        return self.inventory.reserved_quantity if self.inventory else 0

    @property
    def low_stock_threshold(self):
        return self.inventory.low_stock_threshold if self.inventory else 5


class ProductImage(Base):
    __tablename__ = "product_images"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    product_id: Mapped[int] = mapped_column(
        ForeignKey("product.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    image_url: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    display_order: Mapped[int] = mapped_column(
        default=0,
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    product = relationship("Product", back_populates="images")
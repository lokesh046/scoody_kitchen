from decimal import Decimal
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session  

from app.core.cache import cache
from app.core.database import get_db
from app.dependencies.auth import get_current_user, get_optional_role, require_role
from app.models.enums import UserRole
from app.models.product import ProductImage
from app.models.user import User
from app.schemas.product import (
    PaginatedProductResponse,
    ProductCreate,
    ProductResponse,
    ProductUpdate,
)
from app.services.product_service import (
    create_product,
    deactivate_product,
    get_product,
    get_products,
    get_products_paginated,
    update_product,
)

from app.services.inventory_service import (get_available_stock, get_product_inventory, is_low_stock)
from app.services.storage_service import get_storage_provider, validate_image_file

router = APIRouter(
    prefix="/product",
    tags=["Products"]
)


@router.get(
    "",
    response_model=PaginatedProductResponse,
    status_code=status.HTTP_200_OK,
)
def get_all_products(
    search: str | None = Query(None, max_length=100),
    category_id: int | None = Query(None),
    min_price: Decimal | None = Query(None),
    max_price: Decimal | None = Query(None),
    sort_by: str = Query("created_at"),
    sort_order: str = Query("desc"),
    page: int = Query(1),
    limit: int = Query(20),
    db: Session = Depends(get_db),
    viewer_role: str | None = Depends(get_optional_role),
):
    include_inactive = viewer_role == UserRole.ADMIN.value
    cache_key = f"products:{page}_{limit}_{category_id}_{min_price}_{max_price}_{search}_{sort_by}_{sort_order}_{include_inactive}"

    cached = cache.get(cache_key)
    if cached is not None:
        # Cached payload was already validated and serialized once when it was
        # written (see below) — returning it via JSONResponse instead of a
        # plain dict skips FastAPI re-running it through the response_model
        # a second time on every cache hit, which was pure repeated work.
        return JSONResponse(content=cached)

    try:
        result = get_products_paginated(
            db=db,
            search=search,
            category_id=category_id,
            min_price=min_price,
            max_price=max_price,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            limit=limit,
            include_inactive=include_inactive,
        )
        serialized_items = [
            ProductResponse.model_validate(item).model_dump(mode="json")
            for item in result["items"]
        ]
        # paginate_query() includes "total"/"pages" as convenience aliases for
        # total_items/total_pages, but PaginatedProductResponse never declared
        # them — the old response_model validation silently dropped both on
        # every response. Excluding them here keeps this endpoint's output
        # identical now that nothing validates it against that schema anymore.
        cache_data = {
            k: v for k, v in result.items() if k not in ("total", "pages")
        }
        cache_data["items"] = serialized_items
        # A day: saves to products, stock and product reviews clear this automatically
        # (core/product_cache_hooks.py). Free-text searches rarely repeat, so they keep a
        # short lifetime rather than piling up a day's worth of one-off keys.
        cache.set(cache_key, cache_data, ttl_seconds=120 if search else 86400)
        return JSONResponse(content=cache_data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )




@router.get(
    "/{product_id}",
    response_model=ProductResponse,
)
def get_product_details(
    product_id: int,
    db: Session = Depends(get_db),
    viewer_role: str | None = Depends(get_optional_role),
):
    is_admin = viewer_role == UserRole.ADMIN.value
    cache_key = f"product:detail:{product_id}"

    if not is_admin:
        cached = cache.get(cache_key)
        if cached is not None:
            return cached

    product = get_product(
        db,
        product_id,
    )

    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    if not product.is_active and not is_admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    serialized = ProductResponse.model_validate(product).model_dump(mode="json")
    if not is_admin and product.is_active:
        cache.set(cache_key, serialized, ttl_seconds=86400)

    return serialized


@router.post(
    "/",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_new_product(
    category_id: int = Form(...),
    name: str = Form(...),
    price: Decimal = Form(...),
    sku: str = Form(...),
    description: str | None = Form(None),
    image_url: str | None = Form(None),
    available_stock: int | None = Form(None),
    weight_options: str | None = Form(None),
    ingredients: str | None = Form(None),
    visible_info_sections: str | None = Form(None),
    custom_info_sections: str | None = Form(None),
    in_slider: bool = Form(False),
    image: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.ADMIN)),
):
    product_data = ProductCreate(
        category_id=category_id,
        name=name,
        description=description,
        sku=sku,
        price=price,
        in_slider=in_slider,
    )

    import json
    parsed_weight_options = None
    if weight_options:
        try:
            parsed_weight_options = json.loads(weight_options)
            if not isinstance(parsed_weight_options, list):
                raise ValueError("weight_options must be a list of weight configurations")
            for opt in parsed_weight_options:
                if "stock" in opt:
                    opt["stock"] = int(opt["stock"])
                    opt["reserved"] = int(opt.get("reserved", 0))
            if any("stock" in opt for opt in parsed_weight_options) and (available_stock is None or available_stock == 0):
                available_stock = sum(int(opt.get("stock", 0)) for opt in parsed_weight_options)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid weight_options format: {e}"
            )

    parsed_ingredients = None
    if ingredients:
        try:
            parsed_ingredients = json.loads(ingredients)
            if not isinstance(parsed_ingredients, list):
                raise ValueError("ingredients must be a list of {name, percentage} entries")
            for ing in parsed_ingredients:
                ing["percentage"] = float(ing["percentage"])
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid ingredients format: {e}"
            )

    parsed_visible_sections = None
    if visible_info_sections is not None:
        try:
            parsed_visible_sections = json.loads(visible_info_sections)
            if not isinstance(parsed_visible_sections, list):
                raise ValueError("visible_info_sections must be a list of section keys")
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid visible_info_sections format: {e}"
            )

    parsed_custom_sections = None
    if custom_info_sections is not None:
        try:
            parsed_custom_sections = json.loads(custom_info_sections)
            if not isinstance(parsed_custom_sections, list):
                raise ValueError("custom_info_sections must be a list of {title, content} entries")
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid custom_info_sections format: {e}"
            )

    final_image_url = image_url
    storage_provider = None

    if image is not None and image.filename:
        file_bytes = await image.read()
        validate_image_file(image, file_bytes)
        storage_provider = get_storage_provider()
        final_image_url = storage_provider.upload_image(
            file_bytes=file_bytes,
            original_filename=image.filename,
            content_type=image.content_type or "image/jpeg",
        )

    try:
        created = create_product(
            db,
            product_data,
            image_url=final_image_url,
            weight_options=parsed_weight_options,
            ingredients=parsed_ingredients,
            visible_info_sections=parsed_visible_sections,
            custom_info_sections=parsed_custom_sections,
        )
        
        # Create corresponding inventory record if stock is specified
        if available_stock is not None:
            from app.models.inventory import Inventory
            inventory = Inventory(
                product_id=created.id,
                stock_quantity=available_stock,
            )
            db.add(inventory)
            db.commit()
            db.refresh(created)
            created.available_stock = available_stock

        cache.clear_prefix("products:")
        return created
    except Exception as exc:
        if final_image_url and storage_provider:
            try:
                storage_provider.delete_image(final_image_url)
            except Exception:
                pass
        db.rollback()
        if isinstance(exc, HTTPException):
            raise exc
        if isinstance(exc, IntegrityError):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="SKU already exists",
            )
        if isinstance(exc, ValueError):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            )
        raise exc



@router.patch(
    "/{product_id}",
    response_model=ProductResponse,
)
async def update_existing_product(
    product_id: int,
    category_id: int | None = Form(None),
    name: str | None = Form(None),
    price: Decimal | None = Form(None),
    sku: str | None = Form(None),
    description: str | None = Form(None),
    is_active: bool | None = Form(None),
    image_url: str | None = Form(None),
    available_stock: int | None = Form(None),
    weight_options: str | None = Form(None),
    ingredients: str | None = Form(None),
    visible_info_sections: str | None = Form(None),
    custom_info_sections: str | None = Form(None),
    in_slider: bool | None = Form(None),
    image: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_role(UserRole.ADMIN)
    ),
):
    product = get_product(
        db,
        product_id,
    )

    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    import json
    parsed_weight_options = None
    if weight_options:
        try:
            parsed_weight_options = json.loads(weight_options)
            if not isinstance(parsed_weight_options, list):
                raise ValueError("weight_options must be a list of weight configurations")
            for opt in parsed_weight_options:
                if "stock" in opt:
                    opt["stock"] = int(opt["stock"])
                    opt["reserved"] = int(opt.get("reserved", 0))
            if any("stock" in opt for opt in parsed_weight_options) and available_stock is None:
                available_stock = sum(int(opt.get("stock", 0)) for opt in parsed_weight_options)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid weight_options format: {e}"
            )

    parsed_ingredients = None
    if ingredients:
        try:
            parsed_ingredients = json.loads(ingredients)
            if not isinstance(parsed_ingredients, list):
                raise ValueError("ingredients must be a list of {name, percentage} entries")
            for ing in parsed_ingredients:
                ing["percentage"] = float(ing["percentage"])
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid ingredients format: {e}"
            )

    parsed_visible_sections = None
    if visible_info_sections is not None:
        try:
            parsed_visible_sections = json.loads(visible_info_sections)
            if not isinstance(parsed_visible_sections, list):
                raise ValueError("visible_info_sections must be a list of section keys")
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid visible_info_sections format: {e}"
            )

    parsed_custom_sections = None
    if custom_info_sections is not None:
        try:
            parsed_custom_sections = json.loads(custom_info_sections)
            if not isinstance(parsed_custom_sections, list):
                raise ValueError("custom_info_sections must be a list of {title, content} entries")
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid custom_info_sections format: {e}"
            )

    update_dict = {}
    if category_id is not None:
        update_dict["category_id"] = category_id
    if name is not None:
        update_dict["name"] = name
    if description is not None:
        update_dict["description"] = description
    if sku is not None:
        update_dict["sku"] = sku
    if price is not None:
        update_dict["price"] = price
    if is_active is not None:
        update_dict["is_active"] = is_active
    if in_slider is not None:
        update_dict["in_slider"] = in_slider
 
    product_data = ProductUpdate(**update_dict)

    old_image_url = product.image_url
    final_image_url = image_url
    storage_provider = None

    if image is not None and image.filename:
        file_bytes = await image.read()
        validate_image_file(image, file_bytes)
        storage_provider = get_storage_provider()
        final_image_url = storage_provider.upload_image(
            file_bytes=file_bytes,
            original_filename=image.filename,
            content_type=image.content_type or "image/jpeg",
        )

    try:
        updated = update_product(
            db,
            product,
            product_data,
            image_url=final_image_url,
            weight_options=parsed_weight_options,
            ingredients=parsed_ingredients,
            visible_info_sections=parsed_visible_sections,
            custom_info_sections=parsed_custom_sections,
        )

        # Update or create corresponding inventory record
        if available_stock is not None:
            if updated.inventory:
                updated.inventory.stock_quantity = available_stock
            else:
                from app.models.inventory import Inventory
                inventory = Inventory(
                    product_id=updated.id,
                    stock_quantity=available_stock,
                )
                db.add(inventory)
            db.commit()
            db.refresh(updated)
            updated.available_stock = available_stock

        if final_image_url and old_image_url and final_image_url != old_image_url:
            if storage_provider is None:
                storage_provider = get_storage_provider()
            try:
                storage_provider.delete_image(old_image_url)
            except Exception:
                pass

        cache.clear_prefix("products:")
        cache.delete(f"product:detail:{product_id}")
        return updated

    except Exception as exc:
        db.rollback()
        if final_image_url and storage_provider:
            try:
                storage_provider.delete_image(final_image_url)
            except Exception:
                pass

        if isinstance(exc, HTTPException):
            raise exc
        if isinstance(exc, ValueError):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            )
        if isinstance(exc, IntegrityError):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="SKU already exists",
            )
        raise exc


@router.delete(
    "/{product_id}",
    response_model=ProductResponse,
)
def delete_existing_product(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_role(UserRole.ADMIN)
    ),
):
    product = get_product(
        db,
        product_id,
    )

    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    deactivated = deactivate_product(
        db,
        product,
    )
    cache.clear_prefix("products:")
    cache.delete(f"product:detail:{product_id}")
    return deactivated


@router.get(
    "/{product_id}/inventory",
)
def get_product_stock(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inventory = get_product_inventory(
        db,
        product_id,
    )

    if inventory is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found",
        )

    return {
        "product_id": product_id,
        "stock_quantity": inventory.stock_quantity,
        "reserved_quantity": inventory.reserved_quantity,
        "available_stock": get_available_stock(inventory),
        "low_stock": is_low_stock(inventory),
    }


@router.post(
    "/{product_id}/gallery",
    response_model=ProductResponse,
)
async def upload_product_gallery_images(
    product_id: int,
    images: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.ADMIN)),
):
    product = get_product(db, product_id)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    if not images:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No image files provided",
        )

    storage_provider = get_storage_provider()
    existing_count = len(product.images)

    for index, image_file in enumerate(images):
        if not image_file.filename:
            continue
        file_bytes = await image_file.read()
        validate_image_file(image_file, file_bytes)

        uploaded_url = storage_provider.upload_image(
            file_bytes=file_bytes,
            original_filename=image_file.filename,
            content_type=image_file.content_type or "image/jpeg",
        )

        img_record = ProductImage(
            product_id=product.id,
            image_url=uploaded_url,
            display_order=existing_count + index,
        )
        db.add(img_record)
        if hasattr(product, "images") and isinstance(product.images, list):
            product.images.append(img_record)

        if not product.image_url:
            product.image_url = uploaded_url

    db.commit()
    db.refresh(product)
    cache.clear_prefix("products:")
    cache.delete(f"product:detail:{product_id}")
    return product


@router.delete(
    "/{product_id}/gallery/{image_id}",
    response_model=ProductResponse,
)
def delete_product_gallery_image(
    product_id: int,
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.ADMIN)),
):
    product = get_product(db, product_id)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    img_record = db.scalars(
        select(ProductImage).where(
            ProductImage.id == image_id,
            ProductImage.product_id == product_id,
        )
    ).unique().one_or_none()

    if img_record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Gallery image not found",
        )

    storage_provider = get_storage_provider()
    try:
        storage_provider.delete_image(img_record.image_url)
    except Exception:
        pass

    db.delete(img_record)
    db.commit()
    db.refresh(product)
    cache.clear_prefix("products:")
    cache.delete(f"product:detail:{product_id}")
    return product


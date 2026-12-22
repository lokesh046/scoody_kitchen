import uuid
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.inventory import Inventory
from app.models.order import Order, OrderStatus
from app.models.order_item import OrderItem
from app.models.payment import Payment, PaymentStatus
from app.services.inventory_service import finalize_stock, release_stock
from app.services.order_service import cancel_order, validate_order_status_transition, change_order_status

def create_payment(
    db: Session,
    order: Order,
    payment_method: str,
) -> Payment:

    if order.status != OrderStatus.PENDING:
        raise ValueError(
            "Payment can only be created for a pending order"
        )

    existing_payment = db.scalar(
        select(Payment).where(
            Payment.order_id == order.id
        )
    )

    if existing_payment is not None:
        raise ValueError(
            "Payment already exists for this order"
        )

    import razorpay
    from app.core.config import settings

    razorpay_order_id = None
    if payment_method == "CARD" and settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET:
        try:
            client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
            amount_paise = int(order.total_amount * 100)
            # razorpay.Client sets up .order (and its other resources) with setattr() at
            # runtime, not a static attribute, so type checkers can't see it -- getattr
            # sidesteps that instead of hiding a real missing-attribute bug.
            razorpay_order = getattr(client, "order").create(data={
                "amount": amount_paise,
                "currency": "INR",
                "receipt": f"receipt_order_{order.id}",
                "payment_capture": 1
            })
            razorpay_order_id = razorpay_order.get("id")
        except Exception as e:
            raise ValueError(f"Failed to initiate Razorpay transaction: {str(e)}")

    payment = Payment(
        order_id=order.id,
        amount=order.total_amount,
        status=PaymentStatus.PENDING,
        payment_method=payment_method,
        razorpay_order_id=razorpay_order_id,
    )

    db.add(payment)
    db.commit()
    db.refresh(payment)

    return payment



def process_payment_success(
    db: Session,
    payment: Payment,
) -> Payment:
    # Razorpay's webhook typically fires within milliseconds of the client's
    # own /razorpay/verify call for the same charge. Lock + refresh here so
    # the loser of that race waits for the winner to commit and then sees
    # its already-SUCCESS status, instead of re-running finalize_stock
    # against stock the winner already consumed -- which would otherwise
    # surface as a confusing payment error even though the charge succeeded.
    db.refresh(payment, with_for_update=True)

    if payment.status == PaymentStatus.SUCCESS:
        return payment

    if payment.status != PaymentStatus.PENDING:
        raise ValueError(
            "Payment is no longer pending"
        )

    order = payment.order
    validate_order_status_transition(order.status, OrderStatus.CONFIRMED)

    order_items = list(
        db.scalars(
            select(OrderItem).where(
                OrderItem.order_id == order.id
            )
        ).all()
    )

    for order_item in order_items:
        finalize_stock(
            db,
            order_item.product_id,
            order_item.quantity,
            selected_weight=order_item.selected_weight,
        )

    payment.status = PaymentStatus.SUCCESS

    if not payment.transaction_id:
        payment.transaction_id = (
            f"TXN-{uuid.uuid4().hex[:16].upper()}"
        )

    change_order_status(db, order, OrderStatus.CONFIRMED, "Order payment verified and confirmed")

    from app.models.cart import Cart
    cart = db.scalar(
        select(Cart).where(Cart.user_id == order.user_id)
    )
    if cart:
        for cart_item in list(cart.items):
            db.delete(cart_item)

    if order.coupon_code:
        try:
            from app.services.coupon_service import increment_coupon_usage
            increment_coupon_usage(db, order.coupon_code)
        except Exception:
            pass

    db.commit()
    db.refresh(payment)

    # Admins get notified here, now that the payment has actually been
    # confirmed -- not at order creation, which fires for every checkout
    # attempt including ones the customer never finishes paying.
    try:
        from app.tasks.notification_tasks import notify_admins_task
        notify_admins_task.delay(
            title="New Order Placed",
            message=f"Order #{order.id} for ₹{order.total_amount:.2f} has been paid and needs confirmation.",
            link=f"/admin/orders?order={order.id}",
        )
    except Exception as e:
        print(f"Warning: Failed to queue admin checkout notification task: {e}")

    return payment


def process_payment_failure(
    db: Session,
    payment: Payment,
) -> Payment:
    # Same race as process_payment_success -- a failure webhook could land
    # just as a success path is mid-flight for the same payment.
    db.refresh(payment, with_for_update=True)

    if payment.status != PaymentStatus.PENDING:
        raise ValueError(
            "Payment is no longer pending"
        )

    order = payment.order
    cancel_order(db, order)

    payment.status = PaymentStatus.FAILED

    db.commit()
    db.refresh(payment)

    return payment


def verify_razorpay_payment(
    db: Session,
    payment: Payment,
    razorpay_payment_id: str,
    razorpay_signature: str,
) -> Payment:
    import razorpay
    from app.core.config import settings

    if payment.status != PaymentStatus.PENDING:
        raise ValueError("Payment is no longer pending")

    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        raise ValueError("Razorpay credentials are not configured on server")

    import hmac
    import hashlib
    try:
        msg = f"{payment.razorpay_order_id}|{razorpay_payment_id}"
        expected = hmac.new(
            key=settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
            msg=msg.encode("utf-8"),
            digestmod=hashlib.sha256,
        ).hexdigest()
        signature_ok = hmac.compare_digest(expected, razorpay_signature)
    except Exception:
        signature_ok = False
    if not signature_ok:
        # Leave the payment pending: a forged or mistyped signature must not
        # let someone flip an order to failed, and a genuine retry can still pass.
        raise ValueError("Invalid payment signature")

    payment.transaction_id = razorpay_payment_id
    payment.razorpay_signature = razorpay_signature

    return process_payment_success(db, payment)


def verify_razorpay_webhook_signature(
    payload: bytes,
    signature: str,
    secret: str,
) -> bool:
    import hmac
    import hashlib
    try:
        expected = hmac.new(
            secret.encode("utf-8"),
            payload,
            hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(expected, signature)
    except Exception:
        return False
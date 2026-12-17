"""Shop logic: customers, orders, reminders, results and data deletion."""

import re
import secrets
from datetime import date, timedelta

from fastapi import HTTPException
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, col, select

from .models import Customer, Order, Product, Shop, Visit
from .schemas import CustomerIn, Item, OrderIn, ShopCreate
from .settings import RETENTION_DAYS

# Change this whenever the privacy notice or the consent wording changes.
CONSENT_VERSION = "2026-12-17"
# A customer gets at most one reminder or offer in this many days.
MESSAGE_GAP = timedelta(days=14)


def new_token() -> str:
    return secrets.token_urlsafe(24)


def create_shop(s: Session, body: ShopCreate, today: date) -> Shop:
    words = re.sub(r"[^a-z0-9]+", "-", body.name.lower()).strip("-")[:40] or "shop"
    shop = Shop(
        **body.model_dump(exclude={"consent", "consent_transfer", "responsible"}),
        slug=f"{words}-{secrets.token_hex(3)}", token=new_token(),
        joined_on=today, consent_version=CONSENT_VERSION,
    )
    s.add(shop)
    s.commit()
    return shop


def count_visit(s: Session, shop: Shop, source: str, today: date) -> None:
    one_more = update(Visit).where(
        Visit.shop_id == shop.id, Visit.day == today, Visit.source == source
    ).values(count=Visit.count + 1)
    if not s.exec(one_more).rowcount:
        s.add(Visit(shop_id=shop.id, day=today, source=source))
        try:
            s.flush()
        except IntegrityError:  # another visitor was first today
            s.rollback()
            s.exec(one_more)
    s.commit()


def price_items(s: Session, shop_id: int, items: list[Item]) -> tuple[list[dict], int]:
    """Order lines at today's prices, kept with the order even if the product changes."""
    products = {p.id: p for p in s.exec(select(Product).where(Product.shop_id == shop_id))}
    lines = []
    for i in items:
        p = products.get(i.product_id)
        if p is None or not p.available:
            raise HTTPException(422, "product is not available")
        lines.append({"product_id": p.id, "name": p.name, "price": p.price, "qty": i.qty})
    return lines, sum(line["price"] * line["qty"] for line in lines)


def add_customer(s: Session, shop: Shop, body: CustomerIn, today: date) -> Customer:
    lines, total = price_items(s, shop.id, body.items)
    data = body.model_dump(exclude={"items", "consent", "consent_transfer"})
    if shop.demo:  # anyone can open the demo shop, so it never keeps real details
        data |= {"name": "Demo visitor", "phone": f"demo-{secrets.token_hex(4)}"}
    customer = Customer(**data, shop_id=shop.id, token=new_token(), joined_on=today,
                        consent_version=CONSENT_VERSION)
    s.add(customer)
    try:
        s.flush()
    except IntegrityError:
        # Never reveal the existing card: we cannot know who typed the number.
        raise HTTPException(409, "already a customer")
    if lines:
        s.add(Order(shop_id=shop.id, customer_id=customer.id, source="stall", status="done",
                    items=lines, total=total, created_on=today))
    s.commit()
    return customer


def add_order(s: Session, shop: Shop, customer: Customer, body: OrderIn, today: date) -> Order:
    if body.wanted_on and body.wanted_on < today:
        raise HTTPException(422, "date is in the past")
    lines, total = price_items(s, shop.id, body.items)
    sent = customer.messaged_on
    order = Order(
        shop_id=shop.id, customer_id=customer.id, source="card", items=lines, total=total,
        wanted_on=body.wanted_on, note="" if shop.demo else body.note, created_on=today,
        repeat=today > customer.joined_on,
        after_message=sent is not None and today - sent <= MESSAGE_GAP,
    )
    s.add(order)
    s.commit()
    return order


def customer_list(s: Session, shop: Shop, today: date) -> list[dict]:
    """Customers with what they bought, and the product they are probably running out of."""
    lasts = {p.id: p.lasts_days for p in s.exec(select(Product).where(Product.shop_id == shop.id))
             if p.available and p.lasts_days}
    orders: dict[int, list[Order]] = {}
    for o in s.exec(select(Order).where(Order.shop_id == shop.id, Order.status != "cancelled")
                    .order_by(Order.created_on)):
        orders.setdefault(o.customer_id, []).append(o)

    out = []
    for c in s.exec(select(Customer).where(Customer.shop_id == shop.id).order_by(col(Customer.id).desc())):
        mine = orders.get(c.id, [])
        last_bought = {i["product_id"]: (o.created_on, i["name"]) for o in mine for i in o.items}
        can_message = bool(shop.licence) and c.messages_ok and (c.messaged_on is None or today - c.messaged_on >= MESSAGE_GAP)
        waiting = any(o.status == "new" for o in mine)
        due = [name for pid, (day, name) in last_bought.items()
               if pid in lasts and (today - day).days >= lasts[pid]]
        out.append(c.model_dump(exclude={"shop_id", "consent_version"}) | {
            "orders": len(mine), "spent": sum(o.total for o in mine),
            "last_order": mine[-1].created_on if mine else None,
            "can_message": can_message,
            "running_out": due[0] if due and can_message and not waiting else None,
        })
    return out


def results(s: Session, shop: Shop) -> dict:
    """Only orders the producer confirmed count as sales."""
    visits = {"qr": 0, "link": 0}
    for v in s.exec(select(Visit).where(Visit.shop_id == shop.id)):
        visits[v.source] += v.count
    sold = [o for o in s.exec(select(Order).where(Order.shop_id == shop.id, Order.source == "card"))
            if o.status in ("confirmed", "done")]
    repeat = [o for o in sold if o.repeat]
    return {
        "scans": visits["qr"], "link_visits": visits["link"],
        "customers": len(s.exec(select(Customer.id).where(Customer.shop_id == shop.id)).all()),
        "repeat_orders": len(repeat), "repeat_income": sum(o.total for o in repeat),
        "after_message": sum(o.after_message for o in repeat),
    }


def delete_customer(s: Session, customer: Customer) -> None:
    """Remove the person. Their orders stay as plain sales figures with nothing personal."""
    s.exec(update(Order).where(Order.customer_id == customer.id).values(customer_id=None, note=""))
    s.delete(customer)
    s.commit()


def delete_shop(s: Session, shop: Shop) -> None:
    for model in (Order, Customer, Product, Visit):  # orders first: they point to customers
        for row in s.exec(select(model).where(model.shop_id == shop.id)):
            s.delete(row)
        s.flush()
    s.delete(shop)
    s.commit()


def purge_inactive(s: Session, today: date) -> int:
    """Delete customers with no order for RETENTION_DAYS."""
    cutoff = today - timedelta(days=RETENTION_DAYS)
    recent = select(Order.customer_id).where(Order.created_on >= cutoff, col(Order.customer_id).is_not(None))
    old = s.exec(select(Customer).where(Customer.joined_on < cutoff, col(Customer.id).not_in(recent))).all()
    for c in old:
        delete_customer(s, c)
    return len(old)

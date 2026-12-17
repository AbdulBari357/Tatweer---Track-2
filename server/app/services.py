"""Shop logic: customers, orders, reminders, events, results and data deletion."""

import re
import secrets
from datetime import date, timedelta

from fastapi import HTTPException
from sqlalchemy import delete, update
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, col, select

from .models import Customer, Event, Order, Product, Shop, Stall, Visit
from .schemas import CustomerIn, EventIn, Item, OrderIn, ShopCreate
from .settings import RETENTION_DAYS

# Change this whenever the privacy notice or the consent wording changes.
CONSENT_VERSION = "2026-12-17b"
# A customer gets at most one reminder or offer in this many days.
MESSAGE_GAP = timedelta(days=14)


def new_token() -> str:
    return secrets.token_urlsafe(24)


def new_slug(name: str, fallback: str) -> str:
    words = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:40] or fallback
    return f"{words}-{secrets.token_hex(3)}"


def create_shop(s: Session, body: ShopCreate, today: date) -> Shop:
    shop = Shop(
        **body.model_dump(exclude={"consent", "consent_transfer", "responsible"}),
        slug=new_slug(body.name, "shop"), token=new_token(),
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


def ready_later(p: Product, today: date) -> date | None:
    """The harvest date, while the product can only be reserved."""
    return p.ready_on if p.ready_on and p.ready_on > today else None


def price_items(s: Session, shop_id: int, items: list[Item], today: date) -> tuple[list[dict], int]:
    """Order lines at today's prices, kept with the order even if the product changes."""
    products = {p.id: p for p in s.exec(select(Product).where(Product.shop_id == shop_id))}
    lines = []
    for i in items:
        p = products.get(i.product_id)
        if p is None or not p.available:
            raise HTTPException(422, "product is not available")
        ready = ready_later(p, today)
        lines.append({"product_id": p.id, "name": p.name, "price": p.price, "qty": i.qty,
                      "ready_on": ready and ready.isoformat()})
    return lines, sum(line["price"] * line["qty"] for line in lines)


def add_customer(s: Session, shop: Shop, body: CustomerIn, today: date) -> Customer:
    lines, total = price_items(s, shop.id, body.items, today)
    if any(line["ready_on"] for line in lines):
        raise HTTPException(422, "product is not ready yet")
    event_id = s.exec(select(Event.id).join(Stall).where(
        Stall.shop_id == shop.id, Event.starts_on <= today, Event.ends_on >= today)).first()
    data = body.model_dump(exclude={"items", "consent", "consent_transfer"})
    if shop.demo:  # anyone can open the demo shop, so it never keeps real details
        data |= {"name": "Demo visitor", "phone": f"demo-{secrets.token_hex(4)}"}
    customer = Customer(**data, shop_id=shop.id, token=new_token(), joined_on=today,
                        consent_version=CONSENT_VERSION, event_id=event_id)
    s.add(customer)
    try:
        s.flush()
    except IntegrityError:
        # Never reveal the existing card: we cannot know who typed the number.
        raise HTTPException(409, "already a customer")
    if lines:
        s.add(Order(shop_id=shop.id, customer_id=customer.id, source="stall", status="done",
                    items=lines, total=total, created_on=today, event_id=event_id))
    s.commit()
    return customer


def add_order(s: Session, shop: Shop, customer: Customer, body: OrderIn, today: date) -> Order:
    if body.wanted_on and body.wanted_on < today:
        raise HTTPException(422, "date is in the past")
    lines, total = price_items(s, shop.id, body.items, today)
    if body.wanted_on and any(line["ready_on"] and body.wanted_on.isoformat() < line["ready_on"] for line in lines):
        raise HTTPException(422, "product is not ready by that date")
    sent = customer.messaged_on
    order = Order(
        shop_id=shop.id, customer_id=customer.id, source="card", items=lines, total=total,
        wanted_on=body.wanted_on, note="" if shop.demo else body.note, created_on=today,
        repeat=today > customer.joined_on,
        after_message=sent is not None and today - sent <= MESSAGE_GAP, event_id=customer.event_id,
    )
    s.add(order)
    s.commit()
    return order


def customer_list(s: Session, shop: Shop, today: date) -> list[dict]:
    """Customers with what they bought, and the product they are probably running out of."""
    lasts = {p.id: p.lasts_days for p in s.exec(select(Product).where(Product.shop_id == shop.id))
             if p.available and p.lasts_days and not ready_later(p, today)}
    orders: dict[int, list[Order]] = {}
    for o in s.exec(select(Order).where(Order.shop_id == shop.id, Order.status != "cancelled")
                    .order_by(Order.created_on)):
        orders.setdefault(o.customer_id, []).append(o)

    out = []
    for c in s.exec(select(Customer).where(Customer.shop_id == shop.id).order_by(col(Customer.id).desc())):
        mine = orders.get(c.id, [])
        last_bought = {i["product_id"]: (max(o.created_on, date.fromisoformat(i["ready_on"] or "0001-01-01")), i["name"])
                       for o in mine for i in o.items}
        can_message = bool(shop.licence) and c.messages_ok and (c.messaged_on is None or today - c.messaged_on >= MESSAGE_GAP)
        waiting = any(o.status == "new" for o in mine)
        due = [name for pid, (day, name) in last_bought.items()
               if pid in lasts and (today - day).days >= lasts[pid]]
        out.append(c.model_dump(exclude={"shop_id", "event_id", "consent_version"}) | {
            "orders": len(mine), "spent": sum(o.total for o in mine),
            "last_order": mine[-1].created_on if mine else None,
            "can_message": can_message,
            "running_out": due[0] if due and can_message and not waiting else None,
        })
    return out


def reserved(s: Session, shop: Shop) -> dict[int, int]:
    """How many of each product customers reserved from a harvest still to come."""
    count: dict[int, int] = {}
    for o in s.exec(select(Order).where(Order.shop_id == shop.id, col(Order.status).in_(["new", "confirmed"]))):
        for i in o.items:
            if i["ready_on"]:
                count[i["product_id"]] = count.get(i["product_id"], 0) + i["qty"]
    return count


def feedback(s: Session, shop: Shop) -> list[tuple[Order, Customer | None]]:
    return s.exec(select(Order, Customer).join(Customer, isouter=True)
                  .where(Order.shop_id == shop.id, col(Order.again).is_not(None)).order_by(col(Order.id).desc())).all()


def figures(s: Session, **where) -> dict:
    """Totals for one shop or one event. Only orders the producer confirmed count as sales."""
    orders = s.exec(select(Order).filter_by(**where)).all()
    repeat = [o for o in orders if o.repeat and o.status in ("confirmed", "done")]
    answers = [o.again for o in orders if o.again is not None]
    return {
        "customers": len(s.exec(select(Customer.id).filter_by(**where)).all()),
        "repeat_orders": len(repeat), "repeat_income": sum(o.total for o in repeat),
        "after_message": sum(o.after_message for o in repeat),
        "answers": len(answers), "would_order_again": sum(answers),
    }


def results(s: Session, shop: Shop) -> dict:
    visits = {"qr": 0, "link": 0}
    for v in s.exec(select(Visit).where(Visit.shop_id == shop.id)):
        visits[v.source] += v.count
    return {"scans": visits["qr"], "link_visits": visits["link"]} | figures(s, shop_id=shop.id)


def create_event(s: Session, body: EventIn) -> Event:
    event = Event(**body.model_dump(), slug=new_slug(body.name, "event"), token=new_token())
    s.add(event)
    s.commit()
    return event


def delete_event(s: Session, event: Event) -> None:
    """Customers and orders stay with their shops."""
    for model in (Order, Customer):
        s.exec(update(model).where(model.event_id == event.id).values(event_id=None))
    s.exec(delete(Stall).where(Stall.event_id == event.id))
    s.delete(event)
    s.commit()


def delete_customer(s: Session, customer: Customer) -> None:
    """Remove the person. Their orders stay as plain sales figures with nothing personal."""
    s.exec(update(Order).where(Order.customer_id == customer.id).values(customer_id=None, note="", comment=""))
    s.delete(customer)
    s.commit()


def delete_shop(s: Session, shop: Shop) -> None:
    for model in (Order, Customer, Product, Visit, Stall):  # orders first: they point to customers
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

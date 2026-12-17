"""The demo shop and festival. All names, orders and numbers are made up. It is reset on every start."""

from datetime import date, timedelta

from sqlmodel import Session, select

from .models import Customer, Event, Order, Product, Shop, Stall, Visit
from .services import CONSENT_VERSION, delete_event, delete_shop

SLUG = TOKEN = "demo"

PRODUCTS = [  # kind, name, unit, price in fils, days it lasts, ready in days
    ("product", "Khalas dates", "1 kg box", 4500, 30, None),
    ("product", "Sidr honey", "500 g jar", 18000, 60, None),
    ("product", "Date syrup", "400 ml bottle", 2500, 45, None),
    ("experience", "Farm visit and coffee", "per person, 2 hours", 7500, None, None),
    ("product", "Spring honey, new harvest", "500 g jar", 15000, 60, 60),
]
CUSTOMERS = [  # name, joined days ago, messages allowed, later orders (days ago, product, quantity, status), would order again
    ("Visitor A", 48, True, [(15, 0, 2, "done")], True),
    ("Visitor B", 45, True, [], None),
    ("Visitor C", 40, True, [(6, 1, 1, "confirmed"), (1, 0, 3, "new")], True),
    ("Visitor D", 35, False, [], False),
    ("Visitor E", 4, True, [(2, 4, 2, "confirmed")], None),
]


def reset(s: Session, today: date) -> None:
    for model, delete in ((Event, delete_event), (Shop, delete_shop)):
        if old := s.exec(select(model).where(model.slug == SLUG)).first():
            delete(s, old)
    shop = Shop(
        slug=SLUG, token=TOKEN, name="Demo: Liwa Date Farm", owner="Demo family", phone="demo",
        town="liwa", category="dates", place="Demo stall, Liwa Festival",
        story="A made-up shop that shows how Return works. Scan, join, and order again from home.",
        offer="10% off your first order from home", licence="DEMO-0000",
        returns="Return unopened products within 7 days for a full refund.", lang="en", status="listed", demo=True,
        joined_on=today - timedelta(days=50), consent_version=CONSENT_VERSION,
    )
    festival = Event(slug=SLUG, token=TOKEN, name="Demo: Liwa Festival", town="liwa", scans=210,
                     starts_on=today - timedelta(days=48), ends_on=today - timedelta(days=35))
    s.add_all([shop, festival])
    s.flush()
    s.add(Stall(event_id=festival.id, shop_id=shop.id))
    products = [Product(shop_id=shop.id, kind=k, name=n, unit=u, price=p, lasts_days=d,
                        ready_on=ready and today + timedelta(days=ready)) for k, n, u, p, d, ready in PRODUCTS]
    s.add_all(products)
    s.add_all([Visit(shop_id=shop.id, day=today - timedelta(days=40), source="qr", count=64),
               Visit(shop_id=shop.id, day=today - timedelta(days=6), source="link", count=9)])
    s.flush()

    def line(i: int, qty: int) -> dict:
        return {"product_id": products[i].id, "name": products[i].name, "price": products[i].price, "qty": qty,
                "ready_on": products[i].ready_on and products[i].ready_on.isoformat()}

    for n, (name, joined, messages_ok, later, again) in enumerate(CUSTOMERS):
        event_id = festival.id if joined >= 35 else None
        customer = Customer(
            shop_id=shop.id, token=f"demo-{n}", name=name, phone=f"demo-{n}", lang="en", messages_ok=messages_ok,
            joined_on=today - timedelta(days=joined), consent_version=CONSENT_VERSION, event_id=event_id,
        )
        s.add(customer)
        s.flush()
        for days, i, qty, status, source in [(joined, 0, 1, "done", "stall"), *((*o, "card") for o in later)]:
            s.add(Order(
                shop_id=shop.id, customer_id=customer.id, source=source, status=status, items=[line(i, qty)],
                total=products[i].price * qty, created_on=today - timedelta(days=days), repeat=source == "card",
                event_id=event_id, again=again if status == "done" else None,
            ))
    s.commit()

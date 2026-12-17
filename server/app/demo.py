"""The demo shop. All names, orders and numbers are made up. It is reset on every start."""

from datetime import date, timedelta

from sqlmodel import Session, select

from .models import Customer, Order, Product, Shop, Visit
from .services import CONSENT_VERSION, delete_shop

SLUG = TOKEN = "demo"

PRODUCTS = [  # kind, name, unit, price in fils, days it lasts
    ("product", "Khalas dates", "1 kg box", 4500, 30),
    ("product", "Sidr honey", "500 g jar", 18000, 60),
    ("product", "Date syrup", "400 ml bottle", 2500, 45),
    ("experience", "Farm visit and coffee", "per person, 2 hours", 7500, None),
]
CUSTOMERS = [  # name, joined days ago, messages allowed, later orders (days ago, product, quantity, status)
    ("Visitor A", 48, True, [(15, 0, 2, "done")]),
    ("Visitor B", 45, True, []),
    ("Visitor C", 40, True, [(6, 1, 1, "confirmed"), (1, 0, 3, "new")]),
    ("Visitor D", 35, False, []),
    ("Visitor E", 4, True, []),
]


def reset(s: Session, today: date) -> None:
    old = s.exec(select(Shop).where(Shop.slug == SLUG)).first()
    if old:
        delete_shop(s, old)
    shop = Shop(
        slug=SLUG, token=TOKEN, name="Demo: Liwa Date Farm", owner="Demo family", phone="demo",
        town="liwa", category="dates", place="Demo stall, Liwa Festival",
        story="A made-up shop that shows how Return works. Scan, join, and order again from home.",
        offer="10% off your first order from home", licence="DEMO-0000",
        returns="Return unopened products within 7 days for a full refund.", lang="en", status="listed", demo=True,
        joined_on=today - timedelta(days=50), consent_version=CONSENT_VERSION,
    )
    s.add(shop)
    s.flush()
    products = [Product(shop_id=shop.id, kind=k, name=n, unit=u, price=p, lasts_days=d)
                for k, n, u, p, d in PRODUCTS]
    s.add_all(products)
    s.add_all([Visit(shop_id=shop.id, day=today - timedelta(days=40), source="qr", count=64),
               Visit(shop_id=shop.id, day=today - timedelta(days=6), source="link", count=9)])
    s.flush()

    def line(i: int, qty: int) -> dict:
        return {"product_id": products[i].id, "name": products[i].name, "price": products[i].price, "qty": qty}

    for n, (name, joined, messages_ok, later) in enumerate(CUSTOMERS):
        customer = Customer(
            shop_id=shop.id, token=f"demo-{n}", name=name, phone=f"demo-{n}", lang="en", messages_ok=messages_ok,
            joined_on=today - timedelta(days=joined), consent_version=CONSENT_VERSION,
        )
        s.add(customer)
        s.flush()
        for days, i, qty, status, source in [(joined, 0, 1, "done", "stall"), *((*o, "card") for o in later)]:
            s.add(Order(
                shop_id=shop.id, customer_id=customer.id, source=source, status=status, items=[line(i, qty)],
                total=products[i].price * qty, created_on=today - timedelta(days=days), repeat=source == "card",
            ))
    s.commit()

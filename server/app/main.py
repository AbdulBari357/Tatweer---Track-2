"""API and web server."""

import html
import secrets
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import update
from sqlmodel import Session, SQLModel, col, select

from . import demo, services, settings
from .models import Customer, Event, Order, Product, Shop, Stall, engine
from .schemas import (
    CardIn, CustomerIn, EventIn, FeedbackIn, OrderIn, OrderStatus, ProductIn, ShopCreate, ShopIn, ShopStatus, VisitIn,
)
from .security import ProtectionMiddleware, limit, log

MAX_PRODUCTS = 50
HOUR = 3600


@asynccontextmanager
async def lifespan(_: FastAPI):
    SQLModel.metadata.create_all(engine)
    with Session(engine) as s:
        demo.reset(s, settings.today())
        log.info("retention: deleted %d customers", services.purge_inactive(s, settings.today()))
    yield


app = FastAPI(title="Return API", lifespan=lifespan, docs_url="/api/docs", redoc_url=None,
              openapi_url="/api/openapi.json")
app.add_middleware(ProtectionMiddleware)


def db():
    with Session(engine) as s:
        yield s


def find(s: Session, model, **where):
    row = s.exec(select(model).filter_by(**where)).first()
    if row is None:
        raise HTTPException(404, "not found")
    return row


def open_shop(slug: str, s: Session = Depends(db)) -> Shop:
    shop = find(s, Shop, slug=slug)
    if shop.status == "blocked":
        raise HTTPException(404, "not found")
    return shop


def my_shop(token: str, s: Session = Depends(db)) -> Shop:
    return find(s, Shop, token=token)


def my_real_shop(shop: Shop = Depends(my_shop)) -> Shop:
    if shop.demo:
        raise HTTPException(403, "the demo shop cannot be changed")
    return shop


def my_card(token: str, s: Session = Depends(db)) -> Customer:
    return find(s, Customer, token=token)


def my_event(token: str, s: Session = Depends(db)) -> Event:
    return find(s, Event, token=token)


def team(request: Request, x_team_password: str = Header(default="")) -> None:
    if not settings.TEAM_PASSWORD:
        raise HTTPException(503, "team page is off")
    failures = "team", 5, 15 * 60
    limit(request, *failures, count=False)
    if not secrets.compare_digest(x_team_password.encode(), settings.TEAM_PASSWORD.encode()):
        limit(request, *failures)
        raise HTTPException(401, "wrong password")


def product_out(p: Product) -> dict:
    return p.model_dump(exclude={"shop_id", "photo"}) | {
        "has_photo": p.photo is not None, "ready_on": services.ready_later(p, settings.today())}


def products_of(s: Session, shop: Shop) -> list[dict]:
    return [product_out(p) for p in s.exec(select(Product).where(Product.shop_id == shop.id).order_by(Product.id))]


def public(shop: Shop) -> dict:
    """What visitors see. Demo numbers are left out so nobody messages a stranger."""
    out = shop.model_dump(include={"slug", "name", "owner", "town", "category", "place", "story", "offer",
                                   "licence", "returns", "demo"})
    return out | {"phone": "" if shop.demo else shop.phone}


def public_event(event: Event) -> dict:
    return event.model_dump(include={"slug", "name", "town", "starts_on", "ends_on"})


def with_photos(s: Session, shops: list[Shop]) -> list[dict]:
    """Shops as shown in a list, each with one product photo."""
    photos = {}
    for pid, shop_id in s.exec(select(Product.id, Product.shop_id).where(col(Product.photo).is_not(None))):
        photos.setdefault(shop_id, pid)
    return [public(shop) | {"photo": photos.get(shop.id)} for shop in shops]


def stalls_of(s: Session, event: Event) -> list[Shop]:
    """Only shops our team checked are shown."""
    return s.exec(select(Shop).join(Stall).where(Stall.event_id == event.id, Shop.status == "listed")
                  .order_by(Shop.name)).all()


def open_events(s: Session) -> list[Event]:
    return s.exec(select(Event).where(Event.ends_on >= settings.today()).order_by(Event.starts_on)).all()


# ---- Visitors ----

@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/shops")
def list_shops(s: Session = Depends(db)):
    shops = s.exec(select(Shop).where(Shop.status == "listed").order_by(col(Shop.demo), col(Shop.id).desc())).all()
    return with_photos(s, shops)


@app.post("/api/shops", status_code=201)
def create_shop(request: Request, body: ShopCreate, s: Session = Depends(db)):
    limit(request, "shop", 20, HOUR)
    return {"token": services.create_shop(s, body, settings.today()).token}


@app.get("/api/shops/{slug}")
def read_shop(shop: Shop = Depends(open_shop), s: Session = Depends(db)):
    return public(shop) | {"products": [p for p in products_of(s, shop) if p["available"]]}


@app.post("/api/shops/{slug}/visits", status_code=204)
def visit(body: VisitIn, shop: Shop = Depends(open_shop), s: Session = Depends(db)):
    services.count_visit(s, shop, body.source, settings.today())


@app.post("/api/shops/{slug}/customers", status_code=201)
def join(request: Request, body: CustomerIn, shop: Shop = Depends(open_shop), s: Session = Depends(db)):
    limit(request, "join", 120, HOUR)
    return {"token": services.add_customer(s, shop, body, settings.today()).token}


@app.get("/api/photos/{product_id}")
def photo(product_id: int, s: Session = Depends(db)):
    data = find(s, Product, id=product_id).photo
    if data is None:
        raise HTTPException(404, "not found")
    return Response(data, media_type="image/jpeg", headers={"cache-control": "public, max-age=300"})


@app.get("/api/events")
def list_events(s: Session = Depends(db)):
    return [public_event(e) for e in open_events(s)]


@app.get("/api/events/{slug}")
def read_event(slug: str, s: Session = Depends(db)):
    event = find(s, Event, slug=slug)
    return public_event(event) | {"shops": with_photos(s, stalls_of(s, event))}


@app.post("/api/events/{slug}/visits", status_code=204)
def visit_event(slug: str, s: Session = Depends(db)):
    event = find(s, Event, slug=slug)
    s.exec(update(Event).where(Event.id == event.id).values(scans=Event.scans + 1))
    s.commit()


# ---- Visitor card: reorder, stop messages, delete ----

@app.get("/api/cards/{token}")
def read_card(card: Customer = Depends(my_card), s: Session = Depends(db)):
    shop = s.get(Shop, card.shop_id)
    orders = s.exec(select(Order).where(Order.customer_id == card.id).order_by(col(Order.id).desc())).all()
    return {
        "name": card.name, "phone": card.phone, "messages_ok": card.messages_ok, "joined_on": card.joined_on,
        "shop": public(shop) | {"products": [p for p in products_of(s, shop) if p["available"]]},
        "orders": [o.model_dump(exclude={"shop_id", "customer_id", "event_id", "repeat", "after_message"}) for o in orders],
    }


@app.post("/api/cards/{token}/orders", status_code=201)
def order(request: Request, body: OrderIn, card: Customer = Depends(my_card), s: Session = Depends(db)):
    limit(request, "order", 120, HOUR)
    shop = s.get(Shop, card.shop_id)
    if shop.status == "blocked":
        raise HTTPException(404, "not found")
    return {"id": services.add_order(s, shop, card, body, settings.today()).id}


@app.put("/api/cards/{token}/orders/{order_id}/feedback", status_code=204)
def give_feedback(order_id: int, body: FeedbackIn, card: Customer = Depends(my_card), s: Session = Depends(db)):
    order = find(s, Order, id=order_id, customer_id=card.id)
    if order.status != "done":
        raise HTTPException(409, "the order is not delivered yet")
    order.again = body.again
    order.comment = "" if s.get(Shop, card.shop_id).demo else body.comment
    s.add(order)
    s.commit()


@app.patch("/api/cards/{token}", status_code=204)
def set_messages(body: CardIn, card: Customer = Depends(my_card), s: Session = Depends(db)):
    card.messages_ok = body.messages_ok
    s.add(card)
    s.commit()


@app.delete("/api/cards/{token}", status_code=204)
def delete_card(card: Customer = Depends(my_card), s: Session = Depends(db)):
    services.delete_customer(s, card)


# ---- Producer ----

@app.get("/api/manage/{token}")
def read_mine(shop: Shop = Depends(my_shop), s: Session = Depends(db)):
    orders = s.exec(select(Order, Customer).join(Customer, isouter=True)
                    .where(Order.shop_id == shop.id, Order.source == "card").order_by(col(Order.id).desc()))
    reserved = services.reserved(s, shop)
    joined = set(s.exec(select(Stall.event_id).where(Stall.shop_id == shop.id)))
    return {
        "shop": shop.model_dump(exclude={"id", "token", "consent_version"}),
        "results": services.results(s, shop),
        "products": [p | {"reserved": reserved.get(p["id"], 0)} for p in products_of(s, shop)],
        "events": [public_event(e) | {"joined": e.id in joined} for e in open_events(s)],
        "feedback": [{"id": o.id, "again": o.again, "comment": o.comment, "name": c.name if c else None}
                     for o, c in services.feedback(s, shop)],
        "customers": services.customer_list(s, shop, settings.today()),
        "orders": [o.model_dump(exclude={"shop_id", "customer_id", "event_id"}) | {
            "name": c.name if c else None, "phone": c.phone if c else None, "lang": c.lang if c else None,
        } for o, c in orders],
    }


@app.put("/api/manage/{token}", status_code=204)
def update_shop(body: ShopIn, shop: Shop = Depends(my_real_shop), s: Session = Depends(db)):
    s.add(shop.sqlmodel_update(body.model_dump()))
    s.commit()


@app.delete("/api/manage/{token}", status_code=204)
def delete_shop(shop: Shop = Depends(my_real_shop), s: Session = Depends(db)):
    services.delete_shop(s, shop)


@app.post("/api/manage/{token}/new-link")
def new_link(shop: Shop = Depends(my_real_shop), s: Session = Depends(db)):
    """Replace the private link, for example after it was shared by mistake."""
    shop.token = services.new_token()
    s.add(shop)
    s.commit()
    return {"token": shop.token}


@app.put("/api/manage/{token}/events/{slug}", status_code=204)
def join_event(slug: str, shop: Shop = Depends(my_real_shop), s: Session = Depends(db)):
    event = find(s, Event, slug=slug)
    if event.ends_on < settings.today():
        raise HTTPException(409, "the event is over")
    s.merge(Stall(event_id=event.id, shop_id=shop.id))
    s.commit()


@app.delete("/api/manage/{token}/events/{slug}", status_code=204)
def leave_event(slug: str, shop: Shop = Depends(my_real_shop), s: Session = Depends(db)):
    s.delete(find(s, Stall, event_id=find(s, Event, slug=slug).id, shop_id=shop.id))
    s.commit()


@app.post("/api/manage/{token}/products", status_code=201)
def add_product(body: ProductIn, shop: Shop = Depends(my_real_shop), s: Session = Depends(db)):
    if len(products_of(s, shop)) >= MAX_PRODUCTS:
        raise HTTPException(409, "too many products")
    product = Product(**body.model_dump(), shop_id=shop.id)
    s.add(product)
    s.commit()
    return {"id": product.id}


@app.put("/api/manage/{token}/products/{product_id}", status_code=204)
def update_product(product_id: int, body: ProductIn, shop: Shop = Depends(my_real_shop), s: Session = Depends(db)):
    s.add(find(s, Product, id=product_id, shop_id=shop.id).sqlmodel_update(body.model_dump()))
    s.commit()


@app.delete("/api/manage/{token}/products/{product_id}", status_code=204)
def delete_product(product_id: int, shop: Shop = Depends(my_real_shop), s: Session = Depends(db)):
    s.delete(find(s, Product, id=product_id, shop_id=shop.id))
    s.commit()


@app.put("/api/manage/{token}/products/{product_id}/photo", status_code=204)
async def set_photo(product_id: int, request: Request, shop: Shop = Depends(my_real_shop), s: Session = Depends(db)):
    data = await request.body()
    if not data.startswith(b"\xff\xd8\xff"):  # the web app always sends JPEG
        raise HTTPException(415, "photo must be a JPEG")
    product = find(s, Product, id=product_id, shop_id=shop.id)
    product.photo = data
    s.add(product)
    s.commit()


@app.post("/api/manage/{token}/customers", status_code=201)
def add_customer(body: CustomerIn, shop: Shop = Depends(my_shop), s: Session = Depends(db)):
    """The producer fills in the form for a visitor who has no internet."""
    return {"token": services.add_customer(s, shop, body, settings.today()).token}


@app.delete("/api/manage/{token}/customers/{customer_id}", status_code=204)
def remove_customer(customer_id: int, shop: Shop = Depends(my_shop), s: Session = Depends(db)):
    services.delete_customer(s, find(s, Customer, id=customer_id, shop_id=shop.id))


@app.post("/api/manage/{token}/customers/{customer_id}/messages", status_code=204)
def message_sent(customer_id: int, shop: Shop = Depends(my_shop), s: Session = Depends(db)):
    customer = find(s, Customer, id=customer_id, shop_id=shop.id)
    if not (customer.messages_ok and shop.licence):
        raise HTTPException(409, "messages need the customer's agreement and a licence number")
    customer.messaged_on = settings.today()
    s.add(customer)
    s.commit()


@app.patch("/api/manage/{token}/orders/{order_id}", status_code=204)
def set_order_status(order_id: int, body: OrderStatus, shop: Shop = Depends(my_shop), s: Session = Depends(db)):
    order = find(s, Order, id=order_id, shop_id=shop.id)
    order.status = body.status
    s.add(order)
    s.commit()


# ---- Event organiser: totals only, never a customer or one shop's sales ----

@app.get("/api/organise/{token}")
def read_my_event(event: Event = Depends(my_event), s: Session = Depends(db)):
    return public_event(event) | {
        "shops": with_photos(s, stalls_of(s, event)),
        "results": {"scans": event.scans} | services.figures(s, event_id=event.id),
    }


# ---- Team ----

@app.get("/api/team/shops", dependencies=[Depends(team)])
def team_shops(s: Session = Depends(db)):
    """Real shops only: the demo shop's made-up numbers must not count as results."""
    shops = s.exec(select(Shop).where(Shop.demo == False).order_by(Shop.id)).all()  # noqa: E712
    return [shop.model_dump(include={"id", "slug", "name", "town", "category", "licence", "status", "joined_on"})
            | services.results(s, shop)
            | {"feedback": [{"again": o.again, "comment": o.comment} for o, _ in services.feedback(s, shop)]}
            for shop in shops]


@app.patch("/api/team/shops/{shop_id}", dependencies=[Depends(team)], status_code=204)
def set_shop_status(shop_id: int, body: ShopStatus, s: Session = Depends(db)):
    shop = find(s, Shop, id=shop_id, demo=False)
    if body.status == "listed" and not shop.licence:
        raise HTTPException(409, "a listed shop needs a licence number")
    shop.status = body.status
    s.add(shop)
    s.commit()


@app.get("/api/team/events", dependencies=[Depends(team)])
def team_events(s: Session = Depends(db)):
    events = s.exec(select(Event).where(Event.slug != demo.SLUG).order_by(col(Event.starts_on).desc()))
    return [public_event(e) | {"token": e.token} for e in events]


@app.post("/api/team/events", dependencies=[Depends(team)], status_code=201)
def create_event(body: EventIn, s: Session = Depends(db)):
    return {"token": services.create_event(s, body).token}


@app.delete("/api/team/events/{slug}", dependencies=[Depends(team)], status_code=204)
def delete_event(slug: str, s: Session = Depends(db)):
    services.delete_event(s, find(s, Event, slug=slug))


# ---- Web app ----

app.mount("/assets", StaticFiles(directory=settings.WEB_DIR / "assets", check_dir=False))


@app.get("/{path:path}", include_in_schema=False)
def web(path: str, s: Session = Depends(db)):
    if path.startswith("api/"):
        raise HTTPException(404, "not found")
    file = (settings.WEB_DIR / path).resolve()
    if path and file.is_relative_to(settings.WEB_DIR) and file.is_file():
        return FileResponse(file, headers={"cache-control": "no-cache"})
    page = (settings.WEB_DIR / "index.html").read_text(encoding="utf-8")
    if path.startswith(("s/", "e/")):
        page = with_preview(page, path, s)
    return HTMLResponse(page, headers={"cache-control": "no-cache"})


def with_preview(page: str, path: str, s: Session) -> str:
    """Add the shop's or event's name and photo, so the link looks right when shared on WhatsApp."""
    kind, slug = path.split("/", 1)
    if kind == "e":
        event = s.exec(select(Event).where(Event.slug == slug)).first()
        return add_tags(page, event.name, "", "/icon-512.png") if event else page
    shop = s.exec(select(Shop).where(Shop.slug == slug, Shop.status != "blocked")).first()
    if shop is None:
        return page
    photo_id = s.exec(select(Product.id).where(Product.shop_id == shop.id, col(Product.photo).is_not(None))).first()
    image = f"/api/photos/{photo_id}" if photo_id else "/icon-512.png"
    return add_tags(page, shop.name, shop.story[:150], image)


def add_tags(page: str, title: str, description: str, image: str) -> str:
    tags = {"og:title": title, "og:description": description, "og:image": settings.SITE_URL + image}
    meta = "".join(f'<meta property="{k}" content="{html.escape(v)}">' for k, v in tags.items())
    return page.replace("</head>", meta + "</head>")

"""Database tables. Money is stored in fils (1 AED = 100 fils)."""

from datetime import date
from typing import Optional

from sqlalchemy import JSON, Column, LargeBinary, UniqueConstraint
from sqlmodel import Field, SQLModel, create_engine

from .settings import DATABASE_URL

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {},
    pool_pre_ping=True,
    hide_parameters=True,  # keeps personal data out of error logs
)


class Shop(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    slug: str = Field(unique=True)   # public address: /s/<slug>
    token: str = Field(unique=True)  # private address: /m/<token>
    name: str
    owner: str
    phone: str
    town: str
    category: str
    place: str = ""
    story: str = ""
    offer: str = ""
    licence: str = ""  # trade licence number; needed for offers, reminders and listing
    returns: str = ""  # return and refund policy
    lang: str = "ar"
    status: str = "new"  # new, listed (shown on the home page) or blocked
    demo: bool = False
    joined_on: date
    consent_version: str


class Event(SQLModel, table=True):
    """A festival or market with many stalls."""
    id: Optional[int] = Field(default=None, primary_key=True)
    slug: str = Field(unique=True)   # public address: /e/<slug>
    token: str = Field(unique=True)  # organiser's private address: /o/<token>
    name: str
    town: str
    starts_on: date
    ends_on: date
    scans: int = 0


class Stall(SQLModel, table=True):
    """A shop taking part in an event."""
    event_id: int = Field(foreign_key="event.id", primary_key=True)
    shop_id: int = Field(foreign_key="shop.id", primary_key=True, index=True)


class Product(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    shop_id: int = Field(foreign_key="shop.id", index=True)
    kind: str = "product"  # or "experience", such as a farm visit
    name: str
    unit: str = ""
    price: int
    lasts_days: Optional[int] = None  # when a buyer usually runs out
    available: bool = True
    ready_on: Optional[date] = None  # next harvest; until then customers can only reserve
    photo: Optional[bytes] = Field(default=None, sa_column=Column(LargeBinary))


class Visit(SQLModel, table=True):
    """Page views per day. Nothing about the visitor is stored."""
    __table_args__ = (UniqueConstraint("shop_id", "day", "source"),)
    id: Optional[int] = Field(default=None, primary_key=True)
    shop_id: int = Field(foreign_key="shop.id")
    day: date
    source: str  # qr or link
    count: int = 1


class Customer(SQLModel, table=True):
    __table_args__ = (UniqueConstraint("shop_id", "phone"),)
    id: Optional[int] = Field(default=None, primary_key=True)
    shop_id: int = Field(foreign_key="shop.id")
    token: str = Field(unique=True)  # private address: /c/<token>
    name: str
    phone: str
    lang: str
    messages_ok: bool
    joined_on: date
    messaged_on: Optional[date] = None
    event_id: Optional[int] = Field(default=None, foreign_key="event.id", index=True)  # where they met
    consent_version: str


class Order(SQLModel, table=True):
    __tablename__ = "orders"
    id: Optional[int] = Field(default=None, primary_key=True)
    shop_id: int = Field(foreign_key="shop.id", index=True)
    customer_id: Optional[int] = Field(default=None, foreign_key="customer.id", index=True)
    source: str  # stall (bought in person) or card (ordered later)
    status: str = "new"  # new, confirmed, done or cancelled
    items: list = Field(sa_column=Column(JSON, nullable=False))  # [{product_id, name, price, qty, ready_on}]
    total: int
    wanted_on: Optional[date] = None
    note: str = ""
    created_on: date
    repeat: bool = False          # ordered on a later day than the first visit
    after_message: bool = False   # ordered within 14 days of a reminder or offer
    event_id: Optional[int] = Field(default=None, foreign_key="event.id", index=True)
    again: Optional[bool] = None  # feedback: would you order again?
    comment: str = ""

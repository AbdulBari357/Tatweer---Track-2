"""What the API accepts. Limits match web/src/pages."""

import unicodedata
from datetime import date
from typing import Annotated, Literal, Optional

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator

Town = Literal["liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma"]
Category = Literal["dates", "honey", "dairy", "crafts", "food", "experiences"]
Lang = Literal["ar", "en"]


def whatsapp_number(v: str) -> str:
    """Digits with country code, as WhatsApp links need. Local UAE numbers get 971."""
    digits = "".join(str(unicodedata.digit(c)) for c in v if c.isdigit())
    digits = digits.removeprefix("00")
    if len(digits) == 10 and digits.startswith("05"):
        digits = "971" + digits[1:]
    if not 8 <= len(digits) <= 15 or digits.startswith("0"):
        raise ValueError("not a phone number")
    return digits


def must_agree(v: bool) -> bool:
    if not v:
        raise ValueError("consent is required")
    return v


Phone = Annotated[str, Field(max_length=30), AfterValidator(whatsapp_number)]
Agreed = Annotated[bool, AfterValidator(must_agree)]
Name = Annotated[str, Field(min_length=1, max_length=80)]


class Body(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class ShopIn(Body):
    name: Name
    owner: Name
    phone: Phone
    town: Town
    category: Category
    place: str = Field(default="", max_length=120)
    story: str = Field(default="", max_length=600)
    offer: str = Field(default="", max_length=120)
    licence: str = Field(default="", max_length=40)
    returns: str = Field(min_length=1, max_length=300)
    lang: Lang

    @model_validator(mode="after")
    def offer_needs_licence(self):
        if self.offer and not self.licence:
            raise ValueError("an offer needs a licence number")
        return self


class ShopCreate(ShopIn):
    consent: Agreed           # store the details and show the public ones
    responsible: Agreed       # the seller answers for licences, products and prices
    consent_transfer: Agreed  # keep them on servers outside the UAE


class ProductIn(Body):
    kind: Literal["product", "experience"] = "product"
    name: Name
    unit: str = Field(default="", max_length=40)
    price: int = Field(ge=0, le=10_000_000)
    lasts_days: Optional[int] = Field(default=None, ge=1, le=730)
    available: bool = True
    ready_on: Optional[date] = None


class Item(Body):
    product_id: int
    qty: int = Field(ge=1, le=99)


Items = Annotated[list[Item], Field(max_length=30)]


class CustomerIn(Body):
    name: Name
    phone: Phone
    lang: Lang
    items: Items = []
    messages_ok: bool
    consent: Agreed
    consent_transfer: Agreed


class OrderIn(Body):
    items: Items = Field(min_length=1)
    wanted_on: Optional[date] = None
    note: str = Field(default="", max_length=300)


class FeedbackIn(Body):
    again: bool
    comment: str = Field(default="", max_length=300)


class EventIn(Body):
    name: Name
    town: Town
    starts_on: date
    ends_on: date

    @model_validator(mode="after")
    def ends_after_start(self):
        if self.ends_on < self.starts_on:
            raise ValueError("the event ends before it starts")
        return self


class VisitIn(Body):
    source: Literal["qr", "link"]


class CardIn(Body):
    messages_ok: bool


class OrderStatus(Body):
    status: Literal["confirmed", "done", "cancelled"]


class ShopStatus(Body):
    status: Literal["new", "listed", "blocked"]

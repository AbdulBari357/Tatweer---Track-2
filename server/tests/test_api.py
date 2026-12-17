import os
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path

import pytest

# Settings are read on import, so these come first.
TMP = Path(tempfile.mkdtemp())
(TMP / "index.html").write_text("<html><head></head><body></body></html>")
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL", f"sqlite:///{TMP.as_posix()}/test.db")
os.environ["TEAM_PASSWORD"] = "test-password"
os.environ["WEB_DIR"] = str(TMP)

from fastapi.testclient import TestClient  # noqa: E402
from sqlmodel import Session, SQLModel  # noqa: E402

from app import main, security, services, settings  # noqa: E402
from app.models import engine  # noqa: E402
from app.schemas import whatsapp_number  # noqa: E402

DAY = date(2026, 12, 17)
TEAM = {"X-Team-Password": "test-password"}
SHOP = dict(name="Umm Ali Honey", owner="Umm Ali", phone="050 123 4567", town="liwa", category="honey",
            licence="CN-1", returns="7 days", lang="en", consent=True, responsible=True, consent_transfer=True)
PERSON = dict(name="Sara", phone="+44 7700 900123", lang="en", messages_ok=True, consent=True, consent_transfer=True)


@pytest.fixture
def api(monkeypatch):
    SQLModel.metadata.drop_all(engine)
    security.limiter.hits.clear()
    set_day(monkeypatch, 0)
    with TestClient(main.app) as client:
        yield client


def set_day(monkeypatch, days):
    monkeypatch.setattr(settings, "today", lambda: DAY + timedelta(days=days))


def open_shop(api, **changes):
    """A new shop with honey that lasts 30 days. Returns (manage address, public address, product id)."""
    mine = "/api/manage/" + api.post("/api/shops", json=SHOP | changes).json()["token"]
    pid = api.post(mine + "/products", json={"name": "Honey", "price": 12000, "lasts_days": 30}).json()["id"]
    return mine, "/api/shops/" + api.get(mine).json()["shop"]["slug"], pid


def join(api, shop, pid=None, **changes):
    items = [{"product_id": pid, "qty": 1}] if pid else []
    return "/api/cards/" + api.post(shop + "/customers", json=PERSON | {"items": items} | changes).json()["token"]


# ---- The main journey ----

def test_stall_to_repeat_order(api, monkeypatch):
    mine, shop, pid = open_shop(api)
    api.post(shop + "/visits", json={"source": "qr"})
    card = join(api, shop, pid)
    assert api.get(mine).json()["customers"][0]["running_out"] is None

    set_day(monkeypatch, 30)
    customer = api.get(mine).json()["customers"][0]
    assert customer["running_out"] == "Honey"
    assert api.post(f"{mine}/customers/{customer['id']}/messages").status_code == 204
    customer = api.get(mine).json()["customers"][0]
    assert customer["can_message"] is False and customer["running_out"] is None

    set_day(monkeypatch, 31)
    r = api.post(card + "/orders", json={"items": [{"product_id": pid, "qty": 2}], "note": "Gift box"})
    assert r.status_code == 201
    data = api.get(mine).json()
    assert data["orders"][0]["total"] == 24000 and data["orders"][0]["name"] == "Sara"
    assert data["results"]["repeat_orders"] == 0, "counts only after the producer confirms"
    api.patch(f"{mine}/orders/{r.json()['id']}", json={"status": "confirmed"})
    assert api.get(mine).json()["results"] == {
        "scans": 1, "link_visits": 0, "customers": 1, "repeat_orders": 1, "repeat_income": 24000, "after_message": 1,
        "answers": 0, "would_order_again": 0}


def test_same_day_order_is_not_a_repeat(api):
    mine, shop, pid = open_shop(api)
    order = api.post(join(api, shop) + "/orders", json={"items": [{"product_id": pid, "qty": 1}]}).json()["id"]
    api.patch(f"{mine}/orders/{order}", json={"status": "done"})
    assert api.get(mine).json()["results"]["repeat_orders"] == 0


def test_order_keeps_its_price(api):
    mine, shop, pid = open_shop(api)
    card = join(api, shop, pid)
    api.put(f"{mine}/products/{pid}", json={"name": "Honey", "price": 99000})
    assert api.get(card).json()["orders"][0]["total"] == 12000
    api.delete(f"{mine}/products/{pid}")
    assert api.get(card).json()["orders"][0]["items"][0]["name"] == "Honey"


def test_waiting_order_stops_the_reminder(api, monkeypatch):
    mine, shop, pid = open_shop(api)
    other = api.post(mine + "/products", json={"name": "Wax", "price": 100}).json()["id"]
    card = join(api, shop, pid)
    set_day(monkeypatch, 40)
    api.post(card + "/orders", json={"items": [{"product_id": other, "qty": 1}]})
    assert api.get(mine).json()["customers"][0]["running_out"] is None


def test_feedback_after_delivery(api):
    mine, shop, pid = open_shop(api)
    card = join(api, shop)
    order = api.post(card + "/orders", json={"items": [{"product_id": pid, "qty": 1}]}).json()["id"]
    address, answer = f"{card}/orders/{order}/feedback", {"again": True, "comment": "Call me, Sara"}
    assert api.put(address, json=answer).status_code == 409
    api.patch(f"{mine}/orders/{order}", json={"status": "done"})
    assert api.put(address, json=answer).status_code == 204
    data = api.get(mine).json()
    assert (data["results"]["answers"], data["results"]["would_order_again"]) == (1, 1)
    assert data["feedback"][0]["name"] == "Sara" and data["feedback"][0]["comment"] == "Call me, Sara"
    team = api.get("/api/team/shops", headers=TEAM).json()[0]["feedback"]
    assert team == [{"again": True, "comment": "Call me, Sara"}]
    other = join(api, shop, phone="0502222222")
    assert api.put(f"{other}/orders/{order}/feedback", json=answer).status_code == 404
    api.delete(card)
    data = api.get(mine).json()
    assert data["results"]["answers"] == 1 and "Sara" not in str(data["feedback"])


def test_reserve_the_next_harvest(api, monkeypatch):
    mine, shop, pid = open_shop(api)
    harvest = {"name": "Honey", "price": 12000, "lasts_days": 30, "ready_on": "2027-01-10"}
    api.put(f"{mine}/products/{pid}", json=harvest)
    assert api.post(shop + "/customers", json=PERSON | {"items": [{"product_id": pid, "qty": 1}]}).status_code == 422
    card = join(api, shop)
    wish = {"items": [{"product_id": pid, "qty": 3}]}
    assert api.post(card + "/orders", json=wish | {"wanted_on": "2027-01-09"}).status_code == 422
    order = api.post(card + "/orders", json=wish | {"wanted_on": "2027-01-10"}).json()["id"]
    assert api.get(mine).json()["products"][0]["reserved"] == 3
    api.patch(f"{mine}/orders/{order}", json={"status": "done"})
    assert api.get(mine).json()["products"][0]["reserved"] == 0
    set_day(monkeypatch, 24)  # harvest day: 10 January
    assert api.get(shop).json()["products"][0]["ready_on"] is None
    set_day(monkeypatch, 53)
    assert api.get(mine).json()["customers"][0]["running_out"] is None, "counts from the harvest, not the order"
    set_day(monkeypatch, 54)
    assert api.get(mine).json()["customers"][0]["running_out"] == "Honey"


def new_event(api, **changes):
    """Two-day event. Returns (public address, organiser address)."""
    body = {"name": "Liwa Festival", "town": "liwa", "starts_on": "2026-12-17", "ends_on": "2026-12-18"} | changes
    token = api.post("/api/team/events", json=body, headers=TEAM).json()["token"]
    return "/api/events/" + api.get(f"/api/organise/{token}").json()["slug"], f"/api/organise/{token}"


def test_festival_from_scan_to_repeat_order(api, monkeypatch):
    mine, shop, pid = open_shop(api)
    event, organiser = new_event(api)
    slug = event.split("/")[-1]
    before = join(api, shop, phone="0503333333")
    assert api.put(f"{mine}/events/{slug}").status_code == 204
    assert api.put(f"{mine}/events/{slug}").status_code == 204, "joining twice is harmless"
    assert api.get(event).json()["shops"] == [], "shown only after our team lists the shop"
    sid = api.get("/api/team/shops", headers=TEAM).json()[0]["id"]
    api.patch(f"/api/team/shops/{sid}", json={"status": "listed"}, headers=TEAM)
    assert len(api.get(event).json()["shops"]) == 1
    api.post(event + "/visits")
    card = join(api, shop, pid)
    set_day(monkeypatch, 5)
    for c in (card, before):
        order = api.post(c + "/orders", json={"items": [{"product_id": pid, "qty": 1}]}).json()["id"]
        api.patch(f"{mine}/orders/{order}", json={"status": "done"})
    page = api.get(organiser)
    assert page.json()["results"] == {"scans": 1, "customers": 1, "repeat_orders": 1, "repeat_income": 12000,
                                      "after_message": 0, "answers": 0, "would_order_again": 0}
    assert "Sara" not in page.text and "447700900123" not in page.text
    assert api.get("/api/events").json() == [], "over"
    assert api.put(f"{mine}/events/{slug}").status_code == 409
    assert api.delete(f"/api/team/events/{slug}", headers=TEAM).status_code == 204
    assert len(api.get(mine).json()["customers"]) == 2


def test_event_access(api):
    mine, _, _ = open_shop(api)
    event, organiser = new_event(api)
    slug = event.split("/")[-1]
    assert organiser.split("/")[-1] not in api.get(event).text + api.get("/api/events").text + api.get(mine).text
    body = {"name": "x", "town": "liwa", "starts_on": "2026-12-18", "ends_on": "2026-12-17"}
    assert api.post("/api/team/events", json=body, headers=TEAM).status_code == 422
    assert api.post("/api/team/events", json=body).status_code == 401
    assert api.put(f"/api/manage/demo/events/{slug}").status_code == 403
    api.put(f"{mine}/events/{slug}")
    assert api.delete(f"{mine}/events/{slug}").status_code == 204
    assert api.delete(mine).status_code == 204
    assert "Liwa Festival" in api.get("/e/" + slug).text


# ---- Input checks ----

@pytest.mark.parametrize("typed,stored", [
    ("050 123 4567", "971501234567"), ("+971 50 123 4567", "971501234567"),
    ("00971501234567", "971501234567"), ("٠٥٠١٢٣٤٥٦٧", "971501234567"), ("+44 7700 900123", "447700900123"),
])
def test_phone_numbers(typed, stored):
    assert whatsapp_number(typed) == stored


@pytest.mark.parametrize("bad", [
    {"phone": "12"}, {"phone": "0123"}, {"name": "  "}, {"consent": False}, {"consent_transfer": False},
    {"items": [{"product_id": 999, "qty": 1}]},
])
def test_bad_customer_refused(api, bad):
    _, shop, _ = open_shop(api)
    assert api.post(shop + "/customers", json=PERSON | bad).status_code == 422


def test_bad_order_refused(api):
    mine, shop, pid = open_shop(api)
    card = join(api, shop) + "/orders"
    good = {"items": [{"product_id": pid, "qty": 1}]}
    assert api.post(card, json=good | {"wanted_on": "2026-12-16"}).status_code == 422
    assert api.post(card, json={"items": []}).status_code == 422
    api.put(f"{mine}/products/{pid}", json={"name": "Honey", "price": 1, "available": False})
    assert api.post(card, json=good).status_code == 422


# ---- Privacy ----

def test_known_phone_does_not_open_the_old_card(api):
    _, shop, _ = open_shop(api)
    join(api, shop)
    r = api.post(shop + "/customers", json=PERSON | {"name": "Someone else"})
    assert r.status_code == 409 and "token" not in r.text


def test_messages_need_permission(api):
    mine, shop, _ = open_shop(api)
    card = join(api, shop)
    cid = api.get(mine).json()["customers"][0]["id"]
    api.patch(card, json={"messages_ok": False})
    assert api.get(mine).json()["customers"][0]["can_message"] is False
    assert api.post(f"{mine}/customers/{cid}/messages").status_code == 409


def test_visitor_deletes_everything_personal(api, monkeypatch):
    mine, shop, pid = open_shop(api)
    card = join(api, shop, pid)
    set_day(monkeypatch, 5)
    order = api.post(card + "/orders", json={"items": [{"product_id": pid, "qty": 1}], "note": "Villa 5"}).json()["id"]
    api.patch(f"{mine}/orders/{order}", json={"status": "done"})
    assert api.delete(card).status_code == 204
    assert api.get(card).status_code == 404
    page = api.get(mine)
    assert page.json()["results"]["repeat_orders"] == 1
    assert "Sara" not in page.text and "447700900123" not in page.text and "Villa 5" not in page.text


def test_old_customers_are_deleted(api, monkeypatch):
    mine, shop, pid = open_shop(api)
    join(api, shop, pid)
    later = DAY + timedelta(days=settings.RETENTION_DAYS + 1)
    with Session(engine) as s:
        services.purge_inactive(s, DAY + timedelta(days=30))
        assert len(api.get(mine).json()["customers"]) == 1
        services.purge_inactive(s, later)
    assert api.get(mine).json()["customers"] == []


def test_demo_never_keeps_real_details(api):
    join(api, "/api/shops/demo", name="Real Name", phone="0509999999")
    page = api.get("/api/manage/demo").text
    assert "Real Name" not in page and "971509999999" not in page
    assert api.delete("/api/manage/demo").status_code == 403
    assert api.put("/api/manage/demo", json=SHOP).status_code == 403


def test_unlicensed_shop_cannot_promote(api, monkeypatch):
    assert api.post("/api/shops", json=SHOP | {"licence": "", "offer": "10% off"}).status_code == 422
    mine, shop, pid = open_shop(api, licence="")
    join(api, shop, pid)
    set_day(monkeypatch, 60)
    customer = api.get(mine).json()["customers"][0]
    assert customer["can_message"] is False and customer["running_out"] is None
    assert api.post(f"{mine}/customers/{customer['id']}/messages").status_code == 409
    sid = api.get("/api/team/shops", headers=TEAM).json()[0]["id"]
    assert api.patch(f"/api/team/shops/{sid}", json={"status": "listed"}, headers=TEAM).status_code == 409


# ---- Access ----

def test_shops_cannot_touch_each_other(api):
    mine, shop, pid = open_shop(api)
    join(api, shop, pid)
    cid = api.get(mine).json()["customers"][0]["id"]
    other, _, _ = open_shop(api, name="Other")
    assert api.delete(f"{other}/customers/{cid}").status_code == 404
    assert api.delete(f"{other}/products/{pid}").status_code == 404
    assert api.put(f"{other}/products/{pid}/photo", content=b"\xff\xd8\xff").status_code == 404


def test_new_link_and_delete_shop(api):
    mine, shop, pid = open_shop(api)
    card = join(api, shop, pid)
    new = "/api/manage/" + api.post(mine + "/new-link").json()["token"]
    assert api.get(mine).status_code == 404 and api.get(new).status_code == 200
    assert api.delete(new).status_code == 204
    assert [api.get(u).status_code for u in (new, shop, card)] == [404] * 3


def test_public_page_hides_private_data(api):
    mine, shop, pid = open_shop(api)
    join(api, shop, pid)
    page = api.get(shop).text
    assert mine.split("/")[-1] not in page and "Sara" not in page


def test_team_lists_and_blocks_shops(api):
    _, shop, _ = open_shop(api)
    assert [x["name"] for x in api.get("/api/shops").json()] == ["Demo: Liwa Date Farm"]
    rows = api.get("/api/team/shops", headers=TEAM).json()
    assert [r["name"] for r in rows] == ["Umm Ali Honey"]
    address = f"/api/team/shops/{rows[0]['id']}"
    api.patch(address, json={"status": "listed"}, headers=TEAM)
    assert len(api.get("/api/shops").json()) == 2
    api.patch(address, json={"status": "blocked"}, headers=TEAM)
    assert api.get(shop).status_code == 404


def test_wrong_team_passwords_are_blocked(api):
    codes = [api.get("/api/team/shops", headers={"X-Team-Password": "x"}).status_code for _ in range(6)]
    assert codes == [401] * 5 + [429]
    assert api.get("/api/team/shops", headers=TEAM).status_code == 429


# ---- Photos, pages and traffic ----

def test_photos(api):
    mine, _, pid = open_shop(api)
    address = f"{mine}/products/{pid}/photo"
    assert api.put(address, content=b"<svg onload=alert(1)>").status_code == 415
    assert api.put(address, content=b"\xff\xd8\xff" + b"x" * security.MAX_PHOTO).status_code == 413
    assert api.put(address, content=b"\xff\xd8\xff ok").status_code == 204
    assert api.get(f"/api/photos/{pid}").headers["content-type"] == "image/jpeg"


def test_link_preview_is_escaped(api):
    _, shop, _ = open_shop(api, name='"><script>x</script>')
    page = api.get("/s/" + shop.split("/")[-1]).text
    assert "og:title" in page and "<script>" not in page


def test_pages_and_unknown_addresses(api):
    assert api.get("/privacy").status_code == 200
    assert api.get("/api/nothing").status_code == 404
    assert "DATABASE" not in api.get("/..%2f..%2fapp%2fsettings.py").text


def test_crash_hides_the_private_link(api, monkeypatch, caplog):
    mine, _, _ = open_shop(api)
    monkeypatch.setattr(services, "results", lambda *a: 1 / 0)
    caplog.set_level("INFO", "uvicorn.error")
    assert api.get(mine).json() == {"detail": "server error"}
    assert "unhandled error" in caplog.text
    assert mine.split("/")[-1] not in " ".join(r.getMessage() for r in caplog.records if r.name == "uvicorn.error")


def test_crowd_at_one_stall(api):
    mine, shop, _ = open_shop(api)
    with ThreadPoolExecutor(100) as pool:
        visits = list(pool.map(lambda _: api.post(shop + "/visits", json={"source": "qr"}).status_code, range(200)))
        same_person = list(pool.map(lambda _: api.post(shop + "/customers", json=PERSON).status_code, range(6)))
    assert visits == [204] * 200 and sorted(same_person) == [201] + [409] * 5
    assert api.get(mine).json()["results"]["scans"] == 200


def test_large_and_frequent_requests_refused(api, monkeypatch):
    assert api.post("/api/shops", content=b"x" * 20_000).status_code == 413
    monkeypatch.setattr(security, "REQUESTS_PER_MINUTE", 3)
    assert [api.get("/api/shops").status_code for _ in range(3)] == [200, 200, 429]
    assert api.get("/api/health").status_code == 200

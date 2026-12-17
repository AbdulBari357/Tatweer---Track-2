"""Environment settings. See server/.env.example."""

import os
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./return.db")
for prefix in ("postgres://", "postgresql://"):  # hosted databases use either form
    if DATABASE_URL.startswith(prefix):
        DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len(prefix):]

# Team page password. Empty = team page off.
TEAM_PASSWORD = os.getenv("TEAM_PASSWORD", "")
if not DATABASE_URL.startswith("sqlite") and len(TEAM_PASSWORD) < 12:
    TEAM_PASSWORD = ""  # online, a short password is easy to guess

# Address used in link previews, e.g. https://return.onrender.com
SITE_URL = os.getenv("SITE_URL", "http://localhost:8000").rstrip("/")
# Header with the visitor's real address. Set only behind a proxy that overwrites it.
CLIENT_IP_HEADER = os.getenv("CLIENT_IP_HEADER", "").lower()
# Customers are deleted after this many days without an order.
RETENTION_DAYS = int(os.getenv("RETENTION_DAYS", "730"))
# The built web app, served by this server.
WEB_DIR = Path(os.getenv("WEB_DIR", Path(__file__).parents[2] / "web" / "dist")).resolve()

UAE = timezone(timedelta(hours=4))  # no daylight saving


def today() -> date:
    return datetime.now(UAE).date()

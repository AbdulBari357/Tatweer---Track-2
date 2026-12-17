"""Request protection: rate limits, body size limit, security headers, safe errors and logs.

Limits are kept in memory, per server process. Use a shared store such as Redis
before running several servers.
"""

import asyncio
import logging
import re
import threading
import time
from collections import deque

from fastapi import HTTPException
from starlette.responses import JSONResponse

from . import settings

log = logging.getLogger("uvicorn.error")
# uvicorn's own access log prints full paths, which contain private tokens.
logging.getLogger("uvicorn.access").disabled = True

MAX_BODY = 16 * 1024
MAX_PHOTO = 300 * 1024
BODY_TIMEOUT_S = 20
MAX_TRACKED_KEYS = 10_000
# High, because a festival crowd can share one mobile network address.
REQUESTS_PER_MINUTE = 600
# Below the 15 database connections SQLAlchemy opens. The rest wait their turn;
# without this, a crowd can hold every connection and block itself.
AT_ONCE = 10

_TOKEN = re.compile(r"(/(?:m|c|o|api/manage|api/cards|api/organise)/)[^/]+")

HEADERS = {
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "no-referrer",
    "strict-transport-security": "max-age=31536000",
    "permissions-policy": "geolocation=(), camera=(), microphone=()",
    "content-security-policy": (
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
        "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
    ),
}


class RateLimiter:
    """Sliding window counter. hit() returns 0 if allowed, else seconds to wait."""

    def __init__(self) -> None:
        self.hits: dict[tuple, deque[float]] = {}
        self._lock = threading.Lock()

    def hit(self, key: tuple, limit: int, window_s: int, count: bool = True) -> int:
        now = time.monotonic()
        with self._lock:
            q = self.hits.get(key, deque())
            while q and q[0] <= now - window_s:
                q.popleft()
            if len(q) >= limit:
                return int(q[0] + window_s - now) + 1
            if count:
                q.append(now)
                if key not in self.hits and len(self.hits) >= MAX_TRACKED_KEYS:
                    self.hits.pop(next(iter(self.hits)))  # keeps memory bounded
                self.hits[key] = q
            return 0


limiter = RateLimiter()


def client_ip(scope) -> str:
    if settings.CLIENT_IP_HEADER:
        for name, value in scope["headers"]:
            if name == settings.CLIENT_IP_HEADER.encode():
                return value.decode("latin-1").strip()
    return scope["client"][0] if scope.get("client") else "unknown"


def limit(request, name: str, times: int, window_s: int, count: bool = True) -> None:
    if wait := limiter.hit((name, client_ip(request.scope)), times, window_s, count):
        raise HTTPException(429, "too many requests", headers={"Retry-After": str(wait)})


async def read_body(receive, max_bytes: int) -> bytes | None:
    """Whole request body, or None when it is over the limit."""
    body, more = b"", True
    while more:
        message = await receive()
        body += message.get("body", b"")
        if len(body) > max_bytes:
            return None
        more = message.get("more_body", False)
    return body


class ProtectionMiddleware:
    def __init__(self, app) -> None:
        self.app = app
        self.slots = asyncio.Semaphore(AT_ONCE)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["path"] == "/api/health":
            return await self.app(scope, receive, send)

        path, started, status, body = scope["path"], time.monotonic(), 0, None
        line = f"{scope['method']} {_TOKEN.sub(r'\1***', path)}"
        headers = dict(HEADERS)
        if path.startswith(("/m/", "/c/", "/o/", "/team")):
            headers["x-robots-tag"] = "noindex"

        async def send_with_headers(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                present = {k for k, _ in message["headers"]}
                if path.startswith("/api/") and b"cache-control" not in present:
                    headers["cache-control"] = "no-store"
                message["headers"] = [
                    *message["headers"], *((k.encode(), v.encode()) for k, v in headers.items())
                ]
            await send(message)

        async def replay():
            """Give the app the body we already read, then the live connection."""
            nonlocal body
            if body is None:
                return await receive()
            message, body = {"type": "http.request", "body": body}, None
            return message

        async def refuse(code: int, detail: str, extra: dict | None = None):
            await JSONResponse({"detail": detail}, code, extra)(scope, receive, send_with_headers)

        try:
            wait = limiter.hit(("all", client_ip(scope)), REQUESTS_PER_MINUTE, 60)
            if wait:
                return await refuse(429, "too many requests", {"Retry-After": str(wait)})
            max_bytes = MAX_PHOTO if path.endswith("/photo") else MAX_BODY
            try:
                body = await asyncio.wait_for(read_body(receive, max_bytes), BODY_TIMEOUT_S)
            except asyncio.TimeoutError:
                return await refuse(408, "request timed out")
            if body is None:
                return await refuse(413, "request too large")
            answer = []

            async def collect(message):
                answer.append(message)

            async with self.slots:
                await self.app(scope, replay, collect)
            for message in answer:  # sent after the slot is free, so a slow phone holds nobody up
                await send_with_headers(message)
        except Exception:
            log.exception("unhandled error: %s", line)
            if not status:
                await refuse(500, "server error")
        finally:
            log.info("%s %s %.0fms", line, status, 1000 * (time.monotonic() - started))

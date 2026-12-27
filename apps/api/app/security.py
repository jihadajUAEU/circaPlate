"""
Simple PIN-based access control, 7-day signed HttpOnly session cookies,
strict CORS allowlisting, and tiered sliding-window rate limiting.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from collections import defaultdict, deque
from typing import Optional

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import get_settings

SESSION_COOKIE = "circaplate_session"
SESSION_TTL_SECONDS = 7 * 24 * 3600  # 7 days

# Explicit public API allowlist — everything else under /api/* is default-deny when PIN is active.
PUBLIC_EXACT_PATHS = {
    "/api/health",
    "/api/auth/pin",
    "/api/auth/status",
    "/api/auth/logout",
    "/api/webhooks/whatsapp/inbound",
    "/api/game/plan",
    "/api/safety/evidence",
}
PUBLIC_PREFIXES = (
    "/api/scan/",
)


def configured_pins() -> dict[str, str]:
    """
    Parse ACCESS_PINS ("judge:482910,panel:739104") and/or ACCESS_PIN ("482910").
    Returns {pin_value: label}.
    """
    s = get_settings()
    pins: dict[str, str] = {}
    raw_multi = (os.getenv("ACCESS_PINS") or s.access_pins or "").strip()
    if raw_multi:
        for idx, entry in enumerate(raw_multi.split(","), start=1):
            entry = entry.strip()
            if not entry:
                continue
            if ":" in entry:
                label, code = entry.split(":", 1)
                label, code = label.strip() or f"judge-{idx}", code.strip()
            else:
                label, code = f"judge-{idx}", entry
            if code:
                pins[code] = label
    single = (os.getenv("ACCESS_PIN") or s.access_pin or "").strip()
    if single and single not in pins:
        pins[single] = "judge"
    return pins


def is_pin_required() -> bool:
    """
    PIN protection is active when ACCESS_PIN_REQUIRED=1, or automatically whenever
    ACCESS_PINS / ACCESS_PIN is configured (unless explicitly disabled with ACCESS_PIN_REQUIRED=0).
    """
    s = get_settings()
    flag = (os.getenv("ACCESS_PIN_REQUIRED") or s.access_pin_required or "").strip().lower()
    if flag in ("0", "false", "no", "off"):
        return False
    if flag in ("1", "true", "yes", "on"):
        return True
    return bool(configured_pins())


def match_pin(candidate: str) -> Optional[str]:
    """Constant-time PIN comparison. Returns the matched label or None."""
    if not candidate:
        return None
    candidate = candidate.strip()
    for code, label in configured_pins().items():
        if hmac.compare_digest(candidate.encode(), code.encode()):
            return label
    return None


def _signing_secret() -> bytes:
    s = get_settings()
    explicit = (os.getenv("SESSION_SECRET") or s.session_secret or "").strip()
    if explicit:
        return explicit.encode("utf-8")
    # Deterministic fallback derived from configured PINs so multi-replica containers
    # validate the same signed cookies even if SESSION_SECRET is not set separately.
    seed = "|".join(f"{label}:{code}" for code, label in sorted(configured_pins().items()))
    return hashlib.sha256(f"circaplate-pin-session-v1:{seed}".encode("utf-8")).digest()


def _b64u_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64u_decode(text: str) -> bytes:
    pad = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode(text + pad)


def session_ttl_seconds() -> int:
    s = get_settings()
    days = int(os.getenv("SESSION_TTL_DAYS") or s.session_ttl_days or 7)
    return max(1, days) * 24 * 3600


def create_session_token(label: str) -> str:
    payload = {
        "sub": label,
        "exp": int(time.time()) + session_ttl_seconds(),
        "v": 1,
    }
    encoded = _b64u_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(_signing_secret(), encoded.encode("ascii"), hashlib.sha256).digest()
    return f"{encoded}.{_b64u_encode(sig)}"


def verify_session_token(token: str) -> Optional[str]:
    if not token or "." not in token:
        return None
    try:
        encoded, sig_b64 = token.split(".", 1)
        expected = hmac.new(_signing_secret(), encoded.encode("ascii"), hashlib.sha256).digest()
        provided = _b64u_decode(sig_b64)
        if not hmac.compare_digest(expected, provided):
            return None
        payload = json.loads(_b64u_decode(encoded).decode("utf-8"))
        if payload.get("v") != 1 or int(payload.get("exp", 0)) < int(time.time()):
            return None
        return str(payload.get("sub") or "judge")
    except Exception:
        return None


def authenticate_request(request: Request) -> Optional[str]:
    """Check signed HttpOnly cookie first, then optional X-Access-Pin header."""
    cookie_token = request.cookies.get(SESSION_COOKIE, "")
    label = verify_session_token(cookie_token)
    if label and label in configured_pins().values():
        return label
    header_pin = request.headers.get("x-access-pin", "")
    if header_pin:
        return match_pin(header_pin)
    return None


def allowed_origins() -> list[str]:
    """Strict CORS origin allowlist (never wildcard with credentials)."""
    s = get_settings()
    raw = (os.getenv("ALLOWED_ORIGINS") or s.allowed_origins or "").strip()
    origins: list[str] = []
    if raw:
        origins.extend(o.strip().rstrip("/") for o in raw.split(",") if o.strip() and o.strip() != "*")
    public = (os.getenv("PUBLIC_APP_URL") or s.public_app_url or "").strip().rstrip("/")
    if public and public not in origins:
        origins.append(public)
    if not origins or any("localhost" in o or "127.0.0.1" in o for o in origins):
        for local in ("http://localhost:3000", "http://127.0.0.1:3000"):
            if local not in origins:
                origins.append(local)
    return origins


def client_ip(request: Request) -> str:
    xff = request.headers.get("x-forwarded-for", "")
    if xff:
        first = xff.split(",")[0].strip()
        if first:
            return first
    return request.client.host if request.client else "unknown"


class TieredRateLimiter:
    """
    Sliding-window rate limiter with optional Redis backend and automatic
    in-memory fallback for single-replica or local runs.
    """

    def __init__(self) -> None:
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._last_prune = 0.0
        self._redis = None
        self._redis_checked = False

    def _get_redis(self):
        if self._redis_checked:
            return self._redis
        self._redis_checked = True
        url = (os.getenv("REDIS_URL") or get_settings().redis_url or "").strip()
        if not url:
            return None
        try:
            import redis.asyncio as aioredis
            self._redis = aioredis.from_url(url, encoding="utf-8", decode_responses=True, socket_connect_timeout=1.5, socket_timeout=1.5)
        except Exception:
            self._redis = None
        return self._redis

    def _prune_memory(self, now: float) -> None:
        if now - self._last_prune < 120:
            return
        self._last_prune = now
        stale = [k for k, q in self._buckets.items() if not q or now - q[-1] > 1800]
        for k in stale:
            del self._buckets[k]

    async def allow(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int, int]:
        """Returns (allowed, remaining, retry_after_seconds)."""
        now = time.time()
        r = self._get_redis()
        if r is not None:
            try:
                rkey = f"rl:{key}"
                cutoff = now - window_seconds
                pipe = r.pipeline()
                pipe.zremrangebyscore(rkey, 0, cutoff)
                pipe.zcard(rkey)
                _, count = await pipe.execute()
                if count >= limit:
                    oldest = await r.zrange(rkey, 0, 0, withscores=True)
                    retry = max(1, int(window_seconds - (now - oldest[0][1]))) if oldest else window_seconds
                    return False, 0, retry
                member = f"{now:.6f}-{os.urandom(4).hex()}"
                pipe2 = r.pipeline()
                pipe2.zadd(rkey, {member: now})
                pipe2.expire(rkey, window_seconds + 5)
                await pipe2.execute()
                return True, max(0, limit - count - 1), 0
            except Exception:
                # Fall back gracefully to in-memory limiter if Redis hiccups
                pass

        self._prune_memory(now)
        bucket = self._buckets[key]
        cutoff = now - window_seconds
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= limit:
            retry = max(1, int(window_seconds - (now - bucket[0])))
            return False, 0, retry
        bucket.append(now)
        return True, max(0, limit - len(bucket)), 0


rate_limiter = TieredRateLimiter()


def rate_tier_for(path: str, method: str) -> Optional[tuple[str, int, int]]:
    """Return (tier_name, max_requests, window_seconds) or None to skip."""
    if path == "/api/health" or method == "OPTIONS":
        return None
    if path == "/api/auth/pin" and method == "POST":
        return ("auth", 5, 900)  # 5 attempts / 15 min per IP
    if path == "/api/extract" or path.startswith("/api/agents/"):
        return ("ai", 20, 60)  # 20 AI calls / min per session/IP
    if path.startswith("/api/maps/tile/"):
        return ("tiles", 180, 60)  # 180 map tiles / min
    if path.startswith("/api/"):
        return ("general", 120, 60)  # 120 API calls / min
    return None


def is_public_api_path(path: str) -> bool:
    if path in PUBLIC_EXACT_PATHS:
        return True
    return any(path.startswith(prefix) for prefix in PUBLIC_PREFIXES)


class SecurityMiddleware(BaseHTTPMiddleware):
    """Enforces tiered rate limiting, default-deny PIN session auth, and security headers."""

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        method = request.method.upper()

        # Allow CORS preflight through to CORSMiddleware
        if method == "OPTIONS":
            return await call_next(request)

        # Authenticate once up front so downstream handlers & rate limiter know the session
        pin_label = authenticate_request(request)
        request.state.pin_label = pin_label

        # 1. Rate limiting (skipped in tests only if RATE_LIMIT_DISABLED=1)
        rl_headers: dict[str, str] = {}
        if os.getenv("RATE_LIMIT_DISABLED") != "1":
            tier = rate_tier_for(path, method)
            if tier:
                tier_name, limit, window = tier
                subject = client_ip(request) if tier_name == "auth" else (pin_label or client_ip(request))
                allowed, remaining, retry_after = await rate_limiter.allow(f"{tier_name}:{subject}", limit, window)
                rl_headers = {
                    "X-RateLimit-Limit": str(limit),
                    "X-RateLimit-Remaining": str(remaining),
                }
                if not allowed:
                    return JSONResponse(
                        {
                            "detail": (
                                f"Too many PIN attempts. Try again in {retry_after}s."
                                if tier_name == "auth"
                                else f"Rate limit exceeded. Retry in {retry_after}s."
                            ),
                            "code": "RATE_LIMITED",
                            "retry_after": retry_after,
                        },
                        status_code=429,
                        headers={**rl_headers, "Retry-After": str(retry_after)},
                    )

        # 2. Default-deny PIN guard for all non-public /api/* routes
        if path.startswith("/api/") and is_pin_required() and not is_public_api_path(path):
            if not pin_label:
                return JSONResponse(
                    {"detail": "PIN required", "code": "PIN_REQUIRED"},
                    status_code=401,
                    headers=rl_headers,
                )

        response = await call_next(request)

        # 3. Security headers + rate-limit headers
        for k, v in rl_headers.items():
            response.headers[k] = v
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response

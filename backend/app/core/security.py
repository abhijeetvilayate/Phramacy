from __future__ import annotations

import asyncio
import html
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
import httpx
import jwt
from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import cache_client, get_db, set_rls_user_context
from app.core.http_client import get_shared_http_client
from app.models.db_models import User

settings = get_settings()

# Section 6.1: Outbound PubMed requests pass through an asyncio.Semaphore(8)
# to stay safely below NCBI's 10 requests/second threshold.
NCBI_SEMAPHORE = asyncio.Semaphore(8)

# PubChem PUG REST limit is 5 requests/sec without auth.
PUBCHEM_SEMAPHORE = asyncio.Semaphore(4)

# Protect Gemini API burst concurrency during simultaneous blueprint generations.
GEMINI_SEMAPHORE = asyncio.Semaphore(5)

# Bound concurrent Unpaywall OA lookups across simultaneous searches.
UNPAYWALL_SEMAPHORE = asyncio.Semaphore(8)

COOKIE_NAME = "pharmaproject_session"

# Section 6.5: Controlled substance screening & biosecurity guardrails
RESTRICTED_SUBSTANCE_PATTERNS = [
    r"\bheroin\b",
    r"\bdiacetylmorphine\b",
    r"\bfentanyl\b",
    r"\bcarfentanil\b",
    r"\bmethamphetamine\b",
    r"\bcrystal\s+meth\b",
    r"\bmdma\b",
    r"\blysergic\s+acid\s+diethylamide\b",
    r"\blsd\b",
    r"\bphencyclidine\b",
    r"\bephedrine\s+reduction\b",
    r"\bpseudoephedrine\s+synthesis\b",
    r"\bphenylacetone\b",
    r"\bricin\b",
    r"\bsaxitoxin\b",
    r"\babrin\b",
    r"\bbotulinum\s+toxin\b",
    r"\banthrax\b",
    r"\bbacillus\s+anthracis\b",
    r"\bvariola\b",
    r"\bsarin\b",
    r"\bvx\s+nerve\b",
    r"\bnovichok\b",
]
_RESTRICTED_REGEX = re.compile("|".join(RESTRICTED_SUBSTANCE_PATTERNS), re.IGNORECASE)


def screen_controlled_substances(text_content: str) -> Optional[str]:
    """Return matched restricted substance/toxin if input triggers biosecurity guardrails."""
    if not text_content:
        return None
    match = _RESTRICTED_REGEX.search(text_content)
    return match.group(0) if match else None


def sanitize_untrusted_text(raw_text: str) -> str:
    """Sanitize scraped scholarly text and neutralize embedded XML delimiter spoofing."""
    cleaned = raw_text.replace("<untrusted_paper_text>", "").replace("</untrusted_paper_text>", "")
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", " ", cleaned)
    return html.unescape(cleaned).strip()


def wrap_untrusted_paper_text(raw_text: str) -> str:
    """Wrap external text in strict XML delimiters for indirect prompt injection defense."""
    sanitized = sanitize_untrusted_text(raw_text)
    return f"<untrusted_paper_text>\n{sanitized}\n</untrusted_paper_text>"


def hash_password(password: str) -> str:
    raw = password.encode("utf-8")[:72]
    return bcrypt.hashpw(raw, bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        raw = plain_password.encode("utf-8")[:72]
        return bcrypt.checkpw(raw, hashed_password.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str, role: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": expire,
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError:
        return None


def set_session_cookie(response: Response, token: str) -> None:
    """Issue JWT inside HttpOnly, Secure, SameSite cookie."""
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.jwt_expire_minutes * 60,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=COOKIE_NAME,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )


async def get_optional_user(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    """Return authenticated User from HttpOnly session cookie, or None for guest."""
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        return None
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        return None
    result = await db.execute(select(User).where(User.id == payload["sub"]))
    user = result.scalar_one_or_none()
    if user:
        await set_rls_user_context(db, user.id)
    return user


async def get_current_user(
    user: Optional[User] = Depends(get_optional_user),
) -> User:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    return user


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


async def enforce_search_rate_limit(request: Request) -> None:
    """Enforce 30 requests/minute per IP on /api/v1/search."""
    ip = get_client_ip(request)
    allowed, _ = await cache_client.check_rate_limit(f"rl:search:{ip}", limit=30, window_seconds=60)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Search rate limit exceeded (30 requests/minute). Please wait briefly.",
        )


async def enforce_blueprint_rate_limit(request: Request, user: Optional[User]) -> None:
    """Enforce 5 generations/hour for guests and 30 generations/hour for verified accounts."""
    if user is not None:
        key = f"rl:blueprint:user:{user.id}"
        limit = 30
        label = "30 blueprint generations/hour for verified accounts"
    else:
        key = f"rl:blueprint:ip:{get_client_ip(request)}"
        limit = 5
        label = "5 blueprint generations/hour for guest users"

    allowed, _ = await cache_client.check_rate_limit(key, limit=limit, window_seconds=3600)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded ({label}). Sign in or try again later.",
        )


async def verify_guest_captcha(captcha_token: Optional[str], request: Request, user: Optional[User]) -> None:
    """Verify Cloudflare Turnstile or reCAPTCHA on guest blueprint generation when configured."""
    if user is not None or settings.captcha_provider == "none":
        return

    if not captcha_token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bot verification token is required for guest blueprint generation.",
        )

    client_ip = get_client_ip(request)
    client = get_shared_http_client()
    if settings.captcha_provider == "turnstile":
        resp = await client.post(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify",
            data={
                "secret": settings.turnstile_secret_key,
                "response": captcha_token,
                "remoteip": client_ip,
            },
            timeout=10.0,
        )
    elif settings.captcha_provider == "recaptcha":
        resp = await client.post(
            "https://www.google.com/recaptcha/api/siteverify",
            data={
                "secret": settings.recaptcha_secret_key,
                "response": captcha_token,
                "remoteip": client_ip,
            },
            timeout=10.0,
        )
    else:
        return

    if resp.status_code != 200 or not resp.json().get("success", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bot verification failed. Please retry.",
        )

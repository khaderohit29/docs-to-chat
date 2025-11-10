"""
Authentication helpers for securing the FastAPI application with Better Auth.
"""
from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Dict, Optional

import httpx
from fastapi import status
from jose import ExpiredSignatureError, JWTError, jwt

from api.config import settings

logger = logging.getLogger(__name__)


class AuthenticationError(Exception):
    """Raised when a request cannot be authenticated."""

    def __init__(self, detail: str, status_code: int = status.HTTP_401_UNAUTHORIZED):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code


class JWKSCache:
    """Simple in-memory cache for Better Auth JWKS responses."""

    def __init__(self, ttl_seconds: int):
        self._ttl = ttl_seconds
        self._jwks: Dict[str, Any] | None = None
        self._expires_at = 0.0
        self._lock = asyncio.Lock()

    async def get_jwks(self, *, kid: Optional[str] = None) -> Dict[str, Any]:
        """
        Return cached JWKS, refreshing if expired or missing the requested kid.
        """
        async with self._lock:
            now = time.monotonic()
            needs_refresh = (
                self._jwks is None
                or now >= self._expires_at
                or (kid and not self._contains_kid(kid))
            )

            if needs_refresh:
                await self._refresh()

            assert self._jwks is not None
            return self._jwks

    def invalidate(self) -> None:
        """Force cache refresh on next request."""
        self._expires_at = 0.0

    async def _refresh(self) -> None:
        """Fetch JWKS from Better Auth."""
        logger.debug("Fetching Better Auth JWKS from %s", settings.better_auth_jwks_url)
        try:
            async with httpx.AsyncClient(timeout=settings.BETTER_AUTH_HTTP_TIMEOUT) as client:
                response = await client.get(settings.better_auth_jwks_url)
                response.raise_for_status()
                data = response.json()
        except httpx.HTTPError as exc:
            logger.error("Failed to fetch Better Auth JWKS: %s", exc)
            raise AuthenticationError("Unable to verify authorization token") from exc
        except Exception as exc:
            logger.error("Unexpected error fetching JWKS: %s", exc)
            raise AuthenticationError("Unable to verify authorization token") from exc

        if "keys" not in data or not isinstance(data["keys"], list):
            logger.error("Invalid JWKS payload returned by Better Auth: %s", data)
            raise AuthenticationError("Unable to verify authorization token")

        self._jwks = data
        self._expires_at = time.monotonic() + self._ttl
        logger.debug("Cached Better Auth JWKS with %d keys", len(data["keys"]))

    def _contains_kid(self, kid: str) -> bool:
        if not self._jwks:
            return False
        return any(key.get("kid") == kid for key in self._jwks.get("keys", []))


jwks_cache = JWKSCache(ttl_seconds=settings.BETTER_AUTH_JWKS_CACHE_SECONDS)


def extract_bearer_token(authorization_header: Optional[str]) -> Optional[str]:
    """
    Extract a bearer token from the Authorization header.
    """
    if not authorization_header:
        return None

    scheme, _, token = authorization_header.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None

    token = token.strip()
    return token or None


async def authenticate_bearer_token(authorization_header: Optional[str]) -> Dict[str, Any]:
    """
    Validate Authorization header using Better Auth and return decoded claims.
    """
    token = extract_bearer_token(authorization_header)
    if not token:
        raise AuthenticationError("Missing bearer token")

    return await decode_better_auth_token(token)


async def decode_better_auth_token(token: str) -> Dict[str, Any]:
    """
    Decode and verify a Better Auth JWT, returning its claims.
    """
    try:
        header = jwt.get_unverified_header(token)
    except JWTError as exc:
        logger.debug("Failed to parse JWT header: %s", exc)
        raise AuthenticationError("Invalid authorization token")

    kid = header.get("kid")
    jwks = await jwks_cache.get_jwks(kid=kid)
    key = _find_key(jwks, kid)

    if key is None:
        jwks_cache.invalidate()
        jwks = await jwks_cache.get_jwks()
        key = _find_key(jwks, kid)

    if key is None:
        logger.warning("JWT signed with unknown key id: %s", kid)
        raise AuthenticationError("Invalid authorization token")

    decode_kwargs: Dict[str, Any] = {
        "algorithms": settings.better_auth_algorithms,
        "issuer": settings.better_auth_issuer,
        "options": {"verify_at_hash": False, "verify_aud": bool(settings.better_auth_audience)},
    }

    if settings.better_auth_audience:
        decode_kwargs["audience"] = settings.better_auth_audience

    try:
        claims = jwt.decode(token, key, **decode_kwargs)
    except ExpiredSignatureError:
        raise AuthenticationError("Token expired")
    except JWTError as exc:
        logger.debug("JWT verification failed: %s", exc)
        raise AuthenticationError("Invalid authorization token")

    return claims


def _find_key(jwks: Dict[str, Any], kid: Optional[str]) -> Optional[Dict[str, Any]]:
    """
    Lookup the signing key by key id. If kid is None and only one key is available,
    return that key.
    """
    keys = jwks.get("keys", [])
    if not keys:
        return None

    if kid:
        for key in keys:
            if key.get("kid") == kid:
                return key
        return None

    if len(keys) == 1:
        return keys[0]

    return None





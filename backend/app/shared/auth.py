import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit
from uuid import UUID

import jwt
from dotenv import load_dotenv
from fastapi import Header, HTTPException
from jwt import PyJWKClient

load_dotenv(Path(__file__).resolve().parents[2] / ".env", override=False)

ALLOWED_ALGORITHMS = ["ES256", "RS256", "EdDSA"]


@dataclass(frozen=True)
class AuthenticatedUser:
    id: UUID
    access_token: str


@lru_cache(maxsize=8)
def _jwks_client(project_url: str) -> PyJWKClient:
    jwks_url = f"{project_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
    return PyJWKClient(jwks_url, cache_jwk_set=True, lifespan=300, timeout=5)


def get_supabase_project_url() -> str:
    project_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    if not project_url:
        raise HTTPException(status_code=503, detail="Supabase API authentication is not configured.")
    try:
        parsed_url = urlsplit(project_url)
        is_local_http = parsed_url.scheme == "http" and parsed_url.hostname in {
            "localhost",
            "127.0.0.1",
            "::1",
        }
        if (
            not parsed_url.hostname
            or (parsed_url.scheme != "https" and not is_local_http)
            or parsed_url.username
            or parsed_url.password
            or parsed_url.path not in ("", "/")
            or parsed_url.query
            or parsed_url.fragment
        ):
            raise ValueError("Invalid Supabase project URL.")
    except ValueError as error:
        raise HTTPException(status_code=503, detail="Supabase project URL is invalid.") from error
    return project_url


def get_authenticated_user(
    authorization: str | None = Header(default=None, alias="Authorization"),
) -> AuthenticatedUser:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="A Supabase bearer token is required.")

    project_url = get_supabase_project_url()

    token = authorization[7:].strip()
    if not token:
        raise HTTPException(status_code=401, detail="A Supabase bearer token is required.")

    issuer = f"{project_url}/auth/v1"
    try:
        signing_key = _jwks_client(project_url).get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=ALLOWED_ALGORITHMS,
            audience="authenticated",
            issuer=issuer,
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
        if claims.get("role") != "authenticated":
            raise jwt.InvalidTokenError("JWT role is not authenticated.")
        user_id = UUID(claims["sub"])
    except jwt.PyJWKClientConnectionError as error:
        raise HTTPException(status_code=503, detail="Supabase signing keys are unavailable.") from error
    except (jwt.PyJWTError, KeyError, ValueError) as error:
        raise HTTPException(status_code=401, detail="Supabase bearer token is invalid or expired.") from error

    return AuthenticatedUser(id=user_id, access_token=token)

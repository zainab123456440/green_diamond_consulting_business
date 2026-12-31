import os
from typing import Any

import httpx
from fastapi import Depends, HTTPException

from .auth import AuthenticatedUser, get_authenticated_user, get_supabase_project_url


class SupabaseRestClient:
    def __init__(self, project_url: str, public_key: str, access_token: str):
        self.base_url = f"{project_url.rstrip('/')}/rest/v1"
        self.public_key = public_key
        self.access_token = access_token

    def request(
        self,
        method: str,
        table: str,
        *,
        params: dict[str, str] | None = None,
        payload: dict[str, Any] | None = None,
    ) -> Any:
        headers = {
            "apikey": self.public_key,
            "Authorization": f"Bearer {self.access_token}",
            "Accept": "application/json",
        }
        if payload is not None:
            headers["Content-Type"] = "application/json"
            headers["Prefer"] = "return=representation"

        try:
            response = httpx.request(
                method,
                f"{self.base_url}/{table}",
                params=params,
                json=payload,
                headers=headers,
                timeout=10,
            )
        except httpx.TimeoutException as error:
            raise HTTPException(status_code=503, detail="Supabase data request timed out.") from error
        except httpx.RequestError as error:
            raise HTTPException(status_code=503, detail="Supabase data service is unavailable.") from error

        if response.status_code in (401, 403):
            raise HTTPException(status_code=403, detail="Supabase denied this organization-scoped request.")
        if response.status_code == 404:
            raise HTTPException(status_code=404, detail="The requested record was not found.")
        if response.status_code == 409:
            raise HTTPException(status_code=409, detail="The record conflicts with an existing database constraint.")
        if response.status_code >= 400:
            if response.status_code < 500:
                raise HTTPException(status_code=422, detail="Supabase rejected the record or query.")
            raise HTTPException(status_code=502, detail="Supabase data service returned an error.")
        if response.status_code == 204 or not response.content:
            return None
        try:
            return response.json()
        except ValueError as error:
            raise HTTPException(status_code=502, detail="Supabase returned an invalid response.") from error


def require_single_record(records: Any) -> dict[str, Any]:
    if (
        not isinstance(records, list)
        or len(records) != 1
        or not isinstance(records[0], dict)
    ):
        raise HTTPException(status_code=502, detail="Supabase did not return the expected record.")
    return records[0]


def get_supabase_rest_client(
    caller: AuthenticatedUser = Depends(get_authenticated_user),
) -> SupabaseRestClient:
    project_url = get_supabase_project_url()
    public_key = (
        os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip()
        or os.getenv("SUPABASE_ANON_KEY", "").strip()
    )
    if not project_url or not public_key:
        raise HTTPException(status_code=503, detail="Supabase database access is not configured.")
    return SupabaseRestClient(project_url, public_key, caller.access_token)

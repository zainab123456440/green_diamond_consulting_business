from dataclasses import dataclass
from uuid import UUID

from fastapi import Depends, HTTPException, Query

from .auth import AuthenticatedUser, get_authenticated_user
from .supabase_rest import SupabaseRestClient, get_supabase_rest_client


@dataclass(frozen=True)
class TenantContext:
    organization_id: UUID
    caller: AuthenticatedUser
    role: str
    database: SupabaseRestClient

    @property
    def is_admin(self) -> bool:
        return self.role in {"owner", "admin"}


def require_organization_membership(
    organization_id: UUID,
    caller: AuthenticatedUser,
    database: SupabaseRestClient,
) -> TenantContext:
    memberships = database.request(
        "GET",
        "organization_memberships",
        params={
            "select": "role",
            "organization_id": f"eq.{organization_id}",
            "user_id": f"eq.{caller.id}",
            "limit": "1",
        },
    )
    if not memberships:
        raise HTTPException(status_code=403, detail="You are not a member of this organization.")
    return TenantContext(
        organization_id=organization_id,
        caller=caller,
        role=memberships[0]["role"],
        database=database,
    )


def get_tenant_context(
    organization_id: UUID = Query(...),
    caller: AuthenticatedUser = Depends(get_authenticated_user),
    database: SupabaseRestClient = Depends(get_supabase_rest_client),
) -> TenantContext:
    return require_organization_membership(organization_id, caller, database)


def require_admin(context: TenantContext) -> None:
    if not context.is_admin:
        raise HTTPException(status_code=403, detail="Organization owner or admin approval is required.")


def get_org_scoped_record(
    context: TenantContext,
    table: str,
    record_id: UUID,
) -> dict:
    records = context.database.request(
        "GET",
        table,
        params={
            "select": "*",
            "id": f"eq.{record_id}",
            "organization_id": f"eq.{context.organization_id}",
            "limit": "1",
        },
    )
    if not records:
        raise HTTPException(status_code=404, detail="The requested record was not found.")
    return records[0]

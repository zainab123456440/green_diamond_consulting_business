# Supabase database and protected API setup

## What this adds

`supabase/migrations/20261231030000_tenant_module_foundation.sql` creates the shared tenant and product foundation. `supabase/migrations/20261231120000_operation_one_workflows.sql` adds the Operation One draft workflow persistence:

- Organizations and user memberships. Creating an organization automatically makes its creator the owner; membership rows cannot be directly inserted or edited by regular API clients.
- Nine shared product/tier metadata rows. All Kajabi offer IDs, prices, and quotas remain unset.
- Minimal Marketing workspace records, Executive assessment/action records, and Operation One task/agent-run records.
- Tenant-scoped RLS using the verified Supabase user ID and organization membership. HR and Finance Operations tasks and run records are visible only to organization owners/admins.
- Draft and approval metadata. Owner/admin approval changes a record's status only; it does not trigger external actions.

Operation One workflow runs persist only validated draft output and model/token usage metadata; raw inputs and prompts are not persisted. Workflow RPCs derive the actor from `auth.uid()`, verify membership and HR/Finance admin restrictions, and write task plus run atomically. Draft editing is limited to the creator or an owner/admin, and approval is still a status-only internal operation. The older `POST /tasks/{task_id}/agent-runs` route remains explicitly `not_configured`; use the role-specific draft routes below to generate a real draft when OpenAI is configured.

## Configure and apply

1. Create or select the Supabase project and enable Email authentication.
2. Install the Supabase CLI and authenticate with it locally.
3. Link this repository to your project and apply the migration:

   ```powershell
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   ```

   Review the migration against the target project's existing schema before applying it. No project ref, database password, or project credentials are stored here.
4. Set `SUPABASE_URL` and the public anon/publishable key in `backend/.env`, based on `backend/.env.example`. The same project URL and public key are configured for the frontend in `frontend/.env.local`. Restart both services after configuring them.
5. Create an email/password user in Supabase Auth, sign in through the frontend, then create an organization using the authenticated Operation One workspace UI or API.

For a deployed frontend on a different origin, set `CORS_ALLOWED_ORIGINS` in the backend deployment environment to a comma-separated list of exact HTTPS frontend origins. The local `.env.example` defaults to loopback origins only. Wildcards and remote HTTP origins are rejected; the browser API supports the `PATCH` draft-edit method.

The API validates asymmetric Supabase JWTs (`ES256`, `RS256`, or `EdDSA`) against the project's published JWKS endpoint, checks the authenticated audience/issuer/role, and passes the original user bearer token to Supabase PostgREST with the public API key. RLS policies enforce row-level organization membership as defense in depth. No service-role key is used. The Supabase project must use a supported asymmetric JWT signing key; legacy shared-secret HS256 tokens are intentionally rejected.

## Authenticated data routes

All routes below require `Authorization: Bearer <Supabase access token>`. Organization-scoped routes take `organization_id` as a query parameter; the API checks membership before querying and Postgres RLS independently checks it again.

The frontend exports `useSupabaseAccessToken()` from `frontend/components/auth-gate.tsx` for client components and `requestAuthenticatedJson()` from `frontend/lib/api.ts` to send that user token to these endpoints. Do not substitute a service-role token.

- `GET/POST /api/organizations`
- `GET/POST /api/products/marketing/workspaces`
- `GET/POST /api/products/executive/assessments`
- `GET/POST /api/products/executive/assessments/{assessment_id}/actions`
- `POST /api/products/executive/assessments/{assessment_id}/actions/{action_id}/approve` (owner/admin)
- `GET/POST /api/products/operation-one/tasks`
- `POST /api/products/operation-one/agents/{agent_id}/drafts` (verified member; HR/Finance owner/admin only)
- `POST /api/products/operation-one/tasks/{task_id}/regenerate` (draft creator or owner/admin)
- `PATCH /api/products/operation-one/tasks/{task_id}/draft` (draft creator or owner/admin; output contract checked)
- `POST /api/products/operation-one/tasks/{task_id}/approve` (owner/admin)
- `POST /api/products/operation-one/tasks/{task_id}/agent-runs` (stores a not-configured record only)
- `GET /api/products/operation-one/tasks/{task_id}/agent-runs`

Membership IDs, creator IDs, approval IDs, statuses, and operation role IDs are derived or constrained by the API and database rather than trusted from arbitrary client payloads. The Operation One UI includes role-specific forms, tenant selection/creation, task and approval lists, output editing, and draft regeneration. Original prompt inputs are not stored; regeneration asks the user to enter the source information again. Finance requires fictional aggregate amounts; HR is limited to generic role/onboarding/training material. The UI excludes those roles for non-admin members, and API/database checks enforce the restriction independently.

## Deployment status and limits

This is a versioned schema/API foundation, not a provisioned production database. No Supabase project or credentials were supplied, so the migrations have not been applied, live RLS/RPC behavior has not been exercised against Postgres, and no production deployment is claimed. API JWT and workflow behavior can be locally tested with generated signing keys and mocked provider/database calls; that does not verify production Postgres policy execution. Have a database owner review and apply both migrations in a disposable/staging Supabase project first.

No synthetic product demo routes are exposed. Local synthetic fixtures remain in the preserved source/tests for regression checks only and are not a production data source. Public product/tier catalogs contain configuration metadata, not tenant data. Before production launch, additionally complete project-level review, backups/restore testing, retention policy, invite/member-management design, monitoring, HTTPS deployment, rate limits, and approved Supabase/OpenAI configuration. Do not submit actual HR/financial data without separate privacy/security review.

# Supabase database and protected API setup

## What this adds

`supabase/migrations/20261231030000_tenant_module_foundation.sql` creates:

- Organizations and user memberships. Creating an organization automatically makes its creator the owner; membership rows cannot be directly inserted or edited by regular API clients.
- Nine shared product/tier metadata rows. All Kajabi offer IDs, prices, and quotas remain unset.
- Minimal Marketing workspace records, Executive assessment/action records, and Operation One task/agent-run records. No unbounded inputs, personal details, financial transactions, prompts, or model outputs are persisted by these endpoints.
- Tenant-scoped RLS using the verified Supabase user ID and organization membership. HR and Finance Operations tasks and run records are visible only to organization owners/admins.
- Draft and approval metadata. Owner/admin approval changes a record's status only; it does not trigger external actions.

Operation One run creation records `status: not_configured` only. It does not invoke an LLM. The five agent prompts/contracts are catalog definitions and remain advisory-only.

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
5. Create an email/password user in Supabase Auth, sign in through the frontend, then create an organization using the authenticated API.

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
- `POST /api/products/operation-one/tasks/{task_id}/approve` (owner/admin)
- `POST /api/products/operation-one/tasks/{task_id}/agent-runs` (stores a not-configured record only)
- `GET /api/products/operation-one/tasks/{task_id}/agent-runs`

Membership IDs, creator IDs, approval IDs, statuses, and operation role IDs are derived or constrained by the API and database rather than trusted from arbitrary client payloads. HR/Finance role tasks are admin-only and accept title-only records; do not add sensitive context fields without a separate privacy/security design.

## Deployment status and limits

This is a versioned schema/API foundation, not a provisioned production database. No Supabase project or credentials were supplied, so the migration has not been applied, live RLS behavior has not been exercised against Postgres, and no production deployment is claimed. API JWT behavior is locally tested with generated signing keys; the migration has static security-contract tests. Have a database owner review and apply the migration in a disposable/staging Supabase project first.

The existing synthetic demo routes and product/tier catalogs are public; they contain only bundled synthetic data or configuration metadata. They are not tenant data. Before production launch, additionally complete project-level review, backups/restore testing, retention policy, invite/member-management design, monitoring, HTTPS deployment, rate limits, and any approved model-provider configuration. Do not enable an agent runtime or store HR/financial payloads without separate authorization and security review.

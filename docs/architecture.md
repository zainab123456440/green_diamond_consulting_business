# Application architecture

## Structure

- `frontend/app/marketing`, `frontend/app/executive`, and `frontend/app/operation-one` are separate product routes with module-local section routes under `frontend/app/[productId]/[sectionId]`. Each workspace has its own sidebar; the global header hides other product links while inside a module. `frontend/lib/module-navigation.ts` defines supported and explicitly unconfigured sections. `frontend/components/` contains shared navigation, product catalog, workspace presentation, and entitlement-catalog UI; `frontend/lib/contracts.ts` and `frontend/lib/api.ts` hold shared client-side contracts and API access.
- `backend/app/modules/marketing`, `backend/app/modules/executive`, and `backend/app/modules/operation_one` provide per-product FastAPI routers/adapters over the preserved core services. `backend/app/shared/` owns product/tenant contracts, Supabase JWT validation, user-scoped PostgREST access, authenticated agent execution, and shared endpoints.
- `supabase/migrations/` contains versioned Postgres schema and RLS policies. It is a foundation only until applied to the user's Supabase project.
- `GET /api/products`, `GET /api/entitlements/catalog`, and `GET /api/products/operation-one/agents` return public catalogs. `POST /api/products/marketing/demo` and `/api/products/executive/demo` run only bundled offline/synthetic demos; Operation One's demo endpoint remains unavailable. Production data routes under `/api/organizations`, `/api/products/marketing/workspaces`, `/api/products/executive/assessments`, and `/api/products/operation-one/tasks` require a verified user JWT and organization membership.
- `backend/app/workforce/` contains the separate nine-role Marketing workforce, its role definitions, prompts, knowledge/claim data, examples, export helpers, and tests.
- `backend/app/executive/` contains the seven-pillar Executive review engine, role jobs, agent definitions, deterministic schemas, examples, required source snapshots, and tests.
- `scripts/` contains Windows setup and verification helpers; `docs/` contains retained product and technical acceptance requirements plus the source inventory.

## Execution boundaries

The HTTP demo endpoints load fixed synthetic examples and never accept client business records. Marketing is run in fixture mode; Executive is run through its deterministic offline assessment. Both return review-only data and `action_allowed: false`. Operation One exposes five role definitions only; its workflow demo endpoint remains unavailable, and it is not mapped to the separate Executive Operations & Systems advisor. Its catalog reports whether the optional draft runtime is configured; workflow execution, data sources, and external actions remain disabled.

Operation One's Executive Assistant, Operations Manager, HR, Finance Operations, and Quality/Documentation each have a distinct prompt and input/output contract in `backend/app/operation_one/agents/`. All 21 preserved Marketing, Executive, and Operation One role definitions are available through the authenticated OpenAI draft runtime when configured. Routine is routed to Luna and explicitly selected complex work to Terra; requests are schema-validated, bounded, tool-free, and draft-only. HR/Finance role safeguards remain in place. The runtime does not execute workflows or external actions; usage metadata is returned but not persisted. See `docs/agent-runtime.md`.

The shared entitlement catalog prepares Essential, Growth, and Enterprise IDs for each product, with Kajabi as the planned provider. Database seed rows leave offer IDs, prices, and quotas unset; tier records do not grant access or enforce membership.

The frontend requires a Supabase email/password session before rendering product modules. FastAPI verifies asymmetric Supabase access JWTs and forwards the caller's token—not a service-role key—to PostgREST, where RLS is also enforced. Organization IDs supplied to data routes are checked against the caller's membership before any module query. Offline/synthetic demo endpoints and public catalogs remain accessible without login and must not be treated as production data routes.

The migration restricts HR and Finance Operations task/run rows to organization owners/admins and intentionally stores no free-form prompt, employee, transaction, or financial payload. Actions and tasks are drafts until explicitly approved by an organization owner/admin; approval records do not execute external changes. The OpenAI model runtime is implemented but requires a backend API key and provider account before use. The migration and policies have not been applied to or verified against a live Supabase project; see `docs/database-setup.md`.

Although the preserved workforce source includes a dormant live-provider code path for future proof work, the API does not call it. Production deployment still requires applying and reviewing the migration, configuring Supabase, choosing the project's asymmetric JWT signing key configuration, deploying with HTTPS, and operational security review.

The preserved `backend/app/executive/tests/browser_check.py` is an optional visual check that requires Playwright and a Chromium installation; it is not part of the default test script.

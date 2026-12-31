# Production readiness and launch requirements

## Assessment scope

This checklist is based on the committed application and repository configuration, not a live service review. It distinguishes implemented code from scaffolding that has not been provisioned or verified. The application is **not production-ready**: both Supabase migrations, external accounts, deployment, live authorization tests, backup/restore proof, client business approvals, and operational/legal decisions are still outstanding.

Statuses:

- **Implemented** — present in repository code or checked by a local test; this does not imply live production verification.
- **Scaffolded** — structure/code exists but still needs configuration, review, live verification, or completion.
- **Needs client input** — a product, policy, commercial, privacy, or business decision must be supplied.
- **Needs external setup** — depends on an external account, deployed environment, service, or client-owned configuration.

Owners below are responsible roles, not named people. Acceptance criteria are gates, not claims that the gate has passed.

## Launch blockers

1. **Production environment and origins:** choose hosting/domains, store secrets in its secret manager, enable HTTPS, configure `CORS_ALLOWED_ORIGINS` to exact production frontend origins, and verify headers/CORS from the deployed site. The API currently defaults to local development origins.
2. **Supabase production database:** client/database owner reviews and applies both migrations in staging, exercises JWT membership/RLS/RPC/HR-finance rules against Postgres, then approves production application and rollback/restore procedures.
3. **Product/business acceptance:** approve the actual Marketing, Executive, and Operation One scope, their allowed inputs, role outputs, evidence requirements, limits, and human approval responsibilities. Marketing/Executive no longer present synthetic results; their client-backed workflows must be designed and implemented before those modules can be used operationally.
4. **Commercial membership:** provide Kajabi product/offer mapping, exact plan terms, prices, entitlements, cancellation/expiry behavior, and test accounts/webhooks—or explicitly keep sales, checkout, and paid access disabled.
5. **AI spend and provider safety:** approve the provider/project, model availability, data-processing terms, spend authority, and caps. Add server-side per-tenant/per-period quotas and atomic cost reservation/reconciliation before any paid production usage. Current token limits are not a spend-control system.
6. **Data governance and operations:** approve retention/deletion/export/offboarding, backup policy and successful restore evidence, incident response, monitoring, and access review.
7. **Deployment and release proof:** deploy isolated staging and production environments, run the full suite plus live end-to-end/security smoke tests, verify rollback and recovery, and obtain product/security/privacy/client sign-off. There is no deployment pipeline or production environment in this repository.
8. **Privacy/legal approval:** determine applicable privacy, contractual, and regulated-data obligations; approve provider processing and customer notices. Do not send real HR/finance or other sensitive records through current draft workflows.

## Readiness register

### Platform, authentication, and tenant security

| Requirement | Status | Owner / action | Acceptance criteria |
|---|---|---|---|
| Supabase email/password sign-in, sign-up, recovery, and reset UI | **Implemented; Needs external setup** | Client Supabase owner: create project, configure email provider/templates, confirmation/recovery redirect allowlists and production URL. | Test sign-in, confirmed and unconfirmed registration, expired/used recovery links, reset, sign-out, revoked sessions, and error states on deployed HTTPS. |
| API bearer-token verification | **Implemented; Needs external setup** | Platform owner: configure the Supabase project with supported asymmetric JWT signing and production URL; security owner reviews claims/rotation. | Live tests prove issuer, audience, role, expiry, key rotation/outage behavior and rejection of forged/expired tokens. HS256 is intentionally rejected. |
| Tenant membership checks and RLS | **Scaffolded; Needs external setup** | Database owner: review/apply migrations and execute two-organization adversarial tests. | A member can access only their organization; forged tenant/record IDs, direct PostgREST access, cross-tenant RPC calls, and unauthorized HR/Finance access are denied. |
| Membership lifecycle, invites, removal, role changes, owner transfer | **Needs client input; Needs external setup** | Product/security owner defines governance; implement and test the approved invite/admin/offboarding path. | Only authorized admins can add/remove members or alter roles; removing access invalidates subsequent API/database access; owner-loss recovery is documented. |
| Frontend local-preview bypass | **Implemented; Needs external setup** | Release owner verifies the production build/runtime environment. Do not change the user's local preview preference as part of this audit. | `NODE_ENV=production` always requires auth even if the public preview flag is true; preview creates no token and protected API routes remain denied. |
| API CORS and browser security headers | **Implemented locally; Needs external setup** | Deploy owner sets exact `CORS_ALLOWED_ORIGINS` and verifies the Next.js headers at the real domain. | Only approved HTTPS origins are allowed; wildcard and remote HTTP origins are rejected; PATCH preflight succeeds for approved origins; frame/content/referrer/permissions headers are present. |
| Content Security Policy and transport security | **Needs implementation; Needs external setup** | Security/deploy owners approve CSP script/style/connect/image sources and nonce strategy for Next.js/Supabase; configure HSTS at the verified HTTPS edge. | Deployed browser tests show no CSP violations for approved flows, no unsafe broad origin wildcards, HTTPS redirects work, HSTS scope is approved, and rollback remains possible. |
| API abuse controls and edge protection | **Needs external setup; Needs implementation** | Platform/security owner selects gateway/WAF and per-user/IP/tenant limits; implement endpoint-specific throttles and request-size limits at trusted edge and app. | Load/abuse tests show bounded auth, organization, and model endpoints; throttling is tenant-safe, observable, and returns explicit retry guidance. No shared in-memory-only production limit. |
| Secrets and key management | **Scaffolded; Needs external setup** | Deploy owner provisions secret manager values and rotation process; keep local `.env` files ignored. | No secrets in browser bundles, logs, repo, or CI output; API/OpenAI credentials are server-only, least-privilege, rotatable, and access-audited. No service-role key is required by current design. |

### Data, schema, backup, and retention

| Requirement | Status | Owner / action | Acceptance criteria |
|---|---|---|---|
| Tenant/product foundation and workflow migrations | **Scaffolded; Needs external setup** | Database owner reviews `supabase/migrations/20261231030000_tenant_module_foundation.sql` and `20261231120000_operation_one_workflows.sql`; apply in disposable/staging first. | Clean apply and upgrade against target Supabase; schema constraints, triggers, grants, RLS policies and RPCs verified through real authenticated roles; documented rollback strategy. |
| Tenant-scoped persistence and constrained draft payloads | **Scaffolded** | Database/security owner validates production schema against actual fields and query volume. | Cross-tenant reads/writes fail; drafts are bounded and role-valid; raw Operation One prompt inputs are not stored; only approved metadata/output is retained. |
| Marketing/Executive business records | **Scaffolded; Needs client input** | Product owner specifies canonical records, evidence/provenance, state transitions and ownership before implementing a production workflow. | Approved end-to-end records can be created, reviewed, queried, exported and deleted without relying on synthetic demo fixtures. |
| Backup, point-in-time recovery, restore, and disaster recovery | **Needs external setup** | Supabase/service owner selects backup tier, recovery objectives and regional requirements; rehearse restore. | Written RPO/RTO, successful restore to isolated project, integrity/tenant checks, documented recovery owner and evidence. |
| Retention, deletion, export, and offboarding | **Needs client input; Needs implementation** | Privacy/product owner defines retention periods by record class, legal holds, user deletion, tenant closure, exports and backup expiration; implement approved jobs/flows. | Tests prove supported deletion/export, audit trail, cascade/retention behavior and backup expiry without deleting records outside approved scope. No retention period is assumed here. |
| Audit history and access monitoring | **Scaffolded; Needs implementation** | Security owner defines append-only events, administrator access review and alert criteria. | Attributable events cover membership and draft/approval changes; audit access is tenant-scoped, tamper resistance and retention are reviewed, alerts are exercised. |
| Data minimization and classification | **Scaffolded; Needs client input** | Privacy owner documents allowed data classes and source authorization; review model/provider data path. | Fields and sample data have approved classification; sensitive/regulated data is excluded or covered by an approved design and provider terms; deletion and access rules are tested. |

### Module-specific business inputs

| Module / requirement | Status | Owner / action | Acceptance criteria |
|---|---|---|---|
| Marketing brand, goals, audience, offer/claims, approved assets and bilingual content rules | **Needs client input** | Marketing owner supplies approved source-of-truth material and claims/asset-rights register. | Human reviewers accept representative EN/ES drafts; unsupported claims and unlicensed assets are blocked; every factual output references an authorized source or states the gap. |
| Marketing campaign, channel, CRM, lead consent, metrics and review workflow | **Scaffolded; Needs client input** | Marketing owner defines actual sources, consent semantics, fields, roles, cadence, and what remains draft-only. | Two fictional companies remain isolated; authorized source observations are traceable; no message/post/channel write occurs without a separately approved integration and explicit approval gate. |
| Marketing and Executive synthetic demo results | **Removed from product UI and API; regression fixtures retained** | Engineering keeps the fixture data isolated to tests; product owner funds/approves real workflows before operational use. | No demo button, product result, or public demo endpoint is available; regression fixtures remain test-only. |
| Executive seven-pillar KPIs, evidence sources, materiality, authority, cadence and action ownership | **Needs client input** | Executive/business owner approves per-pillar inputs, definitions, evidence freshness, escalation and human decision authority. | Each pillar reports only supported evidence, missing/stale data, source date and draft action; no unsupported score, financial calculation, decision, or side effect. |
| Executive live assessment/action persistence and reporting | **Scaffolded; Needs client input** | Product owner approves schema and transitions; engineering implements only after scope is accepted. | Authenticated records, history, reports and exports are tied to source evidence and tenant; approvers and immutable decision history are attributable. |
| Operation One role tasks and draft forms | **Implemented locally; Needs client input** | Operations owner reviews each of five role contracts, task fields, output usefulness, retention and review ownership. | Role-specific happy paths and invalid/sensitive-input cases pass owner acceptance; HR/Finance remain owner/admin restricted; all results stay advisory drafts. |
| Operation One HR and Finance data boundaries | **Implemented as restrictive guardrails; Needs client/privacy input** | HR/Finance/privacy owners decide whether any actual data is ever in scope; current forms should remain generic/fictional. | No employee/candidate personal, medical, individual decision, bank/payment, tax/legal/investment data is sent or stored; any broadened scope requires a reviewed design and tests. |

### Kajabi memberships and billing

| Requirement | Status | Owner / action | Acceptance criteria |
|---|---|---|---|
| Essential/Growth/Enterprise cards in each product | **Implemented as unconfigured metadata only** | Commercial owner supplies final scope and decides whether to hide cards until configured. | Cards do not imply purchase, price, feature availability, or checkout where metadata is unset. |
| Kajabi offer mapping, prices, plan terms, quotas and product bundles | **Needs client input; Needs external setup** | Commercial/Kajabi owner provides actual offers, approved terms and entitlement mapping for all products/tiers. | Every offer maps to the correct product/tier; plan limits are finite; bundles grant only specified products; no guessed price or quota. |
| Checkout, webhook verification, subscription lifecycle and entitlement enforcement | **Not implemented; Needs external setup** | Billing owner defines system of record, signatures, idempotency, cancellation/expiry/refund handling; engineering implements server-side grants. | Verified webhook replay/forgery tests, reconciliation, expiry/downgrade and revoked access tests pass; UI never self-grants purchased access. Until then paid access/checkout remains disabled. |

### AI provider, model, cost, and safety

| Requirement | Status | Owner / action | Acceptance criteria |
|---|---|---|---|
| Shared OpenAI Responses runtime and requested Luna/Terra routing | **Implemented with mocks; Needs external setup** | Client provider owner configures approved backend key/project and confirms model access, terms and data controls. | Staging calls use only configured models; routine/complex routing, errors, timeouts, schema rejection and tenant authorization are exercised with real approved synthetic data. |
| Request/output bounds and draft-only execution | **Implemented** | Security/product owner continues safety review before enabling paid use. | Input/output bounds, role schemas and no-tool/no-outbound behavior verified; outputs are marked drafts; human review is required. |
| Per-user/tenant request rate limits and provider quotas | **Not implemented; Needs client input** | Provider/platform owner sets quotas and abuse thresholds; engineering implements enforcement. | Concurrent and repeated requests cannot exceed approved request/token/cost caps; explicit denial and alerts are tested. |
| Atomic spend reservation, verified price table, reconciliation and unknown-outcome holds | **Not implemented; Needs client input** | Client finance/provider owner authorizes a budget and current rate evidence; engineering builds a durable ledger before paid launch. | Rejects before provider call when pricing/limits are unknown or cap insufficient; records attempts, failures, IDs and actual usage; uncertain outcomes reserve spend and cannot auto-reset/retry. |
| Provider privacy, model availability, data residency and retention | **Needs client input; Needs external setup** | Data/privacy owner and provider account owner approve applicable terms and project settings. | Written approval for each data class/model; configured retention/training/data controls evidenced; secrets and request data do not leak to logs or browser. |
| Semantic, bilingual, bias, prompt-injection, and domain evaluation | **Scaffolded; Needs client input** | Module owners create approved evaluation cases and human review rubric. | Representative role-by-role evaluation covers expected answers, unsafe input, missing/stale evidence and language quality; failures block launch. Schema-valid output alone is insufficient. |
| User-visible usage/cost and failure reporting | **Scaffolded** | Product/finance owner defines units, display and alert thresholds; implement after usage ledger exists. | UI distinguishes mocked, synthetic and actual provider results; missing usage is unknown, never zero; failed/partial runs remain visible. |

### Integrations

| Requirement | Status | Owner / action | Acceptance criteria |
|---|---|---|---|
| Kajabi, CRM, email, calendar, social, analytics, file/document connectors | **Not configured** | Client selects required systems, data owner, least-privilege scopes, read/write boundaries and initial launch scope. | Each connector has approved scopes, OAuth/secret lifecycle, tenant isolation, consent and revoke tests; no connector is represented as connected before verified. |
| External publishing, messaging, payments, HR/finance writes, scheduled jobs | **Not enabled by design** | Product/security owner approves any future side effect independently and specifies human approvals, idempotency and rollback. | No side effect can run from a draft or local preview; an explicit reviewed capability and separate integration test is required before enablement. |
| Data import, source freshness and provenance | **Scaffolded** | Module owners specify authoritative sources, sync schedule, time zones, freshness thresholds and conflict resolution. | Each imported observation has source/time/tenant; stale, conflicting or missing data is surfaced rather than fabricated. |

### UX, accessibility, and localization

| Requirement | Status | Owner / action | Acceptance criteria |
|---|---|---|---|
| Product chooser, module-scoped sidebar, full default overview and empty/configuration states | **Implemented locally** | Product owner confirms navigation and labels against final scope. | Default module overview shows all supported sections without choosing a filter; sidebar only navigates within its product; no unsupported functionality is implied. |
| Mobile, keyboard, screen reader, contrast, zoom and form-error accessibility | **Partially implemented; Needs verification** | Accessibility owner tests representative pages and fixes findings. | WCAG 2.2 AA target agreed; keyboard-only and screen-reader flows, focus visibility, labels/errors, contrast and mobile reflow pass documented checks. No accessibility audit is currently recorded. |
| English/Spanish interface and module output localization | **Partially implemented; Needs client input** | Client selects supported languages, terminology, legal copy, fallback and translation review owners. | All user-facing auth, navigation, validation, help and module copy is translated and reviewed; agent output language is verified per role. Marketing prompt capabilities alone do not localize the UI. |
| Branding, browser compatibility, responsive layouts and user help | **Scaffolded; Needs client input** | Brand/product owner supplies approved assets, supported browser matrix and help content. | Visual acceptance at target devices/browsers; documented configuration and support paths; no confidential sample data shown as real. |

### Testing, observability, operations, and deployment

| Requirement | Status | Owner / action | Acceptance criteria |
|---|---|---|---|
| Local automated suites | **Implemented locally** | Engineering keeps `scripts/test.ps1`, frontend tests, lint and Webpack build green. | All module/backend suites, frontend tests, lint and production build pass on the release revision; failures are reviewed, not waived. |
| Live Supabase, email, Kajabi, OpenAI and end-to-end tests | **Not run; Needs external setup** | QA/platform owners provision isolated staging accounts and synthetic fixtures. | Signup/recovery, membership, RLS/RPC, all approved workflows, denied cases and subscription lifecycle pass end-to-end; no live-customer data. |
| CI, dependency/security scanning and release artifact provenance | **Not configured** | DevOps/security owner selects CI, code review gates, lockfile/dependency policy, secret scan, SAST/DAST and SBOM needs. | Protected build/test gates, dependency and secret scans, immutable artifact, versioned migration review and signed release/rollback procedure are evidenced. |
| Hosting, HTTPS, domains, environment separation and rollback | **Not configured** | Client/platform owner selects supported frontend/API/database regions, staging/production boundaries, domain/TLS and rollback process. | Production uses HTTPS, isolated secrets/data, exact CORS allowlist, secure headers, healthy probes and a rehearsed rollback; no production deployment is present in repo. |
| Health/readiness, metrics, tracing, alerting and incident response | **Partially implemented** | Operations owner defines SLOs, alert thresholds, log retention, on-call and escalation; engineering adds protected readiness/metrics as approved. | Liveness does not expose secrets; readiness checks required dependencies; request IDs correlate failures without recording tokens/prompts; alerts and incident runbook are exercised. Current health route is a basic status-only liveness check, not dependency readiness. |
| Database/provider monitoring and spend alerts | **Not configured** | Platform/finance owners set service and model budget alerts plus access-review schedule. | Alerts cover outage, auth failures, storage, latency, request volume, provider usage and spend; alert delivery and response are tested. Provider alerts do not replace application-side spend controls. |
| Load, concurrency, performance and disaster drills | **Not run** | QA/operations owners define expected users, volume, latency and recovery goals. | Load and concurrent tenant tests meet agreed targets; failure/recovery and restore drills produce reviewed evidence. |
| Support, release/change management and operational runbooks | **Not configured** | Product/operations owner names support responsibility and escalation process. | Operators can deploy, pause paid runtime, rotate/revoke keys, restore, respond to incidents and communicate service status from maintained runbooks. |

### Legal, privacy, and client approvals

| Requirement | Status | Owner / action | Acceptance criteria |
|---|---|---|---|
| Privacy notice, terms, customer contract, DPA and subprocessors | **Needs client input; Needs legal review** | Client legal/privacy owner determines applicable documents, jurisdictions, subprocessors and processor/controller roles. | Approved notices/contracts and provider list are available before collecting real customer data. No legal sufficiency is claimed by this checklist. |
| Data classification, consent, lawful basis, cross-border transfer and data-subject requests | **Needs client input** | Privacy owner documents approved purposes, consent/source authority, regions, rights workflow and escalation. | Every data source is authorized and documented; requests can be fulfilled under the approved retention and backup policy. |
| HR, financial, regulated and high-impact decisions | **Restricted by current workflow; Needs client/privacy approval for any expansion** | HR/finance/privacy owners keep current generic/fictional restrictions or commission a reviewed safe design. | No personal HR/medical/bank/payment records or individual employment/financial decisions enter current flows; any change passes legal, security, provider and role-specific tests. |
| Claims, asset rights, financial advice and compliance/certification language | **Needs client input** | Business/legal owner approves claims, trademarks/assets, disclaimers, review roles and forbidden advice. | Outputs cannot publish or assert unsupported legal/compliance/certification or financial claims; human reviewers can trace evidence and approve only within authority. |
| Final launch approval and accountability | **Needs client input** | Named client product, security, privacy, database, operations and commercial owners sign the release checklist. | Written approvals reference tested release SHA, applied schema version, known exclusions, rollback and support ownership. |

## Later enhancements (not a substitute for launch gates)

- Implement separately approved CRM/social/email/calendar/document connectors and any outbound actions with granular scopes, explicit human confirmation, idempotency, audit, revoke, and rollback.
- Enable subscription checkout, renewals, refunds, and multi-product bundles only after Kajabi mapping and entitlement gates pass acceptance.
- Add approved scheduling, advanced usage analytics, broad customer onboarding automation, and expanded language/sector packs after production telemetry and owner review.
- Add automated semantic/bilingual evaluation and ongoing privacy/accessibility testing as the business and supported workflows expand.

## Current repository evidence and limits

- Implemented in code: Supabase email/password UI; API JWT validation; organization membership enforcement; user-scoped PostgREST requests; migration files with RLS and draft RPCs; Operation One advisory workflows; mock-provider/security tests; local preview restricted to non-production; local CORS allowlisting and Next.js security headers. Marketing/Executive synthetic product demos are disabled; their offline fixtures remain only in existing tests and source acceptance tools.
- Still scaffolded/unverified: Supabase migration/RLS/RPC execution, configured asymmetric signing project, OpenAI account and actual calls, Kajabi offer terms, real tenant module records, external integrations, hosted environment, backups, restore, legal/privacy approvals, production monitoring, and end-to-end acceptance.
- Validation completed for this audit: all three suites in `scripts/test.ps1` passed (35 Workforce, 102 Executive, and 48 API/security tests); frontend tests passed (13), ESLint passed, and `npm run build -- --webpack` passed. A local production-server smoke check returned HTTP 200, verified the configured security headers, and confirmed the local-preview banner is absent while the Supabase-not-configured authentication guidance remains visible. Diff/secret-pattern checks passed. These checks do not establish production deployment, external provider behavior, live Postgres isolation, backup/restore, or legal compliance.

Do not announce or sell the application as production-ready until every launch blocker above is assigned, tested, and signed off for the explicitly approved launch scope.

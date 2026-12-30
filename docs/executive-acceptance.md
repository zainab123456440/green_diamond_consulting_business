# Seven Pillar AI Executive System | implementation and acceptance
## Goal
One private executive command center, seven distinct advisory roles, one evidence-linked plan for the company's human decision-makers. Reusable through company onboarding, separate authorized records and configuration (industry, location, objectives, source integrations and permissions); no need to rebuild seven agents from scratch for each client. Only a synthetic owner-only proof is requested for the first integration quote. No production clients or live external system writes in scope.

## Roles and workflow
Preserve IDs `leadership`, `finance`, `operations`, `marketing`, `hr`, `customer`, `compliance` from existing offline pilot. Read `role_jobs.json` for individual role instructions, duties, KPIs, cadence, authority, inputs and escalation. One request creates seven bounded role runs; deterministic engine calculates numeric facts from scoped inputs, then model explains approved facts and returns structured findings. Never infer unknowns or substitute model arithmetic. Each advisor produces evidence-linked observations, data gaps, priority, suggested human owner, due date and verification. Aggregate coordinator surfaces conflicts and dependency holds, not an eighth paid agent requirement. When real data is unavailable, display missing data—not zero, a fabricated result or a successful model completion.

## First milestone — quote only
1. Supply owner-controlled source and deployment/setup instructions. Private authenticated access; server-derived workspace, data scope and roles. No plaintext provider key in front-end or examples.
2. Use an approved model provider and server-held secret. Run seven individually scoped actual model calls on synthetic data only. Require validated response schema and per-role model/response ID, timestamp, status, usage and independent provider evidence. Store failures honestly; never fallback to fake success.
3. Deterministic metrics remain authoritative. Model may explain approved values, propose action or flag gaps; reject invented values, sources and scope violations. Require explicit evidence IDs for claims. Use updated job configuration without touching the existing nine-agent pilot.
4. Define owner-approved cost and usage caps; calculate conservative entire request cost, reserve before call atomically, block when stale rates or insufficient balance; record consumption and reconcile unknown billed outcomes. No auto-retry or spend without owner authorization.
5. Show seven card statuses, advisor identity, as-of date, source IDs, KPIs, missing data, findings, draft recommendation and assigned human owner/due date. One executive decision queue and export. Use sample only until real inputs are authorized. No external action capability; audit results, sequence and failure reason.
6. Provide a fixed-price written quote, timeline, milestone-based deliverables, hosting/model recurring costs and scope exclusions. A separate owner approval is required to start paid work or connect any account.

## Output contract (schema implementation)
Role output required: tenant_id derived server-side, run_id, role_id, as_of, data_mode, status (completed/needs_data/blocked/failed/not_run), source_ids (nonempty for evidence-backed findings), data_gaps, approved_metrics (deterministic engine output), explanation, confidence, priority, draft_action {owner_role, proposed_due, baseline, target, verification, status=pending_human_review}, model_metadata {provider, model, response_id, started_at, finished_at, input_tokens, output_tokens, estimated_cost, usage_status}; failure_reason if not completed. A fixture output must remain `deterministic_offline_NOT_AI`; actual model status only on observed provider response. Unknown values are null or explicit unavailable. Do not claim live connection, actual operating results, or spend from offline data. Account for all seven runs, including failures and skips, and never treat a draft as an authorized action.

## Evidence-based acceptance
| ID | Required test | Acceptance evidence |
|---|---|---|
| P01 | Secure owner-only access and secret handling | Authorized session, denied unauthenticated access, browser bundle/source/log inspection, no exposed keys, owner-controlled source and setup |
| P02 | Seven live synthetic model responses | Seven distinct role IDs, response IDs, UTC times, model ID, actual usage and provider evidence; no fixture relabel |
| P03 | Deterministic financial calculations | Fictional $100,000 revenue less $60,000 direct cost and $25,000 overhead gives gross profit $40,000/40%, operating profit $15,000/15%; model cannot overwrite these |
| P04 | Missing, stale, invalid and conflicting data | No cash value means cash runway unknown; no capacity evidence means expansion on hold; sales expansion conflicts with staffing/finance risk and is escalated |
| P05 | Scope and security | Foreign tenant IDs and unapproved source IDs denied; prompt-injection attempts fail; client-sensitive data rejected; no outbound actions, payment, account writes or application filings |
| P06 | Monetary safety | Concurrent reservation, insufficient budget, unavailable pricing/usage and uncertain charged error cases fail closed; no duplicate or unapproved charged attempts; actual usage reconciliation |
| P07 | Dashboard and export | Seven cards including failed/blocked/not-run; evidence source and date, exact metrics, gaps, decision queue, history/export; keyboard, mobile and desktop verification |
| P08 | Reproducibility/ownership | Fresh setup with documented environment, original regression suite passing, manual trigger, logs, clean source export; no developer-owned access requirement |
| P09 | Language and content review | English/Spanish prompt and output validation; human owner reviews facts, tone and semantic accuracy; no unsupported marketing or regulated claims |
| P10 | Owner acceptance | Owner validates synthetic live output and authorized cost evidence; no real-data or public release until separate approval |

All live proof cases currently NOT RUN. No security certification implied.

## Separate later milestones — not part of the narrow proof unless separately quoted and approved
- Durable authenticated records with server-side tenant isolation, role-based access, audit event provenance and signed or independently anchored audit history, idempotency, retention, offboarding, recovery, export/deletion, performance and cost monitoring.
- Internal company onboarding using approved non-sensitive aggregates, source register, data minimization and actual business report validation. Source integrations read-only first, only with owner approval. A daily schedule is held until owner confirms triggers, times, costs, retry limits and alerting.
- Reusable client organization templates: nonmedical home care, contractors, hospitality and other small businesses. No PHI, patient-level decisions, protected-attribute employment judgments, medical advice, legal conclusions or automatic eligibility decisions.
- Client isolation tests using two fictional companies with colliding local record IDs, different canaries, cross-tenant access attempts, exports/jobs/logs/cache, revoke sessions, delete/retain; deny leakage. Human approval before any permitted outbound/action workflows. Separate legal/business review of contracts, data processing and applicable compliance obligations. 
- Optional linkage to nine marketing execution agents: pass only approved tasks and necessary minimal evidence in a private shared environment. No unauthorized integration or production changes. Use separate contract and written approval.
- Commercial pricing and public launch are not decided by this technical packet.

# Consolidation inventory

Both source folders were accessible during inspection. The original source folders remain in place and unchanged; only the selected items below were copied into this repository.

## Retained

| Source | Retained resources | Destination / purpose |
|---|---|---|
| `Green_Diamond_Seven_Pillar_and_Membership_Developer_Review_2026-12-27 (1)\latest_offline_pilot_v4\pilot` | Python runner, Executive, sector, governance, HTTP fixture service, two fixture-maintenance scripts, seven `agents\*.json`, `role_jobs.json`, six examples, and five tests | `backend\app\executive\`; preserves deterministic seven-pillar behavior, role instructions, fixture contracts and regression coverage |
| Same `latest_offline_pilot_v4\pilot` | `evidence\governance\manifest.json`, four current and four previous snapshots; four English sector report fixtures and `home_care_input.json` | `backend\app\executive\evidence\`; required by read-only services and existing tests |
| Source A root and `original_handoff_v1` | `Membership_Access_Tiers_NO_PRICES.md` and `DEVELOPER_REQUIREMENTS.md` | `docs\product-entitlements.md` and `docs\executive-acceptance.md`; preserve unpriced entitlement scope and technical acceptance gates |
| `Green_Diamond_AI_Workforce_Developer_Proof_Handoff_v1 (2)` | `runner.py`, `verify_offline.py`, `owner_brief.py`, `dashboard_export.py`, all nine agent definitions, both knowledge files, both examples, and all three tests | `backend\app\workforce\`; preserves the separate nine-role workflow, prompts, claim controls and outputs |
| Same Source B | `ROLE_ACCEPTANCE.md`, `docs\COST_CONTROL_REQUIREMENTS.md`, `docs\PROOF_ACCEPTANCE.md` | `docs\workforce-role-acceptance.md`, `docs\cost-control-requirements.md`, `docs\proof-acceptance.md` |
| User-directed addition | Five Operation One role titles, high-level role focus and boundaries | `backend\app\operation_one\agents.json`; definitions-only API and frontend overview |
| New application files | Next.js product routes/shared components, FastAPI per-product routers/shared contracts, unconfigured tier metadata, and test/setup scripts | `frontend\app\`, `frontend\components\`, `frontend\lib\`, `backend\app\modules\`, `backend\app\shared\`, `scripts\` |
| User-directed foundation | Five separate advisory-only Operation One prompts/contracts plus tenant-safe database migration and authenticated data adapters | `backend\app\operation_one\agents\`, `supabase\migrations\`, `backend\app\shared\`, and product routers |

The supplied archives did not define Operation One. The application includes a definitions-only catalog for the five user-requested role titles and new role-specific prompts/contracts; these are not an archived implementation or enabled workflow. It does not relabel the Executive `operations` advisor as Operation One. Shared Essential/Growth/Enterprise metadata is unconfigured schema preparation only; Kajabi offers, prices, quotas, feature scopes, and access enforcement remain out of scope. The database migration is scaffolding and has not been applied to a live Supabase project.

## Excluded

- Source A `original_handoff_v1` implementation, agent/example/test copies, duplicate READMEs and duplicate role descriptions: the later v4 implementation is retained; unique technical acceptance requirements are preserved separately above.
- Source A `make_specs.py`: its hard-coded generator writes reduced agent profiles over the detailed retained profiles, so it is intentionally not carried forward.
- Source A `START_HERE.md`, `PHASE_2_README.md`, V3/V4 integration handoffs, pilot README copies, package checksum files, CSV acceptance register, and unrelated quotation/review narrative: redundant, historical, or not application resources.
- Source A prebuilt `evidence\demo\` HTML/JSON, browser/test result text, generated governance review variants, Spanish sector report exports, sector inputs not required by retained tests, and other captured outputs: generated evidence not required to run the retained application/tests.
- Source B README, checksum file, pre-generated `evidence\` reports, and other saved run/export outputs: explanatory or generated artifacts; reusable source generators and tests are retained.
- No complete archive was copied. Neither source supplied a Next.js frontend, FastAPI app, package manifest, database migration, or Operation One product definition; those boundaries are not implied by the retained files.

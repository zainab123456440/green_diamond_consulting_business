# Application architecture

## Structure

- `frontend/` is the Next.js app. Its product catalog shows Marketing and Executive pilots plus an explicit Operation One placeholder. It reuses the supplied review UI's responsive card-and-evidence presentation pattern without bundling generated report HTML.
- `backend/` is the FastAPI app. `GET /api/products` returns the product catalog; `POST /api/products/{id}/demo` runs only the bundled synthetic Marketing or Executive fixture. `GET /api/health` is a local service check.
- `backend/app/workforce/` contains the separate nine-role Marketing workforce, its role definitions, prompts, knowledge/claim data, examples, export helpers, and tests.
- `backend/app/executive/` contains the seven-pillar Executive review engine, role jobs, agent definitions, deterministic schemas, examples, required source snapshots, and tests.
- `scripts/` contains Windows setup and verification helpers; `docs/` contains retained product and technical acceptance requirements plus the source inventory.

## Execution boundaries

The HTTP demo endpoints load fixed synthetic examples and never accept client business records. Marketing is run in fixture mode; Executive is run through its deterministic offline assessment. Both return review-only data and `action_allowed: false`. Operation One returns a conflict response stating that its product definition/source is missing; no Operations & Systems capability is assigned to it.

Although the preserved workforce source includes a dormant live-provider code path for future proof work, the API does not call it. No authentication, production tenancy, durable application database, live AI, paid integrations, or external actions are delivered by this consolidation. The existing fixtures and docs explicitly leave those requirements unverified or gated.

The preserved `backend/app/executive/tests/browser_check.py` is an optional visual check that requires Playwright and a Chromium installation; it is not part of the default test script.

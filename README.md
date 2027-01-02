# 💎 Green Diamond

**One unified platform with three products.** Marketing, Executive and Operation One share one sign-in, one organization and one database. AI agents prepare drafts, plans and assessments. People review and decide.

> **Current status: in development, not production ready.** Read [Status at a glance](#status-at-a-glance) before you demo or sell anything.

## Contents

1. [What this project is](#what-this-project-is)
2. [Status at a glance](#status-at-a-glance)
3. [Architecture and data](#architecture-and-data)
4. [Operation One](#operation-one)
5. [Marketing](#marketing)
6. [Social media connections](#social-media-connections)
7. [Executive](#executive)
8. [Kajabi membership plans](#kajabi-membership-plans)
9. [Platform and security](#platform-and-security)
10. [Road to production](#road-to-production)
11. [What the client must provide](#what-the-client-must-provide)
12. [Technical guide](#technical-guide)

## What this project is

A single web application containing three products and **21 AI agents**:

| Product | Purpose | Agents |
|---|---|---|
| **Operation One** | Day-to-day office and operations work | 5 |
| **Marketing** | Research, content, social media and leads | 9 |
| **Executive** | Business health across seven pillars | 7 |

**How it works**

```
Sign in → Choose organization → Give an agent information → Get a draft → Review or edit → Approve
```

**Rules every agent follows**
- Output is a draft until a person approves it.
- Nothing is published, sent, paid or changed in outside systems.
- Missing information is stated, not invented.
- Each company's data stays separate.

**Roles**

| Role | Can do |
|---|---|
| Owner / Admin | Everything, including approvals and HR and Finance agents |
| Member | Create and edit drafts with the general agents |

## Status at a glance

✅ Built in code  🟡 Partly built  ⬜ Not built

| Area | Status | Summary |
|---|---|---|
| Sign-up, sign-in, password reset | ✅ | Needs a Supabase project |
| Organizations | 🟡 | Create works; inviting members does not |
| Operation One | ✅ | Tested with a stand-in database and AI |
| Marketing | 🟡 | Screens and backend exist but are not connected |
| Executive | 🟡 | Screens and backend exist but are not connected |
| Kajabi memberships | 🟡 | Plan cards only |
| Social media connections | ⬜ | Buttons only |
| AI cost control | 🟡 | Request size limits only |
| Hosting and launch | ⬜ | Not set up |

No part has been verified with live Supabase, OpenAI or Kajabi accounts.

## Architecture and data

### Shared by all three products

| Shared part | What it does |
|---|---|
| Sign-in | One account for Marketing, Executive and Operation One |
| Organization | One company workspace with owner, admin and member roles |
| AI runtime | One backend service runs all 21 agents |
| Database | One Supabase database with per-organization access rules |
| Design | One theme and navigation style |

Each product keeps its own pages, agents and records.

### System diagram

Solid lines exist in code. Dotted lines are planned.

```mermaid
flowchart TB
    U[User browser] --> F[Next.js web app]
    F -->|sign in| A[Supabase Auth]
    F -->|request with user token| B[FastAPI backend]
    B -->|verify token| A
    B -->|user token, access rules apply| D[(Supabase Postgres)]
    B -->|allowed input| O[OpenAI Responses API]
    K[Kajabi] -.->|purchase updates| B
    B -.->|approved posts| S[YouTube, TikTok, Facebook, Instagram]
    S -.->|results| B
```

### How one AI draft is made (Operation One)

```mermaid
sequenceDiagram
    participant U as User
    participant W as Web app
    participant B as Backend
    participant D as Database
    participant AI as OpenAI
    U->>W: Fill in the agent form
    W->>B: Send input and token
    B->>D: Check organization membership
    B->>B: Check role, input and sensitive data
    B->>AI: Send allowed input
    AI-->>B: Structured reply
    B->>B: Check reply format
    B->>D: Save draft and usage
    B-->>W: Show draft
    U->>W: Review, edit or approve
```

### Database tables (in the migrations)

```mermaid
erDiagram
    organizations ||--o{ organization_memberships : has
    organizations ||--o{ marketing_workspaces : owns
    organizations ||--o{ executive_assessments : owns
    executive_assessments ||--o{ executive_actions : contains
    organizations ||--o{ operation_one_tasks : owns
    operation_one_tasks ||--o{ operation_one_agent_runs : records
    product_tiers {
        string product_id
        string tier_id
    }
```

| Table | Holds |
|---|---|
| `organizations` | Companies |
| `organization_memberships` | Who belongs to a company and their role |
| `product_tiers` | Essential, Growth, Enterprise per product |
| `marketing_workspaces` | Marketing workspaces |
| `executive_assessments`, `executive_actions` | Assessments and their actions |
| `operation_one_tasks`, `operation_one_agent_runs` | Drafts and AI usage details |

**Still needed:** tables for Marketing drafts and campaigns, Executive reports and evidence, social accounts and posts, subscriptions, usage limits and audit history.

### What is stored and what is sent

| Data | Handling |
|---|---|
| Passwords | Managed by Supabase Auth, not by this app |
| Agent form input | Sent to OpenAI for the draft; Operation One does not save it |
| Drafts | Saved for the organization (Operation One) |
| AI usage | Model and token counts saved for Operation One runs |
| Marketing and Executive agent replies | Returned by the backend, not saved yet |
| Secrets | Kept in backend environment files, never in the browser |

### Main API routes

| Route | Purpose |
|---|---|
| `/api/organizations` | List and create organizations |
| `/api/products/{product}/agents/{agent}/run` | Run any agent |
| `/api/products/operation-one/...` | Tasks, drafts, edits, approvals |
| `/api/products/marketing/workspaces` | Marketing workspaces |
| `/api/products/executive/assessments` | Assessments and actions |
| `/api/entitlements/catalog` | Plan list |
| `/api/health` | Backend health check |

## Operation One

| Agent | What it drafts | Access |
|---|---|---|
| **Executive Assistant** | Meeting preparation, agendas, follow-ups and action items | All members |
| **Operations Manager** | Process improvement plans, workflow checklists, bottleneck and risk reviews | All members |
| **HR** | Generic role checklists, onboarding plans, training plans | Owner / admin |
| **Finance Operations** | Budget reviews, cashflow and expense reconciliation checklists (fictional totals) | Owner / admin |
| **Quality/Documentation** | SOP outlines, document audits, change logs | All members |

**Built**
- ✅ A form for each agent and task type
- ✅ Generate, edit, regenerate and approve
- ✅ Task list, filters and approval queue
- ✅ Privacy confirmation and sensitive input checks
- ✅ Standard or in-depth model choice

**Not built**
- ⬜ Delete and export
- ⬜ Calendar, email, task system or document connections

## Marketing

| Agent | Job |
|---|---|
| **Market Research** | Studies supplied market, competitor and customer evidence |
| **Content Strategist** | Builds English and Spanish content plans and calendars |
| **Copywriter** | Writes captions, scripts, landing page and email drafts |
| **Video Producer** | Prepares storyboards, shot lists and caption plans (no video rendering) |
| **Social Media Manager** | Prepares a publishing queue and approval checklist |
| **Engagement Specialist** | Sorts supplied comments and inquiries, drafts replies |
| **Sales Specialist** | Qualifies opted-in leads and drafts follow-ups |
| **Performance Analyst** | Explains social and lead results from supplied numbers |
| **Executive Coordinator** | Creates the CEO morning briefing and approval list |

**Built**
- ✅ Dashboard, scheduler and calendar screens with **sample data**
- ✅ Agent selection screens (results are placeholders)
- ✅ Backend for agent drafts and workspaces

**Not built**
- ⬜ Screens connected to the backend
- ⬜ Saved drafts, review and approval
- ⬜ Campaigns, leads, CRM and consent records
- ⬜ Real reports and analytics
- ⬜ YouTube, TikTok, Facebook and Instagram connections
- ⬜ Publishing after human approval

## Social media connections

**Status: not built.** The screens have buttons and sample figures only. No account is connected and nothing is posted.

| Platform | Planned use |
|---|---|
| YouTube | Upload and schedule videos, read views and engagement |
| TikTok | Publish videos, read results |
| Facebook | Publish to business Pages, read results |
| Instagram | Publish to professional accounts, read results |

**Planned flow**

```mermaid
flowchart LR
    C[Connect account with OAuth] --> T[Store tokens encrypted on server]
    T --> P[Agent prepares post]
    P --> H{Person approves?}
    H -->|No| E[Edit or reject]
    H -->|Yes| Q[Schedule and publish]
    Q --> R[Collect results]
    R --> Dash[Marketing dashboard]
```

**To build**
- [ ] Developer app for each platform, and platform review where required
- [ ] Connect and disconnect accounts
- [ ] Encrypted token storage and renewal
- [ ] Media upload, scheduling and time zones
- [ ] Approval before every post
- [ ] Failure messages, safe retries and no duplicate posts
- [ ] Import of real views, followers and engagement

Each platform sets its own rules and limits. Check them before promising a feature.

## Executive

| Pillar | Advisor (backend role) | Looks at |
|---|---|---|
| Leadership & Strategy | Victoria (CEO Advisor) | Goals, milestones, growth readiness |
| Financial Management | Gabriel (Know Your Numbers) | Margin, runway, cash flow, ROI |
| Operations & Systems | Daniel (Operations Advisor) | Backlog, cycle time, delegation |
| Marketing & Sales | Lucía (Revenue Advisor) | Lead to sale, acquisition cost, pipeline |
| HR & Team | Adriana (People Advisor) | Role coverage, hours, training |
| Customer Experience | Emilia (Client Advisor) | Response time, complaints, retention |
| Compliance & Risk | Sebastián (Risk Advisor) | Review deadlines, missing evidence |

**Built**
- ✅ Seven-pillar explorer and assessment form
- ✅ Sample report using fictional data
- ✅ Backend for agent drafts, assessments, actions and approval

**Not built**
- ⬜ Screens connected to the backend
- ⬜ Saved reports with linked evidence and sources
- ⬜ Review queue, action owners, dates and targets
- ⬜ Progress comparison between assessments

Advisors do not make employment, spending or legal compliance decisions.

## Kajabi membership plans

Marketing and Executive each have three proposed plans. These are **not final commercial terms**.

| Plan | Marketing | Executive |
|---|---|---|
| **Essential** | Research, strategy, bilingual drafts, basic review and reporting | Seven-pillar assessment, evidence-linked findings, draft action plan |
| **Growth** | Essential, plus lead/CRM, follow-up and customer service drafts, wider reporting | Essential, plus KPI and action tracking, reassessments, comparisons |
| **Enterprise** | Custom departments and knowledge, supported integrations, training | Custom divisions or sectors, management reports, onboarding |

Operation One plan features are not defined yet.

**Built**
- ✅ Plan cards, clearly marked as unavailable for purchase

**Not built**
- ⬜ Kajabi offer for each product and plan
- ⬜ Purchase updates from Kajabi, verified and processed once
- ⬜ Access by product, plan, organization, role and expiry date
- ⬜ Run, token, cost and seat limits
- ⬜ Remaining allowance and "limit reached" messages
- ⬜ Upgrade, downgrade, cancellation, refund and expiry

**Rules to keep:** no unlimited usage, no automatic charges or upgrades, and an unconfigured paid feature stays blocked. No plan removes human approval or data protection.

## Platform and security

**Built**
- ✅ Email authentication with Supabase
- ✅ Backend checks of sign-in tokens and organization membership
- ✅ Database row level security rules (not yet run on a live database)
- ✅ Allowed-origin list and browser security headers
- ✅ Responsive design with one green theme

**Not built**
- ⬜ Invite, remove and change roles of members
- ⬜ Rate limits
- ⬜ Audit history
- ⬜ Data export, deletion and retention
- ⬜ Full Spanish interface

## Road to production

**Phase 1: Finish the modules**
- [ ] Connect Marketing to the backend, with saved drafts and approvals
- [ ] Connect Executive, with saved reports and action tracking
- [ ] Add export and delete

**Phase 2: Teams, cost and memberships**
- [ ] Team member management
- [ ] Usage records, monthly AI spending limit and rate limits
- [ ] Kajabi purchases and plan access

**Phase 3: Integrations**
- [ ] Social media connections and approved publishing
- [ ] Other connectors the client selects

**Phase 4: Launch**
- [ ] Apply database migrations in a test project first
- [ ] Test that one company cannot see another's data
- [ ] Test all agents with real AI and review quality in English and Spanish
- [ ] Hosting, domain and HTTPS
- [ ] Error monitoring, alerts and tested backups
- [ ] Load, security and accessibility tests
- [ ] Privacy policy, terms and client sign-off

**Production ready means** every item above that is in the agreed scope is done and tested.

## What the client must provide

| Type | Needed |
|---|---|
| Accounts | Supabase, OpenAI, Kajabi, hosting, domain, email service, social media |
| Business | Prices, plan limits, monthly AI budget, languages |
| Brand | Logo, colours, approved company information and claims |
| Legal | Privacy policy, terms, what data may go to the AI |

## Technical guide

| Part | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Backend | Python, FastAPI |
| Database and sign-in | Supabase (Postgres) |
| AI | OpenAI Responses API |

```
frontend/             Web app
backend/app/          API and agent definitions
supabase/migrations/  Database tables and access rules
scripts/              Start and test scripts
docs/                 Detailed notes
```

### Setup

You need Python 3.10+, Node.js 20.9+ and a Supabase project.

**Backend**, from the project's main folder:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
if (-not (Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
.\scripts\start-backend.ps1
```

**Frontend**, in a second terminal:

```powershell
if (-not (Test-Path frontend\.env.local)) { Copy-Item frontend\.env.example frontend\.env.local }
cd frontend
npm install
npm run dev
```

**Environment values** (restart both servers after editing)

| File | Variable |
|---|---|
| `frontend/.env.local` | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `backend/.env` | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL_ROUTINE`, `OPENAI_MODEL_COMPLEX` |

Never commit `.env` files or use the Supabase service role key. Confirm your OpenAI account has the configured models.

**Database:** run the files in `supabase/migrations/` in filename order.

**Supabase settings:** enable Email sign-in, use asymmetric JWT signing keys, and add `http://localhost:3000/` and `http://localhost:3000/reset-password` as redirect URLs.

Open <http://localhost:3000/sign-up>.

### Testing

```powershell
.\scripts\test.ps1
cd frontend
npm test
npm run lint
npm run build
```

### More detail

See `docs/`: `architecture.md`, `supabase-auth.md`, `database-setup.md`, `product-entitlements.md`, `production-readiness.md`.
# OpenAI agent runtime

The authenticated route `POST /api/products/{product_id}/agents/{agent_id}/run?organization_id=<uuid>` invokes one of the preserved 9 Marketing, 7 Executive, or 5 Operation One role definitions. It requires a verified Supabase user JWT and organization membership. HR and Finance Operations runs in Operation One additionally require an organization owner/admin. Agent IDs and their prompts/configuration are loaded from the existing module files; request data is constrained by each role's input allowlist or contract.

Operation One's user-facing role workflows use separate persisted-draft routes:

- `POST /api/products/operation-one/agents/{agent_id}/drafts?organization_id=<uuid>` validates the role-specific form, calls the shared runtime, and atomically saves a draft task plus run metadata.
- `POST /api/products/operation-one/tasks/{task_id}/regenerate?organization_id=<uuid>` generates a replacement draft from newly supplied inputs. Original inputs are deliberately not stored, so users must provide them again.
- `PATCH /api/products/operation-one/tasks/{task_id}/draft?organization_id=<uuid>` saves a manually revised output after the same role output contract is checked.
- `GET /api/products/operation-one/tasks?organization_id=<uuid>` lists only tasks permitted by tenant RLS. Owner/admin users can record internal approval through the existing approve route.

The five forms provide the role-specific task types and fields. Executive Assistant drafts meeting briefs, agendas, and follow-ups from non-sensitive notes. Operations Manager drafts process plans, workflow checklists, and risk reviews. HR drafts generic role/onboarding/training materials without individual employment decisions. Finance Operations drafts checklists from explicitly fictional aggregate figures only. Quality & Documentation drafts SOP outlines, document audits, and change logs from summaries/checklists. HR and Finance are owner/admin-only. All outputs are advisory drafts; approval only changes an internal database status and does not cause an external side effect.

| Operation One role | Supported draft types | Required role input | Data boundary |
|---|---|---|---|
| Executive Assistant | Meeting preparation, agenda, follow-up | `task_title`, `task_type`, `context_notes`, `privacy_confirmed: true` | Non-sensitive coordination notes; use generic role labels, not names or contact details. |
| Operations Manager | Process plan, workflow checklist, risk review | `task_title`, `task_type`, `process_summary`, `known_steps`, `privacy_confirmed: true` | Non-sensitive process summary and handoffs; no named owners or private records. |
| HR | Role checklist, onboarding plan, training plan | `task_title`, `task_type`, `role_title`, `policy_summary`, `privacy_confirmed: true` | Generic role/policy material only; no employee or candidate data, individual employment decisions, or employment advice. Owner/admin only. |
| Finance Operations | Budget review, cashflow review, expense reconciliation | `task_title`, `task_type`, `fictional_aggregate_summary`, `fictional_data_confirmed: true` | Fictional aggregate amounts only; no accounts, payment activity, or tax/legal/investment advice. Owner/admin only. |
| Quality & Documentation | SOP draft, document audit, change log | `task_title`, `task_type`, `inventory_summary`, `checklist`, `privacy_confirmed: true` | Non-sensitive summaries and checklist items, not full personal or restricted documents; no certification/compliance claims or publishing. |

## Model routing and limits

Every request uses the OpenAI Responses API, with no tools enabled and `store: false`. `complexity` accepts only `routine` or `complex`; it defaults to `routine`. Routine uses `OPENAI_MODEL_ROUTINE` (`gpt-6-luna` by default); explicitly selected complex work uses `OPENAI_MODEL_COMPLEX` (`gpt-6.1-terra` by default). These values can be changed in the backend environment. There is no automatic classification, model self-escalation, or silent model fallback. Model IDs are listed in the [OpenAI model docs](https://developers.openai.com/api/docs/models/gpt-6-luna) and [GPT-6.1 Terra docs](https://developers.openai.com/api/docs/models/gpt-6.1-terra); calls use the [Responses API](https://developers.openai.com/api/docs/guides/text?api-mode=responses).

Configure `OPENAI_API_KEY` only in the ignored `backend/.env` or the backend deployment secret store. `backend/.env.example` contains blank/safe values. `OPENAI_TIMEOUT_SECONDS` is bounded to 1–120 seconds. `OPENAI_MAX_OUTPUT_TOKENS` is bounded to 64–2,000 (default 1,200). Caller-supplied JSON is limited to 20 KB, and marketing source lists are limited to 20 entries. The API returns selected model, input/output/total token usage, output cap, input byte count, and provider response ID. Usage is returned to the caller and is not durably stored or aggregated by this application. Requests are not retried automatically.

## Input and data handling

- Marketing input follows the public/non-sensitive source-record shape used by the workforce role definitions. Only source types in that role's `input_allowlist` and sampled source fields are accepted. Authorized observations require an owner/admin plus `owner_authorized: true`; synthetic records remain supported.
- Executive roles accept only synthetic aggregate source records whose section and fields match the existing deterministic schemas. The API never sends the organization ID or Supabase bearer token to OpenAI.
- Operation One inputs must match each existing role's declared input contract. HR and Finance Operations are owner/admin-only and remain restricted to anonymized/aggregate inputs.
- Common personal-data and credential patterns are rejected, but this is only a guardrail, not a complete detector. Callers must remove personal, health, employment, payment, credential, and other sensitive information before submission, and use only data they are authorized to share with OpenAI.

Responses are schema-checked drafts requiring human review. The runtime has no tools and performs no external actions, publishes, sends, system integrations, or approvals. Generic agent-run responses are not persisted. Operation One workflow routes persist the generated draft output and model/token usage metadata inside the selected tenant; raw prompt inputs are not persisted. Request and response content is not written to application logs. Provider processing, model availability, pricing, and applicable data controls depend on the OpenAI account and deployment configuration; this scaffold does not constitute a production privacy or rate-limit review.

Example request (Operation One Operations Manager workflow):

```json
{
  "task_type": "process-plan",
  "complexity": "routine",
  "input": {
    "task_title": "Review intake handoffs",
    "task_type": "process-plan",
    "process_summary": "Generic, non-sensitive description of the current intake process.",
    "known_steps": "Receive request\nCheck required fields\nRoute for review",
    "privacy_confirmed": true
  }
}
```

For Marketing, `input` contains `schema_version`, `data_mode`, `classification`, timezone-aware `as_of`, and `source_records` (`id`, `type`, `source`, timezone-aware `observed_at`, and `data`). Executive input contains `schema_version`, `data_mode: "synthetic"`, ISO-date `as_of`, and aggregate `source_records` (`id`, role-allowlisted `section`, `observed_at`, and typed `data`). Never place a tenant ID or access token in model input.

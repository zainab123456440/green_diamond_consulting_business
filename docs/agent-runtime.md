# OpenAI agent runtime

The authenticated route `POST /api/products/{product_id}/agents/{agent_id}/run?organization_id=<uuid>` invokes one of the preserved 9 Marketing, 7 Executive, or 5 Operation One role definitions. It requires a verified Supabase user JWT and organization membership. HR and Finance Operations runs in Operation One additionally require an organization owner/admin. Agent IDs and their prompts/configuration are loaded from the existing module files; request data is constrained by each role's input allowlist or contract.

## Model routing and limits

Every request uses the OpenAI Responses API, with no tools enabled and `store: false`. `complexity` accepts only `routine` or `complex`; it defaults to `routine`. Routine uses `OPENAI_MODEL_ROUTINE` (`gpt-6-luna` by default); explicitly selected complex work uses `OPENAI_MODEL_COMPLEX` (`gpt-6.1-terra` by default). These values can be changed in the backend environment. There is no automatic classification, model self-escalation, or silent model fallback. Model IDs are listed in the [OpenAI model docs](https://developers.openai.com/api/docs/models/gpt-6-luna) and [GPT-6.1 Terra docs](https://developers.openai.com/api/docs/models/gpt-6.1-terra); calls use the [Responses API](https://developers.openai.com/api/docs/guides/text?api-mode=responses).

Configure `OPENAI_API_KEY` only in the ignored `backend/.env` or the backend deployment secret store. `backend/.env.example` contains blank/safe values. `OPENAI_TIMEOUT_SECONDS` is bounded to 1–120 seconds. `OPENAI_MAX_OUTPUT_TOKENS` is bounded to 64–2,000 (default 1,200). Caller-supplied JSON is limited to 20 KB, and marketing source lists are limited to 20 entries. The API returns selected model, input/output/total token usage, output cap, input byte count, and provider response ID. Usage is returned to the caller and is not durably stored or aggregated by this application. Requests are not retried automatically.

## Input and data handling

- Marketing input follows the public/non-sensitive source-record shape used by the workforce role definitions. Only source types in that role's `input_allowlist` and sampled source fields are accepted. Authorized observations require an owner/admin plus `owner_authorized: true`; synthetic records remain supported.
- Executive roles accept only synthetic aggregate source records whose section and fields match the existing deterministic schemas. The API never sends the organization ID or Supabase bearer token to OpenAI.
- Operation One inputs must match each existing role's declared input contract. HR and Finance Operations are owner/admin-only and remain restricted to anonymized/aggregate inputs.
- Common personal-data and credential patterns are rejected, but this is only a guardrail, not a complete detector. Callers must remove personal, health, employment, payment, credential, and other sensitive information before submission, and use only data they are authorized to share with OpenAI.

Responses are schema-checked drafts requiring human review. The runtime has no tools and performs no external actions, publishes, sends, system integrations, record approvals, or database writes. Model requests and responses are not written to application logs or persisted by these routes. Provider processing, model availability, pricing, and applicable data controls depend on the OpenAI account and deployment configuration; this scaffold does not constitute a production privacy or rate-limit review.

Example request (Operation One Operations Manager):

```json
{
  "complexity": "routine",
  "input": {
    "task_title": "Review a process",
    "context_summary": "Synthetic process summary with an identified handoff gap."
  }
}
```

For Marketing, `input` contains `schema_version`, `data_mode`, `classification`, timezone-aware `as_of`, and `source_records` (`id`, `type`, `source`, timezone-aware `observed_at`, and `data`). Executive input contains `schema_version`, `data_mode: "synthetic"`, ISO-date `as_of`, and aggregate `source_records` (`id`, role-allowlisted `section`, `observed_at`, and typed `data`). Never place a tenant ID or access token in model input.

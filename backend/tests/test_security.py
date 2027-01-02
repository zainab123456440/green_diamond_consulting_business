import json
import os
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import Mock, patch
from uuid import UUID

import jwt
import httpx
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import app
from app.main import _cors_allowed_origins
from app.operation_one.catalog import AGENT_IDS, AGENTS_PATH, get_agent_catalog
from app.shared.auth import AuthenticatedUser, get_authenticated_user
from app.shared.agent_runtime import execute_agent
from app.shared.supabase_rest import SupabaseRestClient, get_supabase_rest_client
from app.shared.tenant import require_organization_membership

PROJECT_URL = "https://sample-project.supabase.co"
USER_ID = UUID("12345678-1234-5678-1234-567812345678")
ORG_ID = UUID("87654321-4321-8765-4321-876543218765")


class CorsConfigurationTests(unittest.TestCase):
    def test_exact_https_origins_are_configurable_and_normalized(self):
        with patch.dict(
            os.environ,
            {"CORS_ALLOWED_ORIGINS": " https://app.example.com/,https://admin.example.com "},
        ):
            self.assertEqual(
                _cors_allowed_origins(),
                ["https://app.example.com", "https://admin.example.com"],
            )

    def test_wildcard_and_nonlocal_http_origins_are_rejected(self):
        for value in ("*", "https://*.example.com", "http://app.example.com"):
            with self.subTest(value=value), patch.dict(os.environ, {"CORS_ALLOWED_ORIGINS": value}):
                with self.assertRaises(RuntimeError):
                    _cors_allowed_origins()

    def test_patch_preflight_is_allowed_for_development_origin(self):
        response = TestClient(app).options(
            "/api/products/operation-one/tasks",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "PATCH",
                "Access-Control-Request-Headers": "authorization,content-type",
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["access-control-allow-origin"], "http://localhost:3000")
        self.assertIn("PATCH", response.headers["access-control-allow-methods"])


class JwtVerificationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)

    def make_token(self, **overrides):
        claims = {
            "sub": str(USER_ID),
            "aud": "authenticated",
            "iss": f"{PROJECT_URL}/auth/v1",
            "role": "authenticated",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        }
        claims.update(overrides)
        return jwt.encode(claims, self.private_key, algorithm="RS256", headers={"kid": "unit-test"})

    def verify(self, token):
        jwks = Mock()
        jwks.get_signing_key_from_jwt.return_value.key = self.private_key.public_key()
        with patch.dict(os.environ, {"SUPABASE_URL": PROJECT_URL}), patch(
            "app.shared.auth._jwks_client", return_value=jwks
        ):
            return get_authenticated_user(f"Bearer {token}")

    def test_valid_asymmetric_user_token_extracts_authenticated_user(self):
        caller = self.verify(self.make_token())
        self.assertEqual(caller.id, USER_ID)
        self.assertTrue(caller.access_token)

    def test_wrong_issuer_audience_or_role_is_rejected(self):
        for claim in (
            {"iss": "https://attacker.example/auth/v1"},
            {"aud": "anon"},
            {"role": "anon"},
            {"exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
            {"sub": "not-a-user-uuid"},
        ):
            with self.subTest(claim=claim), self.assertRaises(HTTPException) as raised:
                self.verify(self.make_token(**claim))
            self.assertEqual(raised.exception.status_code, 401)

    def test_missing_bearer_is_unauthorized(self):
        with self.assertRaises(HTTPException) as raised:
            get_authenticated_user(None)
        self.assertEqual(raised.exception.status_code, 401)

    def test_signing_key_outage_is_not_reported_as_invalid_credentials(self):
        jwks = Mock()
        jwks.get_signing_key_from_jwt.side_effect = jwt.PyJWKClientConnectionError("offline")
        with patch.dict(os.environ, {"SUPABASE_URL": PROJECT_URL}), patch(
            "app.shared.auth._jwks_client", return_value=jwks
        ):
            with self.assertRaises(HTTPException) as raised:
                get_authenticated_user(f"Bearer {self.make_token()}")
        self.assertEqual(raised.exception.status_code, 503)

    def test_remote_http_project_url_is_rejected(self):
        with patch.dict(os.environ, {"SUPABASE_URL": "http://remote.example"}):
            with self.assertRaises(HTTPException) as raised:
                get_authenticated_user(f"Bearer {self.make_token()}")
        self.assertEqual(raised.exception.status_code, 503)


class FakeDatabase:
    def __init__(self, role="member", member=True):
        self.role = role
        self.member = member
        self.workflow_schema_ready = True
        self.calls = []

    def request(self, method, table, *, params=None, payload=None):
        self.calls.append((method, table, params, payload))
        if table == "organization_memberships":
            return [{"role": self.role}] if self.member else []
        if table == "marketing_workspaces" and method == "GET":
            return []
        if table == "marketing_workspaces" and method == "POST":
            return [{
                **payload,
                "id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                "status": "active",
            }]
        if table == "operation_one_tasks" and method == "GET":
            if (
                "task_type,complexity,model,draft_output" in (params or {}).get("select", "")
                and not self.workflow_schema_ready
            ):
                raise HTTPException(status_code=422, detail="workflow columns are unavailable")
            return [{
                "id": str(UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")),
                "organization_id": str(ORG_ID),
                "agent_role_id": "operations-manager",
                "title": "Review process",
                "status": "draft",
                "task_type": "process-plan",
                "complexity": "routine",
                "model": "gpt-6-luna",
                "draft_output": {
                    "status": "draft",
                    "summary": "Existing draft.",
                    "process_plan": ["Review process."],
                    "owner_status_checklist": ["Assign an owner."],
                    "dependencies": [],
                    "bottlenecks_and_risks": [],
                    "open_questions": [],
                },
                "created_by": str(USER_ID),
                "approved_by": None,
                "approved_at": None,
                "created_at": "2026-01-01T00:00:00Z",
                "updated_at": "2026-01-01T00:00:00Z",
            }]
        if table == "rpc/create_operation_one_draft_task":
            return [{
                "task_id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                "run_id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
            }]
        if table == "rpc/replace_operation_one_draft":
            return [{
                "task_id": payload["target_task_id"],
                "run_id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
            }]
        if table == "rpc/update_operation_one_draft_output":
            return [{"task_id": payload["target_task_id"]}]
        if table == "operation_one_agent_runs" and method == "POST":
            return [{
                **payload,
                "id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
                "status": "not_configured",
            }]
        if table in {"operation_one_tasks", "executive_actions"} and method == "PATCH":
            return [{**payload, "id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "status": "approved"}]
        return []


class ProtectedDataRouteTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.caller = AuthenticatedUser(USER_ID, "verified-user-token")
        self.database = FakeDatabase()
        app.dependency_overrides[get_authenticated_user] = lambda: self.caller
        app.dependency_overrides[get_supabase_rest_client] = lambda: self.database

    def tearDown(self):
        app.dependency_overrides.clear()

    def test_production_data_route_requires_a_bearer_token(self):
        app.dependency_overrides.clear()
        for path in (
            "/api/products/marketing/workspaces",
            "/api/products/executive/assessments",
            "/api/products/operation-one/tasks",
        ):
            with self.subTest(path=path):
                response = self.client.get(path, params={"organization_id": str(ORG_ID)})
                self.assertEqual(response.status_code, 401)

    def test_unmember_is_rejected_before_module_data_query(self):
        self.database.member = False
        response = self.client.get(
            "/api/products/marketing/workspaces",
            params={"organization_id": str(ORG_ID)},
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual([call[1] for call in self.database.calls], ["organization_memberships"])

    def test_create_workspace_uses_verified_scope_not_client_tenant_fields(self):
        response = self.client.post(
            "/api/products/marketing/workspaces",
            params={"organization_id": str(ORG_ID)},
            json={"name": "Operations"},
        )
        self.assertEqual(response.status_code, 201)
        insert = self.database.calls[-1][3]
        self.assertEqual(insert["organization_id"], str(ORG_ID))
        self.assertEqual(insert["created_by"], str(USER_ID))

    def test_client_cannot_set_creator_or_tenant_in_create_body(self):
        response = self.client.post(
            "/api/products/marketing/workspaces",
            params={"organization_id": str(ORG_ID)},
            json={
                "name": "Operations",
                "created_by": str(UUID(int=0)),
                "organization_id": str(UUID(int=0)),
            },
        )
        self.assertEqual(response.status_code, 422)
        self.assertEqual([call[1] for call in self.database.calls], ["organization_memberships"])

    def test_hr_and_finance_records_require_admin_role(self):
        for role_id in ("hr", "finance-operations"):
            with self.subTest(role_id=role_id):
                self.database.calls.clear()
                response = self.client.post(
                    "/api/products/operation-one/tasks",
                    params={"organization_id": str(ORG_ID)},
                    json={"agent_role_id": role_id, "title": "Restricted review"},
                )
                self.assertEqual(response.status_code, 403)
                self.assertEqual([call[1] for call in self.database.calls], ["organization_memberships"])

    def test_agent_run_endpoint_records_not_configured_without_execution(self):
        task_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
        response = self.client.post(
            f"/api/products/operation-one/tasks/{task_id}/agent-runs",
            params={"organization_id": str(ORG_ID)},
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["status"], "not_configured")
        self.assertFalse(response.json()["execution_enabled"])
        self.assertEqual([call[1] for call in self.database.calls], [
            "organization_memberships",
            "operation_one_tasks",
            "operation_one_agent_runs",
        ])

    def test_approval_requires_owner_or_admin(self):
        response = self.client.post(
            f"/api/products/operation-one/tasks/{UUID(int=1)}/approve",
            params={"organization_id": str(ORG_ID)},
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual([call[1] for call in self.database.calls], ["organization_memberships"])

    def test_owner_approval_is_a_record_status_change_only(self):
        self.database.role = "owner"
        response = self.client.post(
            "/api/products/operation-one/tasks/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/approve",
            params={"organization_id": str(ORG_ID)},
        )
        self.assertEqual(response.status_code, 200)
        update = self.database.calls[-1][3]
        self.assertEqual(update["status"], "approved")
        self.assertEqual(update["approved_by"], str(USER_ID))
        self.assertNotIn("execute", update)
        self.assertEqual([call[1] for call in self.database.calls], [
            "organization_memberships",
            "operation_one_tasks",
            "operation_one_tasks",
        ])

    def test_task_list_explains_when_workflow_migration_is_missing(self):
        self.database.workflow_schema_ready = False
        response = self.client.get(
            "/api/products/operation-one/tasks",
            params={"organization_id": str(ORG_ID)},
        )
        self.assertEqual(response.status_code, 503)
        self.assertIn("apply the latest Supabase migration", response.json()["detail"])


class AgentRuntimeTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.caller = AuthenticatedUser(USER_ID, "verified-user-token")
        self.database = FakeDatabase()
        app.dependency_overrides[get_authenticated_user] = lambda: self.caller
        app.dependency_overrides[get_supabase_rest_client] = lambda: self.database
        self.env = patch.dict(os.environ, {
            "OPENAI_API_KEY": "test-only-key",
            "OPENAI_MODEL_ROUTINE": "gpt-6-luna",
            "OPENAI_MODEL_COMPLEX": "gpt-6.1-terra",
            "OPENAI_MAX_OUTPUT_TOKENS": "1200",
            "OPENAI_TIMEOUT_SECONDS": "45",
        })
        self.env.start()
        self.addCleanup(self.env.stop)

    def tearDown(self):
        app.dependency_overrides.clear()

    @staticmethod
    def response(output):
        response = Mock(status_code=200)
        response.json.return_value = {
            "id": "resp_test",
            "status": "completed",
            "output": [{
                "type": "message",
                "content": [{"type": "output_text", "text": json.dumps(output)}],
            }],
            "usage": {"input_tokens": 120, "output_tokens": 65, "total_tokens": 185},
        }
        return response

    @staticmethod
    def operation_input():
        return {
            "task_title": "Synthetic process review",
            "context_summary": "A synthetic process has one handoff step and no current owner.",
        }

    @staticmethod
    def operation_output():
        return {
            "summary": "Draft review of the supplied synthetic process.",
            "recommendations": ["Review the handoff with an owner."],
            "open_questions": ["Who owns the next step?"],
            "status": "draft",
        }

    @staticmethod
    def operation_workflow_input(agent_id, task_type):
        common = {"task_title": f"Draft for {agent_id}", "task_type": task_type}
        role_inputs = {
            "executive-assistant": {
                "context_notes": "Prepare a generic team planning agenda.",
                "privacy_confirmed": True,
            },
            "operations-manager": {
                "process_summary": "Generic intake process with a handoff.",
                "known_steps": "Receive request\nReview fields",
                "privacy_confirmed": True,
            },
            "hr": {
                "role_title": "Generic service coordinator",
                "policy_summary": "Generic onboarding steps for a fictional role.",
                "privacy_confirmed": True,
            },
            "finance-operations": {
                "fictional_aggregate_summary": "Fictional aggregate budget totals only.",
                "fictional_data_confirmed": True,
            },
            "quality-documentation": {
                "inventory_summary": "Generic process document summary.",
                "checklist": ["Check title and owner"],
                "privacy_confirmed": True,
            },
        }
        return {**common, **role_inputs[agent_id]}

    @staticmethod
    def operation_workflow_output(agent_id):
        from app.operation_one.workflows import ROLE_WORKFLOWS

        schema = ROLE_WORKFLOWS[agent_id]["output_contract"]
        output = {"status": "draft", "summary": f"Advisory draft for {agent_id}."}
        for field, definition in schema["properties"].items():
            if definition.get("type") == "array":
                output[field] = ["Review this draft item."]
        return output

    @staticmethod
    def marketing_input():
        now = datetime.now(timezone.utc)
        return {
            "schema_version": "1.0",
            "data_mode": "synthetic",
            "classification": "public_or_synthetic_no_sensitive_data",
            "as_of": now.isoformat(),
            "source_records": [{
                "id": "R1",
                "type": "campaign_brief",
                "source": "Synthetic test input",
                "observed_at": now.isoformat(),
                "data": {"goal": "Create a bilingual educational draft."},
            }],
        }

    def test_routine_and_complex_route_to_configured_models_without_fallback(self):
        for complexity, expected in (("routine", "gpt-6-luna"), ("complex", "gpt-6.1-terra")):
            with self.subTest(complexity=complexity), patch(
                "app.shared.agent_runtime.httpx.post",
                return_value=self.response(self.operation_output()),
            ) as provider:
                response = self.client.post(
                    "/api/products/operation-one/agents/operations-manager/run",
                    params={"organization_id": str(ORG_ID)},
                    json={"complexity": complexity, "input": self.operation_input()},
                )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["model"], expected)
            self.assertEqual(provider.call_args.kwargs["json"]["model"], expected)
            self.assertEqual(response.json()["usage"]["total_tokens"], 185)

    def test_default_complexity_is_routine_and_operation_output_is_draft_only(self):
        with patch(
            "app.shared.agent_runtime.httpx.post",
            return_value=self.response(self.operation_output()),
        ) as provider:
            response = self.client.post(
                "/api/products/operation-one/agents/operations-manager/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": self.operation_input()},
            )
        body = response.json()
        request = provider.call_args.kwargs["json"]
        self.assertEqual(response.status_code, 200)
        self.assertEqual(body["complexity"], "routine")
        self.assertEqual(body["status"], "draft")
        self.assertTrue(body["approval_required"])
        self.assertFalse(body["actions_performed"])
        self.assertEqual(body["output"]["status"], "draft")
        self.assertFalse(request.get("tools"))
        self.assertFalse(request["store"])
        self.assertIn("draft-only Operations Manager", request["instructions"])

    def test_all_21_existing_agent_definitions_are_routable(self):
        from app.shared.agent_runtime import _load_profile
        from app.workforce.runner import ORDER as marketing_ids
        from app.executive.runner import ORDER as executive_ids

        roles = (
            ("marketing", marketing_ids),
            ("executive", executive_ids),
            ("operation-one", AGENT_IDS),
        )
        count = 0
        for product_id, agent_ids in roles:
            for agent_id in agent_ids:
                with self.subTest(product=product_id, agent=agent_id):
                    self.assertEqual(_load_profile(product_id, agent_id)["id"], agent_id)
                    count += 1
        self.assertEqual(count, 21)

    def test_marketing_role_prompt_and_output_schema_are_preserved(self):
        output = {
            "summary": "Synthetic draft.",
            "status": "ready_for_review",
            "deliverables": [{
                "kind": "Draft caption",
                "title": "Educational idea",
                "body": "A synthetic educational draft for human review.",
                "language": "en",
                "source_ids": ["R1"],
            }],
            "data_gaps": [],
            "recommended_actions": ["Review internally."],
            "warnings": [],
        }
        with patch("app.shared.agent_runtime.httpx.post", return_value=self.response(output)) as provider:
            response = self.client.post(
                "/api/products/marketing/agents/copy/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": self.marketing_input()},
            )
        self.assertEqual(response.status_code, 200)
        self.assertIn("Copywriter", provider.call_args.kwargs["json"]["instructions"])
        self.assertIn("company knowledge", provider.call_args.kwargs["json"]["instructions"])
        self.assertEqual(response.json()["output"]["deliverables"][0]["source_ids"], ["R1"])

    def test_marketing_input_is_limited_by_role_and_source_schema(self):
        input_data = self.marketing_input()
        input_data["source_records"][0]["data"]["unapproved_field"] = "not allowed"
        with patch("app.shared.agent_runtime.httpx.post") as provider:
            response = self.client.post(
                "/api/products/marketing/agents/copy/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": input_data},
            )
        self.assertEqual(response.status_code, 422)
        self.assertFalse(provider.called)

        input_data = self.marketing_input()
        input_data["source_records"][0]["type"] = "social_metrics"
        with patch("app.shared.agent_runtime.httpx.post") as provider:
            response = self.client.post(
                "/api/products/marketing/agents/copy/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": input_data},
            )
        self.assertEqual(response.status_code, 422)
        self.assertFalse(provider.called)

    def test_invalid_agent_complexity_sensitive_input_and_tenant_do_not_call_provider(self):
        with patch("app.shared.agent_runtime.httpx.post") as provider:
            unknown = self.client.post(
                "/api/products/operation-one/agents/not-a-role/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": self.operation_input()},
            )
            invalid_complexity = self.client.post(
                "/api/products/operation-one/agents/operations-manager/run",
                params={"organization_id": str(ORG_ID)},
                json={"complexity": "extreme", "input": self.operation_input()},
            )
            sensitive = self.client.post(
                "/api/products/operation-one/agents/operations-manager/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": {**self.operation_input(), "context_summary": "Contact jane@example.com"}},
            )
            self.database.member = False
            not_a_member = self.client.post(
                "/api/products/operation-one/agents/operations-manager/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": self.operation_input()},
            )
        self.assertEqual(unknown.status_code, 404)
        self.assertEqual(invalid_complexity.status_code, 422)
        self.assertEqual(sensitive.status_code, 422)
        self.assertEqual(not_a_member.status_code, 403)
        self.assertFalse(provider.called)

    def test_agent_route_requires_bearer_and_provider_key(self):
        with patch("app.shared.agent_runtime.httpx.post") as provider:
            app.dependency_overrides.clear()
            no_bearer = self.client.post(
                "/api/products/operation-one/agents/operations-manager/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": self.operation_input()},
            )
            self.assertEqual(no_bearer.status_code, 401)

            app.dependency_overrides[get_authenticated_user] = lambda: self.caller
            app.dependency_overrides[get_supabase_rest_client] = lambda: self.database
            with patch.dict(os.environ, {"OPENAI_API_KEY": ""}):
                no_key = self.client.post(
                    "/api/products/operation-one/agents/operations-manager/run",
                    params={"organization_id": str(ORG_ID)},
                    json={"input": self.operation_input()},
                )
        self.assertEqual(no_key.status_code, 503)
        self.assertFalse(provider.called)

    def test_hr_and_finance_operation_roles_require_admin(self):
        for agent_id, data in (
            ("hr", {"task_title": "Policy review", "anonymized_policy_summary": "Aggregate workflow only."}),
            ("finance-operations", {"task_title": "Reconciliation review", "approved_aggregate_summary": "Synthetic totals only."}),
        ):
            with self.subTest(agent=agent_id), patch("app.shared.agent_runtime.httpx.post") as provider:
                response = self.client.post(
                    f"/api/products/operation-one/agents/{agent_id}/run",
                    params={"organization_id": str(ORG_ID)},
                    json={"input": data},
                )
            self.assertEqual(response.status_code, 403)
            self.assertFalse(provider.called)

    def test_executive_uses_supplied_evidence_and_checks_references(self):
        data = {
            "schema_version": "1.0",
            "data_mode": "synthetic",
            "as_of": date.today().isoformat(),
            "source_records": [{
                "id": "E1",
                "section": "strategy",
                "observed_at": date.today().isoformat(),
                "data": {"growth_requested": False},
            }],
        }
        output = {
            "status": "draft",
            "summary": "Review the supplied growth request.",
            "findings": [{"finding": "No growth request was supplied.", "source_ids": ["E1"]}],
            "recommendations": [],
            "open_questions": [],
            "warnings": [],
        }
        with patch("app.shared.agent_runtime.httpx.post", return_value=self.response(output)) as provider:
            response = self.client.post(
                "/api/products/executive/agents/leadership/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": data},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["output"]["findings"][0]["source_ids"], ["E1"])
        prompt = provider.call_args.kwargs["json"]["instructions"]
        self.assertIn("Never authorize expansion without financial and staffing checks", prompt)

        output["findings"][0]["source_ids"] = ["OTHER"]
        with patch("app.shared.agent_runtime.httpx.post", return_value=self.response(output)):
            invalid = self.client.post(
                "/api/products/executive/agents/leadership/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": data},
            )
        self.assertEqual(invalid.status_code, 502)

    def test_provider_timeout_and_failure_are_explicit_without_retries(self):
        with patch(
            "app.shared.agent_runtime.httpx.post",
            side_effect=httpx.TimeoutException("provider timeout"),
        ) as timeout_call:
            timed_out = self.client.post(
                "/api/products/operation-one/agents/operations-manager/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": self.operation_input()},
            )
        self.assertEqual(timed_out.status_code, 504)
        self.assertEqual(timeout_call.call_count, 1)

        failed_provider = Mock(status_code=500)
        with patch("app.shared.agent_runtime.httpx.post", return_value=failed_provider) as provider:
            failed = self.client.post(
                "/api/products/operation-one/agents/operations-manager/run",
                params={"organization_id": str(ORG_ID)},
                json={"input": self.operation_input()},
            )
        self.assertEqual(failed.status_code, 502)
        self.assertEqual(provider.call_count, 1)
        self.assertNotIn("test-only-key", failed.text)

    def test_role_specific_workflows_validate_generate_and_persist_drafts(self):
        from app.operation_one.workflows import ROLE_WORKFLOWS

        task_types = {
            "executive-assistant": "meeting-preparation",
            "operations-manager": "process-plan",
            "hr": "onboarding-plan",
            "finance-operations": "budget-review",
            "quality-documentation": "sop-draft",
        }
        self.database.role = "owner"
        for agent_id, task_type in task_types.items():
            with self.subTest(agent=agent_id), patch(
                "app.shared.agent_runtime.httpx.post",
                return_value=self.response(self.operation_workflow_output(agent_id)),
            ) as provider:
                response = self.client.post(
                    f"/api/products/operation-one/agents/{agent_id}/drafts",
                    params={"organization_id": str(ORG_ID)},
                    json={
                        "task_type": task_type,
                        "complexity": "routine",
                        "input": self.operation_workflow_input(agent_id, task_type),
                    },
                )
            self.assertEqual(response.status_code, 200, response.text)
            body = response.json()
            self.assertEqual(body["status"], "draft")
            self.assertTrue(body["approval_required"])
            self.assertFalse(body["actions_performed"])
            self.assertEqual(body["task_status"], "draft")
            self.assertEqual(body["model"], "gpt-6-luna")
            self.assertTrue(body["task_id"])
            self.assertTrue(body["run_id"])
            self.assertIn("draft-only", provider.call_args.kwargs["json"]["instructions"])
            self.assertFalse(provider.call_args.kwargs["json"].get("tools"))
            self.assertFalse(provider.call_args.kwargs["json"]["store"])

            rpc = next(
                call for call in reversed(self.database.calls)
                if call[1] == "rpc/create_operation_one_draft_task"
            )
            persisted = rpc[3]
            self.assertEqual(persisted["target_organization_id"], str(ORG_ID))
            self.assertEqual(persisted["target_agent_role_id"], agent_id)
            self.assertEqual(persisted["target_task_type"], task_type)
            self.assertEqual(persisted["target_title"], f"Draft for {agent_id}")
            self.assertIn("target_draft_output", persisted)
            self.assertIn("target_usage_metadata", persisted)
            self.assertNotIn("target_input", persisted)
            self.assertNotIn("context_notes", json.dumps(persisted))
            self.assertEqual(
                set(ROLE_WORKFLOWS[agent_id]["output_contract"]["required"]),
                set(body["output"]),
            )

    def test_operation_workflow_rejects_bad_contract_admin_and_membership_before_provider(self):
        cases = [
            (
                "hr",
                "onboarding-plan",
                self.operation_workflow_input("hr", "onboarding-plan"),
                "member",
                403,
            ),
            (
                "operations-manager",
                "process-plan",
                {**self.operation_workflow_input("operations-manager", "process-plan"), "unexpected": "field"},
                "owner",
                422,
            ),
            (
                "hr",
                "agenda",
                self.operation_workflow_input("hr", "agenda"),
                "owner",
                422,
            ),
        ]
        with patch("app.shared.agent_runtime.httpx.post") as provider:
            for agent_id, task_type, data, role, expected_status in cases:
                with self.subTest(agent=agent_id, status=expected_status):
                    self.database.role = role
                    response = self.client.post(
                        f"/api/products/operation-one/agents/{agent_id}/drafts",
                        params={"organization_id": str(ORG_ID)},
                        json={"task_type": task_type, "input": data},
                    )
                    self.assertEqual(response.status_code, expected_status, response.text)
            self.database.member = False
            no_membership = self.client.post(
                "/api/products/operation-one/agents/operations-manager/drafts",
                params={"organization_id": str(ORG_ID)},
                json={
                    "task_type": "process-plan",
                    "input": self.operation_workflow_input("operations-manager", "process-plan"),
                },
            )
        self.assertEqual(no_membership.status_code, 403)
        self.assertFalse(provider.called)

    def test_operation_workflow_requires_migration_before_calling_provider(self):
        self.database.workflow_schema_ready = False
        with patch("app.shared.agent_runtime.httpx.post") as provider:
            response = self.client.post(
                "/api/products/operation-one/agents/operations-manager/drafts",
                params={"organization_id": str(ORG_ID)},
                json={
                    "task_type": "process-plan",
                    "input": self.operation_workflow_input("operations-manager", "process-plan"),
                },
            )
        self.assertEqual(response.status_code, 503)
        self.assertIn("apply the latest Supabase migration", response.json()["detail"])
        self.assertFalse(provider.called)

    def test_operation_workflow_rejects_sensitive_provider_output_before_persisting(self):
        unsafe_output = self.operation_workflow_output("operations-manager")
        unsafe_output["process_plan"] = ["Call 212-555-0101 to confirm."]
        with patch(
            "app.shared.agent_runtime.httpx.post",
            return_value=self.response(unsafe_output),
        ) as provider:
            response = self.client.post(
                "/api/products/operation-one/agents/operations-manager/drafts",
                params={"organization_id": str(ORG_ID)},
                json={
                    "task_type": "process-plan",
                    "input": self.operation_workflow_input("operations-manager", "process-plan"),
                },
            )
        self.assertEqual(response.status_code, 502)
        self.assertIn("failed its safety contract", response.json()["detail"])
        self.assertEqual(provider.call_count, 1)
        self.assertFalse(any(call[1] == "rpc/create_operation_one_draft_task" for call in self.database.calls))

    def test_operation_workflow_can_regenerate_and_edit_own_draft_without_storing_inputs(self):
        task_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
        operation_input = self.operation_workflow_input("operations-manager", "process-plan")
        output = self.operation_workflow_output("operations-manager")
        with patch(
            "app.shared.agent_runtime.httpx.post",
            return_value=self.response(output),
        ) as provider:
            regenerated = self.client.post(
                f"/api/products/operation-one/tasks/{task_id}/regenerate",
                params={"organization_id": str(ORG_ID)},
                json={
                    "task_type": "process-plan",
                    "complexity": "complex",
                    "input": operation_input,
                },
            )
        self.assertEqual(regenerated.status_code, 200, regenerated.text)
        self.assertEqual(regenerated.json()["task_id"], task_id)
        self.assertEqual(regenerated.json()["model"], "gpt-6.1-terra")
        self.assertEqual(provider.call_count, 1)
        replacement = next(call for call in reversed(self.database.calls) if call[1] == "rpc/replace_operation_one_draft")
        self.assertEqual(replacement[3]["target_task_id"], task_id)
        self.assertNotIn("target_input", replacement[3])

        edited = self.client.patch(
            f"/api/products/operation-one/tasks/{task_id}/draft",
            params={"organization_id": str(ORG_ID)},
            json={"draft_output": output},
        )
        self.assertEqual(edited.status_code, 200, edited.text)
        self.assertTrue(any(call[0] == "POST" and call[1] == "rpc/update_operation_one_draft_output" for call in self.database.calls))


class SupabaseRestClientTests(unittest.TestCase):
    def test_forwards_user_jwt_and_public_key_not_service_role(self):
        response = Mock(status_code=200, content=b"[]")
        response.json.return_value = []
        with patch("app.shared.supabase_rest.httpx.request", return_value=response) as request:
            client = SupabaseRestClient(PROJECT_URL, "public-anon-key", "user-access-token")
            self.assertEqual(
                client.request("GET", "marketing_workspaces", params={"limit": "1"}),
                [],
            )
        headers = request.call_args.kwargs["headers"]
        self.assertEqual(headers["apikey"], "public-anon-key")
        self.assertEqual(headers["Authorization"], "Bearer user-access-token")
        self.assertNotIn("service_role", headers["apikey"])


class MigrationAndOperationAgentTests(unittest.TestCase):
    def test_product_sidebars_are_module_scoped_and_routes_are_declared(self):
        frontend_root = Path(__file__).resolve().parents[2] / "frontend"
        sections = (frontend_root / "lib" / "module-navigation.ts").read_text(encoding="utf-8")
        sidebar = (frontend_root / "components" / "module-sidebar.tsx").read_text(encoding="utf-8")
        header = (frontend_root / "components" / "product-navigation.tsx").read_text(encoding="utf-8")
        route = frontend_root / "app" / "[productId]" / "[sectionId]" / "page.tsx"
        self.assertTrue(route.is_file())
        for product, ids in (
            ("marketing", ("overview", "agents", "campaigns", "reports")),
            ("executive", ("overview", "pillars", "assessments", "actions")),
            ("operation-one", ("overview", "agents", "tasks", "approvals", "documentation")),
        ):
            with self.subTest(product=product):
                product_key = f'"{product}"' if "-" in product else product
                self.assertIn(f"{product_key}: [", sections)
                for section_id in ids:
                    self.assertIn(f'id: "{section_id}"', sections)
        self.assertIn("const basePath = `/${productId}`", sidebar)
        self.assertIn("`${basePath}/${section.id}`", sidebar)
        self.assertIn('aria-current={active ? "page" : undefined}', sidebar)
        self.assertIn("{insideProduct ? (", header)
        self.assertIn("Back to products", header)

    def test_authenticated_product_selection_and_auth_redirects(self):
        frontend_root = Path(__file__).resolve().parents[2] / "frontend"
        auth_gate = (frontend_root / "components" / "auth-gate.tsx").read_text(encoding="utf-8")
        home = (frontend_root / "app" / "page.tsx").read_text(encoding="utf-8")
        product_catalog = (frontend_root / "components" / "product-catalog.tsx").read_text(encoding="utf-8")
        self.assertIn('router.replace("/")', auth_gate)
        self.assertIn('pathname === "/sign-up"', auth_gate)
        self.assertIn('pathname === "/forgot-password"', auth_gate)
        self.assertIn("Choose a product module", home)
        self.assertIn("<ProductCatalog />", home)
        self.assertIn('href={`/${product.id}`}', product_catalog)
        self.assertIn("emailRedirectTo: `${window.location.origin}/`", (
            frontend_root / "components" / "auth-screens.tsx"
        ).read_text(encoding="utf-8"))

    def test_frontend_supabase_auth_flows_use_public_configuration_and_recovery_redirects(self):
        frontend_root = Path(__file__).resolve().parents[2] / "frontend"
        auth_screens = (frontend_root / "components" / "auth-screens.tsx").read_text(encoding="utf-8")
        auth_gate = (frontend_root / "components" / "auth-gate.tsx").read_text(encoding="utf-8")
        for route in ("sign-up", "forgot-password", "reset-password"):
            with self.subTest(route=route):
                self.assertTrue((frontend_root / "app" / route / "page.tsx").is_file())
        self.assertIn("auth.signUp", auth_screens)
        self.assertIn("resetPasswordForEmail", auth_screens)
        self.assertIn("/reset-password", auth_screens)
        self.assertIn("auth.updateUser", auth_screens)
        self.assertIn("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", auth_gate)
        self.assertIn("NEXT_PUBLIC_SUPABASE_ANON_KEY", auth_gate)
        self.assertNotIn("SUPABASE_SERVICE_ROLE", auth_screens)
        self.assertNotIn("SERVICE_ROLE", auth_gate)

    def test_migration_enables_rls_for_each_tenant_table_and_restricts_sensitive_roles(self):
        migrations = Path(__file__).resolve().parents[2] / "supabase" / "migrations"
        migration = (migrations / "20261231030000_tenant_module_foundation.sql").read_text(encoding="utf-8")
        workflow_migration = (migrations / "20261231120000_operation_one_workflows.sql").read_text(encoding="utf-8")
        tables = (
            "organizations",
            "organization_memberships",
            "product_tiers",
            "marketing_workspaces",
            "executive_assessments",
            "executive_actions",
            "operation_one_tasks",
            "operation_one_agent_runs",
        )
        for table in tables:
            with self.subTest(table=table):
                self.assertIn(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY", migration)
        self.assertGreaterEqual(migration.count("public.is_organization_member(organization_id)"), 4)
        self.assertIn("agent_role_id NOT IN ('hr', 'finance-operations')", migration)
        self.assertIn("CHECK (status = 'not_configured')", migration)
        self.assertIn("REVOKE ALL ON TABLE", migration)
        self.assertIn("REVOKE ALL ON FUNCTION public.is_organization_admin(uuid) FROM PUBLIC, anon, authenticated", migration)
        self.assertIn("GRANT INSERT (organization_id, agent_role_id, title, created_by)", migration)
        self.assertNotIn("GRANT SELECT, INSERT ON public.operation_one_tasks", migration)
        self.assertLess(
            migration.index("CREATE FUNCTION public.add_organization_owner_membership()"),
            migration.index("REVOKE ALL ON FUNCTION public.add_organization_owner_membership()"),
        )
        self.assertNotIn("service_role", migration)
        self.assertNotIn("prompt text", migration)
        self.assertNotIn("payload jsonb", migration)
        self.assertIn("operation_one_tasks_task_type_role_check", workflow_migration)
        self.assertIn("operation_one_tasks_draft_output_check", workflow_migration)
        self.assertIn("operation_one_agent_runs_generated_metadata_check", workflow_migration)
        self.assertIn("operation_one_tasks_update_own_draft", workflow_migration)
        self.assertIn("created_by = (SELECT auth.uid())", workflow_migration)
        self.assertIn("SECURITY DEFINER", workflow_migration)
        self.assertIn("public.is_organization_member(target_organization_id)", workflow_migration)
        self.assertIn("public.is_organization_admin(target_organization_id)", workflow_migration)
        for rpc in (
            "create_operation_one_draft_task",
            "replace_operation_one_draft",
            "update_operation_one_draft_output",
        ):
            self.assertIn(f"CREATE FUNCTION public.{rpc}", workflow_migration)
            self.assertIn(f"GRANT EXECUTE ON FUNCTION public.{rpc}", workflow_migration)
        self.assertNotIn("service_role", workflow_migration)
        self.assertNotIn("target_input", workflow_migration)

    def test_operation_one_workbench_exposes_role_workflows_and_tenant_protections(self):
        frontend_root = Path(__file__).resolve().parents[2] / "frontend"
        component = (frontend_root / "components" / "operation-one-workflows.tsx").read_text(encoding="utf-8")
        api = (frontend_root / "lib" / "api.ts").read_text(encoding="utf-8")
        workspace = (frontend_root / "components" / "product-workspace.tsx").read_text(encoding="utf-8")
        self.assertIn("getOrganizations(accessToken)", component)
        self.assertIn("createOrganization(accessToken", component)
        self.assertIn("createOperationDraft", component)
        self.assertIn("regenerateOperationDraft", component)
        self.assertIn("updateOperationDraft", component)
        self.assertIn("approveOperationTask", component)
        self.assertIn("agent.workflow.admin_only && !isAdmin", component)
        self.assertIn("No external actions were taken", component)
        self.assertIn("original prompt inputs are not stored", component)
        self.assertIn("organization_id: organizationId", api)
        self.assertIn("<OperationOneWorkflows sectionId={section.id} />", workspace)

    def test_all_five_operation_one_agents_have_distinct_safe_contracts(self):
        catalog = get_agent_catalog()
        agents = catalog["agents"]
        original_roles = json.loads(AGENTS_PATH.read_text(encoding="utf-8"))
        self.assertEqual(len(agents), 5)
        self.assertEqual(len({agent["prompt"] for agent in agents}), 5)
        for agent, original in zip(agents, original_roles):
            with self.subTest(agent=agent["id"]):
                self.assertEqual(agent["id"], original["id"])
                self.assertEqual(agent["name"], original["name"])
                self.assertEqual(agent["role_focus"], original["role_focus"])
                self.assertEqual(agent["boundaries"], original["boundaries"])
                self.assertTrue(agent["input_contract"]["required"])
                self.assertTrue(agent["output_contract"]["required"])
                self.assertTrue(agent["safety_boundaries"])
                self.assertTrue(agent["approval_required"])
                self.assertFalse(agent["can_execute"])
                self.assertEqual(agent["execution_mode"], "not_configured")


if __name__ == "__main__":
    unittest.main()
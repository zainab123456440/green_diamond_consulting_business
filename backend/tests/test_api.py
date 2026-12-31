import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


class ProductApiTests(unittest.TestCase):
    def test_catalog_marks_operation_one_as_advisory_workflows(self):
        response = client.get("/api/products")
        self.assertEqual(response.status_code, 200)
        catalog = response.json()
        self.assertEqual([item["name"] for item in catalog], ["Marketing", "Executive", "Operation One"])
        operation_one = catalog[2]
        self.assertEqual(operation_one["status"], "catalog")
        self.assertIn("role-specific advisory workflows", operation_one["description"])

    def test_marketing_demo_is_synthetic_and_review_only(self):
        response = client.post("/api/products/marketing/demo")
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(result["mode"], "synthetic_fixture_only")
        self.assertFalse(result["action_allowed"])
        self.assertEqual(result["run"]["api_attempts"], 0)
        self.assertEqual(len(result["run"]["agents"]), 9)

    def test_executive_demo_is_offline_and_review_only(self):
        response = client.post("/api/products/executive/demo")
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(result["mode"], "deterministic_offline_NOT_AI")
        self.assertFalse(result["action_allowed"])
        self.assertEqual(len(result["report"]["pillar_results"]), 7)

    def test_operation_one_exposes_five_role_workflow_contracts(self):
        with patch.dict(os.environ, {"OPENAI_API_KEY": ""}):
            response = client.get("/api/products/operation-one/agents")
        self.assertEqual(response.status_code, 200)
        catalog = response.json()
        self.assertEqual(catalog["mode"], "advisory_draft_workflows")
        self.assertFalse(catalog["draft_runtime_enabled"])
        self.assertFalse(catalog["execution_enabled"])
        self.assertFalse(catalog["live_ai_enabled"])
        self.assertEqual(catalog["data_sources"], [])
        self.assertFalse(catalog["external_actions_enabled"])
        self.assertTrue(catalog["approval_required"])
        self.assertEqual(
            [agent["name"] for agent in catalog["agents"]],
            [
                "Executive Assistant",
                "Operations Manager",
                "HR",
                "Finance Operations",
                "Quality/Documentation",
            ],
        )
        self.assertTrue(all(agent["role_focus"] and agent["boundaries"] for agent in catalog["agents"]))
        self.assertIn("No HR connector", catalog["agents"][2]["boundaries"])
        self.assertIn("No finance connector", catalog["agents"][3]["boundaries"])
        self.assertEqual(len({agent["prompt"] for agent in catalog["agents"]}), 5)
        self.assertTrue(all(agent["input_contract"]["required"] for agent in catalog["agents"]))
        self.assertTrue(all(agent["output_contract"]["required"] for agent in catalog["agents"]))
        self.assertTrue(all(agent["workflow"]["task_types"] for agent in catalog["agents"]))
        self.assertTrue(all(agent["workflow"]["input_fields"] for agent in catalog["agents"]))
        self.assertTrue(all(agent["workflow"]["output_contract"]["required"] for agent in catalog["agents"]))
        self.assertTrue(all(agent["approval_required"] for agent in catalog["agents"]))
        self.assertTrue(all(not agent["can_execute"] for agent in catalog["agents"]))
        self.assertTrue(all(agent["execution_mode"] == "not_configured" for agent in catalog["agents"]))
        self.assertEqual(catalog["agents"][2]["data_classification"], "restricted_aggregate_only")
        self.assertEqual(catalog["agents"][3]["data_classification"], "restricted_aggregate_only")

    def test_operation_one_catalog_reports_configured_draft_runtime_without_enabling_actions(self):
        with patch.dict(os.environ, {
            "OPENAI_API_KEY": "test-only-key",
            "OPENAI_MODEL_ROUTINE": "gpt-6-luna",
            "OPENAI_MODEL_COMPLEX": "gpt-6.1-terra",
        }):
            response = client.get("/api/products/operation-one/agents")
        catalog = response.json()
        self.assertTrue(catalog["draft_runtime_enabled"])
        self.assertTrue(catalog["live_ai_enabled"])
        self.assertFalse(catalog["execution_enabled"])
        self.assertFalse(catalog["external_actions_enabled"])

    def test_operation_one_has_no_public_synthetic_demo(self):
        response = client.post("/api/products/operation-one/demo")
        self.assertEqual(response.status_code, 409)
        self.assertIn("authenticated role-specific draft workflows", response.json()["detail"])

    def test_http_routes_preserve_product_boundaries(self):
        catalog = client.get("/api/products")
        self.assertEqual(catalog.status_code, 200)
        self.assertEqual([item["id"] for item in catalog.json()], ["marketing", "executive", "operation-one"])
        self.assertEqual(client.get("/api/health").json()["status"], "ok")
        self.assertEqual(client.post("/api/products/marketing/demo").json()["run"]["api_attempts"], 0)
        self.assertEqual(client.post("/api/products/executive/demo").json()["report"]["model_calls"], 0)
        operation_agents = client.get("/api/products/operation-one/agents")
        self.assertEqual(operation_agents.status_code, 200)
        self.assertEqual(len(operation_agents.json()["agents"]), 5)
        self.assertFalse(operation_agents.json()["execution_enabled"])
        operation_one = client.post("/api/products/operation-one/demo")
        self.assertEqual(operation_one.status_code, 409)
        self.assertIn("authenticated role-specific draft workflows", operation_one.json()["detail"])

    def test_shared_entitlement_catalog_has_nine_unconfigured_records(self):
        response = client.get("/api/entitlements/catalog")
        self.assertEqual(response.status_code, 200)
        catalog = response.json()
        self.assertEqual(len(catalog), 9)
        self.assertEqual(
            {entry["product_id"] for entry in catalog},
            {"marketing", "executive", "operation-one"},
        )
        self.assertEqual(
            {entry["tier_id"] for entry in catalog},
            {"essential", "growth", "enterprise"},
        )
        self.assertTrue(
            all(
                entry["provider"] == "kajabi"
                and entry["status"] == "unconfigured"
                and entry["offer_id"] is None
                and entry["price"] is None
                and entry["quotas"] is None
                for entry in catalog
            )
        )

    def test_backend_product_boundaries_are_separate_routers(self):
        schema = app.openapi()
        paths = schema["paths"]
        self.assertIn("/api/products/marketing/demo", paths)
        self.assertIn("/api/products/executive/demo", paths)
        self.assertIn("/api/products/operation-one/agents", paths)
        self.assertIn("/api/entitlements/catalog", paths)
        tags = {
            tag
            for path_item in paths.values()
            for method, operation in path_item.items()
            if method in {"get", "post"}
            for tag in operation.get("tags", [])
        }
        self.assertEqual(
            tags,
            {"shared", "agents", "marketing", "executive", "operation-one"},
        )


if __name__ == "__main__":
    unittest.main()

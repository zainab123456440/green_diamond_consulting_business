import unittest

from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import app, list_operation_one_agents, list_products, run_product_demo

client = TestClient(app)


class ProductApiTests(unittest.TestCase):
    def test_catalog_marks_operation_one_as_roles_only(self):
        catalog = list_products()
        self.assertEqual([item["name"] for item in catalog], ["Marketing", "Executive", "Operation One"])
        operation_one = catalog[2]
        self.assertEqual(operation_one["status"], "catalog")
        self.assertIn("no enabled workflows", operation_one["description"])

    def test_marketing_demo_is_synthetic_and_review_only(self):
        result = run_product_demo("marketing")
        self.assertEqual(result["mode"], "synthetic_fixture_only")
        self.assertFalse(result["action_allowed"])
        self.assertEqual(result["run"]["api_attempts"], 0)
        self.assertEqual(len(result["run"]["agents"]), 9)

    def test_executive_demo_is_offline_and_review_only(self):
        result = run_product_demo("executive")
        self.assertEqual(result["mode"], "deterministic_offline_NOT_AI")
        self.assertFalse(result["action_allowed"])
        self.assertEqual(len(result["report"]["pillar_results"]), 7)

    def test_operation_one_exposes_five_role_definitions_only(self):
        catalog = list_operation_one_agents()
        self.assertEqual(catalog["mode"], "role_definitions_only")
        self.assertFalse(catalog["execution_enabled"])
        self.assertFalse(catalog["live_ai_enabled"])
        self.assertEqual(catalog["data_sources"], [])
        self.assertFalse(catalog["external_actions_enabled"])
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

    def test_operation_one_has_no_workflow_demo(self):
        with self.assertRaises(HTTPException) as raised:
            run_product_demo("operation-one")
        self.assertEqual(raised.exception.status_code, 409)
        self.assertIn("no workflows are enabled", raised.exception.detail)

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
        self.assertIn("no workflows are enabled", operation_one.json()["detail"])


if __name__ == "__main__":
    unittest.main()

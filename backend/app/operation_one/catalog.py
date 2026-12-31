import json
import os
from pathlib import Path

AGENTS_PATH = Path(__file__).with_name("agents.json")
AGENT_CONFIG_DIR = Path(__file__).with_name("agents")
AGENT_IDS = (
    "executive-assistant",
    "operations-manager",
    "hr",
    "finance-operations",
    "quality-documentation",
)


def get_agent_catalog():
    agents = json.loads(AGENTS_PATH.read_text(encoding="utf-8"))
    required_fields = {"id", "name", "role_focus", "boundaries"}
    if (
        not isinstance(agents, list)
        or [agent.get("id") for agent in agents if isinstance(agent, dict)] != list(AGENT_IDS)
        or any(
            not isinstance(agent, dict)
            or set(agent) != required_fields
            or any(not isinstance(agent[field], str) or not agent[field].strip() for field in required_fields)
            for agent in agents
        )
    ):
        raise ValueError("Operation One role catalog is invalid.")
    configured_agents = []
    required_config_fields = {
        "id",
        "name",
        "role_focus",
        "boundaries",
        "prompt",
        "input_contract",
        "output_contract",
        "safety_boundaries",
        "data_classification",
        "approval_required",
        "can_execute",
        "execution_mode",
    }
    for agent in agents:
        config_path = AGENT_CONFIG_DIR / f"{agent['id']}.json"
        config = json.loads(config_path.read_text(encoding="utf-8"))
        if (
            not isinstance(config, dict)
            or set(config) != required_config_fields
            or config["id"] != agent["id"]
            or config["name"] != agent["name"]
            or config["role_focus"] != agent["role_focus"]
            or config["boundaries"] != agent["boundaries"]
            or not isinstance(config["prompt"], str)
            or not config["prompt"].strip()
            or not isinstance(config["input_contract"], dict)
            or not isinstance(config["output_contract"], dict)
            or not isinstance(config["safety_boundaries"], list)
            or not config["safety_boundaries"]
            or any(not isinstance(boundary, str) or not boundary.strip() for boundary in config["safety_boundaries"])
            or config["approval_required"] is not True
            or config["can_execute"] is not False
            or config["execution_mode"] != "not_configured"
        ):
            raise ValueError(f"Operation One agent configuration is invalid: {agent['id']}.")
        configured_agents.append(config)

    from .workflows import ROLE_WORKFLOWS

    agents_with_workflows = []
    for agent in configured_agents:
        workflow = ROLE_WORKFLOWS.get(agent["id"])
        if workflow is None:
            raise ValueError(f"Operation One workflow is unavailable: {agent['id']}.")
        input_fields = []
        for field in workflow["input_fields"]:
            configured_field = dict(field)
            if configured_field["name"] == "task_type":
                configured_field["options"] = workflow["task_types"]
            input_fields.append(configured_field)
        agents_with_workflows.append({
            **agent,
            "workflow": {
                "task_types": workflow["task_types"],
                "input_fields": input_fields,
                "input_contract": workflow["input_contract"],
                "output_contract": workflow["output_contract"],
                "admin_only": workflow.get("admin_only", False),
            },
        })

    draft_runtime_enabled = bool(
        os.getenv("OPENAI_API_KEY", "").strip()
        and (os.getenv("OPENAI_MODEL_ROUTINE", "gpt-6-luna").strip())
        and (os.getenv("OPENAI_MODEL_COMPLEX", "gpt-6.1-terra").strip())
    )
    return {
        "product": "operation-one",
        "overview": "All-operations role catalog",
        "mode": "advisory_draft_workflows",
        "draft_runtime_enabled": draft_runtime_enabled,
        "execution_enabled": False,
        "live_ai_enabled": draft_runtime_enabled,
        "data_sources": [],
        "external_actions_enabled": False,
        "approval_required": True,
        "agents": agents_with_workflows,
    }

import json
from pathlib import Path

AGENTS_PATH = Path(__file__).with_name("agents.json")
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
    return {
        "product": "operation-one",
        "overview": "All-operations role catalog",
        "mode": "role_definitions_only",
        "execution_enabled": False,
        "live_ai_enabled": False,
        "data_sources": [],
        "external_actions_enabled": False,
        "agents": agents,
    }

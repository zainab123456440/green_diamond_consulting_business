"""Runs the v4 rules engine. No AI calls and no database access."""
import sys
from copy import deepcopy
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent / "engine"))
import sector  # noqa: E402


def run_engine(organization_id, industry: str, language: str, data: dict, aggregates: dict) -> dict:
    # The engine only accepts fictional tenants. The ID comes from the server,
    # so whatever tenant ID the browser sent is overwritten.
    tenant = f"fictional-{organization_id.hex}"
    data, aggregates = deepcopy(data), deepcopy(aggregates)
    data["tenant_id"] = tenant
    for record in [*data.get("source_records", []), *aggregates.values()]:
        record["tenant_id"] = tenant
    return sector.evaluate(data, tenant, industry, aggregates, language)
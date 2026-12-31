from __future__ import annotations

import re
from typing import Any

from fastapi import HTTPException

from ..shared.agent_runtime import _json_bytes, _reject_sensitive_strings, _validate_contract

PHONE_PATTERN = re.compile(r"(?<!\d)(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)")


def _output_contract(*, summary_max: int, arrays: dict[str, tuple[int, int]]) -> dict[str, Any]:
    properties: dict[str, Any] = {
        "status": {"type": "string", "const": "draft"},
        "summary": {"type": "string", "maxLength": summary_max},
    }
    for field, (max_items, max_length) in arrays.items():
        properties[field] = {
            "type": "array",
            "maxItems": max_items,
            "items": {"type": "string", "maxLength": max_length},
        }
    properties["open_questions"] = properties.get(
        "open_questions",
        {"type": "array", "maxItems": 6, "items": {"type": "string", "maxLength": 240}},
    )
    return {
        "type": "object",
        "additionalProperties": False,
        "properties": properties,
        "required": list(properties),
    }


ROLE_WORKFLOWS: dict[str, dict[str, Any]] = {
    "executive-assistant": {
        "task_types": [
            {"id": "meeting-preparation", "label": "Meeting preparation"},
            {"id": "agenda", "label": "Agenda draft"},
            {"id": "follow-up", "label": "Follow-up and action items"},
        ],
        "instructions": (
            "Prepare a meeting brief, agenda, or follow-up/action-item draft according to task_type. "
            "Use generic role labels rather than names. Never claim to contact, schedule, or assign anyone."
        ),
        "input_fields": [
            {"name": "task_title", "label": "Task title", "type": "text", "max_length": 160},
            {"name": "task_type", "label": "Draft type", "type": "select"},
            {
                "name": "context_notes",
                "label": "Non-sensitive meeting or coordination notes",
                "type": "textarea",
                "max_length": 3000,
                "help": "Use generic roles; do not include personal, medical, employment, account, or payment details.",
            },
            {"name": "privacy_confirmed", "label": "I confirm these notes contain no sensitive or identifying data.", "type": "checkbox"},
        ],
        "input_contract": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "task_title": {"type": "string", "maxLength": 160},
                "task_type": {"type": "string", "enum": ["meeting-preparation", "agenda", "follow-up"]},
                "context_notes": {"type": "string", "maxLength": 3000},
                "privacy_confirmed": {"type": "boolean", "const": True},
            },
            "required": ["task_title", "task_type", "context_notes", "privacy_confirmed"],
        },
        "output_contract": _output_contract(
            summary_max=900,
            arrays={
                "meeting_brief": (6, 300),
                "agenda_items": (8, 240),
                "follow_up_items": (8, 240),
                "open_questions": (6, 240),
            },
        ),
    },
    "operations-manager": {
        "task_types": [
            {"id": "process-plan", "label": "Process improvement plan"},
            {"id": "workflow-checklist", "label": "Workflow checklist"},
            {"id": "risk-review", "label": "Bottleneck and risk review"},
        ],
        "instructions": (
            "Produce a practical process/workflow plan with generic owner roles, status checklist, "
            "dependencies, bottlenecks, risks, and open questions. Do not assign named people or claim "
            "a workflow was changed."
        ),
        "input_fields": [
            {"name": "task_title", "label": "Task title", "type": "text", "max_length": 160},
            {"name": "task_type", "label": "Draft type", "type": "select"},
            {"name": "process_summary", "label": "Non-sensitive process summary", "type": "textarea", "max_length": 3000},
            {"name": "known_steps", "label": "Current steps or handoffs (one per line)", "type": "textarea", "max_length": 2000},
            {"name": "privacy_confirmed", "label": "I confirm these notes contain no sensitive or identifying data.", "type": "checkbox"},
        ],
        "input_contract": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "task_title": {"type": "string", "maxLength": 160},
                "task_type": {"type": "string", "enum": ["process-plan", "workflow-checklist", "risk-review"]},
                "process_summary": {"type": "string", "maxLength": 3000},
                "known_steps": {"type": "string", "maxLength": 2000},
                "privacy_confirmed": {"type": "boolean", "const": True},
            },
            "required": ["task_title", "task_type", "process_summary", "known_steps", "privacy_confirmed"],
        },
        "output_contract": _output_contract(
            summary_max=900,
            arrays={
                "process_plan": (8, 300),
                "owner_status_checklist": (10, 240),
                "dependencies": (8, 220),
                "bottlenecks_and_risks": (8, 280),
                "open_questions": (6, 240),
            },
        ),
    },
    "hr": {
        "task_types": [
            {"id": "role-checklist", "label": "Generic role checklist"},
            {"id": "onboarding-plan", "label": "Onboarding plan"},
            {"id": "training-plan", "label": "Training plan"},
        ],
        "instructions": (
            "Draft generic role, onboarding, or training materials only. Do not evaluate or make decisions "
            "about any individual. Do not provide employment, legal, or medical advice."
        ),
        "admin_only": True,
        "input_fields": [
            {"name": "task_title", "label": "Task title", "type": "text", "max_length": 160},
            {"name": "task_type", "label": "Draft type", "type": "select"},
            {"name": "role_title", "label": "Generic role title (not a person's name)", "type": "text", "max_length": 120},
            {"name": "policy_summary", "label": "Generic policy or training context", "type": "textarea", "max_length": 2000},
            {"name": "privacy_confirmed", "label": "I confirm there is no employee/candidate personal or medical data and no individual decision request.", "type": "checkbox"},
        ],
        "input_contract": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "task_title": {"type": "string", "maxLength": 160},
                "task_type": {"type": "string", "enum": ["role-checklist", "onboarding-plan", "training-plan"]},
                "role_title": {"type": "string", "maxLength": 120},
                "policy_summary": {"type": "string", "maxLength": 2000},
                "privacy_confirmed": {"type": "boolean", "const": True},
            },
            "required": ["task_title", "task_type", "role_title", "policy_summary", "privacy_confirmed"],
        },
        "output_contract": _output_contract(
            summary_max=800,
            arrays={
                "role_checklist": (10, 220),
                "onboarding_steps": (10, 220),
                "training_topics": (8, 220),
                "review_safeguards": (6, 220),
                "open_questions": (6, 220),
            },
        ),
    },
    "finance-operations": {
        "task_types": [
            {"id": "budget-review", "label": "Aggregate budget review"},
            {"id": "cashflow-review", "label": "Aggregate cashflow checklist"},
            {"id": "expense-reconciliation", "label": "Expense reconciliation checklist"},
        ],
        "instructions": (
            "Use only explicitly fictional aggregate business-level amounts. Do not perform or invent "
            "financial calculations, propose a payment or transaction, or give accounting, tax, investment, "
            "or legal advice. Provide a checklist and clearly identify missing evidence."
        ),
        "admin_only": True,
        "input_fields": [
            {"name": "task_title", "label": "Task title", "type": "text", "max_length": 160},
            {"name": "task_type", "label": "Draft type", "type": "select"},
            {"name": "fictional_aggregate_summary", "label": "Fictional, aggregate-only business figures/context", "type": "textarea", "max_length": 2000},
            {"name": "fictional_data_confirmed", "label": "I confirm all amounts are fictional, aggregate, and non-sensitive.", "type": "checkbox"},
        ],
        "input_contract": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "task_title": {"type": "string", "maxLength": 160},
                "task_type": {"type": "string", "enum": ["budget-review", "cashflow-review", "expense-reconciliation"]},
                "fictional_aggregate_summary": {"type": "string", "maxLength": 2000},
                "fictional_data_confirmed": {"type": "boolean", "const": True},
            },
            "required": ["task_title", "task_type", "fictional_aggregate_summary", "fictional_data_confirmed"],
        },
        "output_contract": _output_contract(
            summary_max=800,
            arrays={
                "aggregate_facts": (8, 240),
                "reconciliation_checks": (10, 240),
                "exceptions_and_gaps": (8, 240),
                "open_questions": (6, 220),
            },
        ),
    },
    "quality-documentation": {
        "task_types": [
            {"id": "sop-draft", "label": "SOP outline draft"},
            {"id": "document-audit", "label": "Document inventory audit"},
            {"id": "change-log", "label": "Change-log draft"},
        ],
        "instructions": (
            "Prepare a standard operating procedure outline, document-inventory audit, or change-log draft "
            "from the supplied non-sensitive summaries and checklist. Never claim certification or legal "
            "compliance and do not publish or modify records."
        ),
        "input_fields": [
            {"name": "task_title", "label": "Task title", "type": "text", "max_length": 160},
            {"name": "task_type", "label": "Draft type", "type": "select"},
            {"name": "inventory_summary", "label": "Non-sensitive document or process summary", "type": "textarea", "max_length": 2500},
            {"name": "checklist", "label": "Checklist items (one per line)", "type": "textarea", "max_length": 2000},
            {"name": "privacy_confirmed", "label": "I confirm this summary contains no personal or sensitive document content.", "type": "checkbox"},
        ],
        "input_contract": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "task_title": {"type": "string", "maxLength": 160},
                "task_type": {"type": "string", "enum": ["sop-draft", "document-audit", "change-log"]},
                "inventory_summary": {"type": "string", "maxLength": 2500},
                "checklist": {
                    "type": "array",
                    "maxItems": 30,
                    "items": {"type": "string", "maxLength": 200},
                },
                "privacy_confirmed": {"type": "boolean", "const": True},
            },
            "required": ["task_title", "task_type", "inventory_summary", "checklist", "privacy_confirmed"],
        },
        "output_contract": _output_contract(
            summary_max=800,
            arrays={
                "audit_findings": (10, 260),
                "sop_sections": (10, 260),
                "change_log_entries": (8, 240),
                "open_questions": (6, 220),
            },
        ),
    },
}


def get_role_workflow(agent_id: str) -> dict[str, Any]:
    workflow = ROLE_WORKFLOWS.get(agent_id)
    if workflow is None:
        raise HTTPException(status_code=404, detail="No Operation One workflow exists for this role.")
    return workflow


def get_task_workflow(agent_id: str, task_type: str) -> dict[str, Any]:
    workflow = get_role_workflow(agent_id)
    if task_type not in {item["id"] for item in workflow["task_types"]}:
        raise HTTPException(status_code=422, detail="The selected task type is not available for this Operation One role.")
    return workflow


def validate_workflow_input(agent_id: str, task_type: str, value: Any) -> dict[str, Any]:
    workflow = get_task_workflow(agent_id, task_type)
    _json_bytes(value)
    _validate_contract(value, workflow["input_contract"])
    if value.get("task_type") != task_type:
        raise HTTPException(status_code=422, detail="Input task_type does not match the selected Operation One workflow.")
    for field in workflow["input_contract"]["required"]:
        item = value[field]
        if isinstance(item, str) and field != "known_steps" and not item.strip():
            raise HTTPException(status_code=422, detail=f"input.{field} cannot be blank.")
        if isinstance(item, str) and PHONE_PATTERN.search(item):
            raise HTTPException(
                status_code=422,
                detail="Input appears to contain a personal phone number; remove it before submitting.",
            )
    for confirmation in ("privacy_confirmed", "fictional_data_confirmed"):
        if confirmation in workflow["input_contract"]["properties"] and value.get(confirmation) is not True:
            raise HTTPException(status_code=422, detail="Required privacy and data-classification confirmation is missing.")
    if agent_id == "quality-documentation":
        value = {**value, "checklist": [line.strip() for line in value["checklist"] if line.strip()]}
    _reject_sensitive_strings(value)
    return value


def validate_workflow_output(agent_id: str, task_type: str, value: Any) -> dict[str, Any]:
    workflow = get_task_workflow(agent_id, task_type)
    _json_bytes(value)
    try:
        _validate_contract(value, workflow["output_contract"])
        _reject_sensitive_strings(value)
        _reject_phone_numbers(value)
    except HTTPException as error:
        if error.status_code == 422:
            raise HTTPException(status_code=422, detail="The revised draft does not match the safe role output contract.") from error
        raise
    return value


def _reject_phone_numbers(value: Any) -> None:
    if isinstance(value, str):
        if PHONE_PATTERN.search(value):
            raise HTTPException(status_code=422, detail="Draft contains a personal phone number.")
    elif isinstance(value, dict):
        for nested in value.values():
            _reject_phone_numbers(nested)
    elif isinstance(value, list):
        for nested in value:
            _reject_phone_numbers(nested)

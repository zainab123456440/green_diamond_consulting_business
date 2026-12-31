from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class StrictRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")


class OrganizationCreate(StrictRequest):
    name: str = Field(min_length=1, max_length=120)

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Name cannot be blank.")
        return value.strip()


class WorkspaceCreate(StrictRequest):
    name: str = Field(min_length=1, max_length=120)

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Name cannot be blank.")
        return value.strip()


class AssessmentCreate(StrictRequest):
    title: str = Field(min_length=1, max_length=160)

    @field_validator("title")
    @classmethod
    def title_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Title cannot be blank.")
        return value.strip()


class ActionCreate(StrictRequest):
    title: str = Field(min_length=1, max_length=160)

    @field_validator("title")
    @classmethod
    def title_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Title cannot be blank.")
        return value.strip()


OperationOneAgentId = Literal[
    "executive-assistant",
    "operations-manager",
    "hr",
    "finance-operations",
    "quality-documentation",
]


class OperationTaskCreate(StrictRequest):
    agent_role_id: OperationOneAgentId
    title: str = Field(min_length=1, max_length=160)

    @field_validator("title")
    @classmethod
    def title_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Title cannot be blank.")
        return value.strip()


class AgentExecutionRequest(StrictRequest):
    complexity: Literal["routine", "complex"] = "routine"
    input: dict[str, Any]


OperationOneTaskType = Literal[
    "meeting-preparation",
    "agenda",
    "follow-up",
    "process-plan",
    "workflow-checklist",
    "risk-review",
    "role-checklist",
    "onboarding-plan",
    "training-plan",
    "budget-review",
    "cashflow-review",
    "expense-reconciliation",
    "sop-draft",
    "document-audit",
    "change-log",
]


class OperationOneWorkflowRequest(StrictRequest):
    task_type: OperationOneTaskType
    complexity: Literal["routine", "complex"] = "routine"
    input: dict[str, Any]


class OperationOneDraftEdit(StrictRequest):
    draft_output: dict[str, Any]

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  approveOperationTask,
  createOperationDraft,
  createOrganization,
  getOperationOneCatalog,
  getOperationTasks,
  getOrganizations,
  regenerateOperationDraft,
  updateOperationDraft,
} from "../lib/api";
import type {
  OperationAgent,
  OperationTask,
  Organization,
  OperationAgentCatalog,
} from "../lib/contracts";
import { useSupabaseAccessToken } from "./auth-gate";

const INITIAL_ROLE_ID = "executive-assistant";
type Complexity = "routine" | "complex";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function initialValues(agent: OperationAgent, taskType: string): Record<string, unknown> {
  const values: Record<string, unknown> = { task_title: "", task_type: taskType };
  for (const field of agent.workflow.input_fields) {
    if (field.name === "task_title" || field.name === "task_type") continue;
    values[field.name] = field.type === "checkbox" ? false : "";
  }
  return values;
}

export default function OperationOneWorkflows({ sectionId }: { sectionId: string }) {
  const accessToken = useSupabaseAccessToken();
  const [catalog, setCatalog] = useState<OperationAgentCatalog | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [tasks, setTasks] = useState<OperationTask[]>([]);
  const [tasksLoaded, setTasksLoaded] = useState(false);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [agentId, setAgentId] = useState(INITIAL_ROLE_ID);
  const [taskType, setTaskType] = useState("");
  const [complexity, setComplexity] = useState<Complexity>("routine");
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [organizationName, setOrganizationName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [regeneratingTaskId, setRegeneratingTaskId] = useState("");
  const [editingDraftTaskId, setEditingDraftTaskId] = useState("");
  const [draftJson, setDraftJson] = useState("");

  const isApprovalPage = sectionId === "approvals";
  const isDocumentationPage = sectionId === "documentation";
  const selectedOrganization = organizations.find((item) => item.id === organizationId);
  const isAdmin = selectedOrganization?.role === "owner" || selectedOrganization?.role === "admin";
  const visibleAgents = useMemo(
    () => catalog?.agents.filter((item) => !item.workflow.admin_only || isAdmin) ?? [],
    [catalog, isAdmin],
  );
  const agent = isDocumentationPage
    ? catalog?.agents.find((item) => item.id === "quality-documentation")
    : visibleAgents.find((item) => item.id === agentId) ?? visibleAgents[0];
  const activeTaskType = agent?.workflow.task_types.some((item) => item.id === taskType)
    ? taskType
    : agent?.workflow.task_types[0]?.id ?? "";
  const taskOptions = agent?.workflow.task_types ?? [];

  const refreshTasks = useCallback(async () => {
    if (!accessToken || !organizationId) {
      return;
    }
    setTasksLoading(true);
    try {
      setTasks(await getOperationTasks(accessToken, organizationId));
      setTasksLoaded(true);
    } finally {
      setTasksLoading(false);
    }
  }, [accessToken, organizationId]);

  useEffect(() => {
    let active = true;
    getOperationOneCatalog()
      .then((result) => {
        if (active) setCatalog(result);
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load Operation One workflows.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!accessToken) {
      return;
    }
    let active = true;
    getOrganizations(accessToken)
      .then((result) => {
        if (!active) return;
        setOrganizations(result);
        setOrganizationId((current) =>
          result.some((organization) => organization.id === current)
            ? current
            : result[0]?.id ?? "",
        );
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load organizations.");
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => refreshTasks())
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load Operation One tasks.");
      });
    return () => {
      active = false;
    };
  }, [refreshTasks]);

  async function handleCreateOrganization(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const created = await createOrganization(accessToken, organizationName);
      const next = [...organizations, created];
      setOrganizations(next);
      setOrganizationId(created.id);
      setOrganizationName("");
      setNotice("Organization created. You are its owner.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the organization.");
    } finally {
      setBusy(false);
    }
  }

  function prepareInput(): Record<string, unknown> {
    if (!agent) throw new Error("Choose an Operation One role first.");
    const input: Record<string, unknown> = {
      ...initialValues(agent, activeTaskType),
      ...values,
      task_type: activeTaskType,
    };
    for (const field of agent.workflow.input_fields) {
      if (field.name === "checklist" && typeof input[field.name] === "string") {
        input[field.name] = (input[field.name] as string).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      }
    }
    return input;
  }

  async function handleGenerate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !organizationId || !agent) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const input = prepareInput();
      const result = regeneratingTaskId
        ? await regenerateOperationDraft(accessToken, organizationId, regeneratingTaskId, activeTaskType, complexity, input)
        : await createOperationDraft(accessToken, organizationId, agent.id, activeTaskType, complexity, input);
      setNotice("Draft saved for human review. No external actions were taken.");
      setRegeneratingTaskId("");
      await refreshTasks();
      return result;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not generate the draft.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit(taskId: string) {
    if (!accessToken || !organizationId) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const parsed: unknown = JSON.parse(draftJson);
      if (!isRecord(parsed)) throw new Error("Draft output must be a JSON object.");
      await updateOperationDraft(accessToken, organizationId, taskId, parsed);
      setNotice("Your revised draft was saved. It remains unapproved.");
      setEditingDraftTaskId("");
      setDraftJson("");
      await refreshTasks();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the revised draft.");
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove(taskId: string) {
    if (!accessToken || !organizationId || !isAdmin) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await approveOperationTask(accessToken, organizationId, taskId);
      setNotice("Task approved internally. No external action was performed.");
      await refreshTasks();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not approve the task.");
    } finally {
      setBusy(false);
    }
  }

  function startRegeneration(task: OperationTask) {
    const selectedAgent = catalog?.agents.find((item) => item.id === task.agent_role_id);
    if (!selectedAgent || !task.task_type) {
      setError("This task has no generated workflow input. Create a new draft using a role and task type.");
      return;
    }
    setAgentId(selectedAgent.id);
    setTaskType(task.task_type);
    setValues({ ...initialValues(selectedAgent, task.task_type), task_title: task.title });
    setComplexity(task.complexity ?? "routine");
    setRegeneratingTaskId(task.id);
    setNotice("Enter the source information again; original prompt inputs are not stored.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startEditing(task: OperationTask) {
    if (!task.draft_output) return;
    setEditingDraftTaskId(task.id);
    setDraftJson(JSON.stringify(task.draft_output, null, 2));
  }

  const showTaskList = true;
  const showWorkflowForm = !isApprovalPage;
  const displayedTasks = isApprovalPage
    ? tasks.filter((task) => task.status === "draft" || task.status === "pending_approval")
    : isDocumentationPage
      ? tasks.filter((task) => task.agent_role_id === "quality-documentation")
      : tasks;
  const reviewTaskCount = tasks.filter(
    (task) => task.status === "draft" || task.status === "pending_approval",
  ).length;
  const documentationRole = catalog?.agents.find((item) => item.id === "quality-documentation");

  return (
    <div className="operation-workbench">
      {sectionId === "overview" && (
        <section className="overview-panel" aria-labelledby="operation-overview-status-title">
          <div className="overview-panel-heading">
            <div>
              <p className="eyebrow">MODULE DASHBOARD</p>
              <h2 id="operation-overview-status-title">All Operation One components</h2>
            </div>
            <span className="mode-label">Advisory drafts · human review required</span>
          </div>
          <div className="overview-stat-grid">
            <article className="overview-stat">
              <p className="eyebrow">AGENTS & WORKFLOWS</p>
              <strong>{catalog ? `${catalog.agents.length} roles` : "Loading"}</strong>
              <p>All five role definitions and draft workflows</p>
            </article>
            <article className="overview-stat">
              <p className="eyebrow">TASKS</p>
              <strong>
                {!accessToken || !organizationId
                  ? "Sign-in required"
                  : tasksLoaded
                    ? String(tasks.length)
                    : tasksLoading
                      ? "Loading"
                      : "Not loaded"}
              </strong>
              <p>Saved tenant tasks are never replaced with sample records</p>
            </article>
            <article className="overview-stat">
              <p className="eyebrow">APPROVALS</p>
              <strong>
                {!accessToken || !organizationId
                  ? "Organization required"
                  : tasksLoaded
                    ? String(reviewTaskCount)
                    : tasksLoading
                      ? "Loading"
                      : "Not loaded"}
              </strong>
              <p>Drafts waiting for internal owner/admin review</p>
            </article>
            <article className="overview-stat">
              <p className="eyebrow">DOCUMENTATION</p>
              <strong>{documentationRole ? "Draft workflows available" : "Loading"}</strong>
              <p>SOP, document audit, and change-log drafts; no document repository or publisher</p>
            </article>
          </div>
        </section>
      )}

      <section className="organization-panel" aria-label="Organization workspace">
        <div>
          <p className="eyebrow">TENANT WORKSPACE</p>
          <h2>Organization</h2>
        </div>
        {accessToken ? (
          organizations.length > 0 ? (
            <label>
              Active organization
              <select
                value={organizationId}
                onChange={(event) => {
                  setOrganizationId(event.target.value);
                  setTasks([]);
                  setTasksLoaded(false);
                  setAgentId(INITIAL_ROLE_ID);
                  setTaskType("");
                  setValues({});
                  setRegeneratingTaskId("");
                  setEditingDraftTaskId("");
                }}
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name} · {organization.role}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <form className="organization-create" onSubmit={handleCreateOrganization}>
              <label htmlFor="operation-organization-name">Create an organization to use protected workflows</label>
              <input
                id="operation-organization-name"
                maxLength={120}
                minLength={1}
                onChange={(event) => setOrganizationName(event.target.value)}
                required
                value={organizationName}
              />
              <button className="button" disabled={busy} type="submit">Create organization</button>
            </form>
          )
        ) : (
          <p className="notice">
            Protected tasks require sign-in and an organization. Local preview only opens the UI; it does not
            bypass backend authentication or tenant checks.
          </p>
        )}
      </section>

      {error && <p className="notice error" role="alert">{error}</p>}
      {notice && <p className="notice success" role="status">{notice}</p>}

      {showWorkflowForm && (
        <section className="workflow-panel" aria-labelledby="operation-workflow-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SAFE DRAFT WORKBENCH</p>
              <h2 id="operation-workflow-title">
                {regeneratingTaskId ? "Regenerate draft with new inputs" : "Create a role-specific draft"}
              </h2>
            </div>
            <span className="mode-label">Human review required · no external actions</span>
          </div>

          {!catalog ? (
            <p className="notice">Loading the five Operation One role contracts…</p>
          ) : (
            <form className="workflow-form" onSubmit={handleGenerate}>
              <div className="form-grid">
                {!isDocumentationPage && (
                  <label>
                    Role
                    <select
                      onChange={(event) => {
                        const selected = catalog?.agents.find((item) => item.id === event.target.value);
                        if (!selected) return;
                        const firstTask = selected.workflow.task_types[0]?.id ?? "";
                        setAgentId(selected.id);
                        setTaskType(firstTask);
                        setValues(initialValues(selected, firstTask));
                        setRegeneratingTaskId("");
                        setEditingDraftTaskId("");
                      }}
                      value={agent?.id ?? ""}
                    >
                      {visibleAgents.map((item) => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Draft type
                  <select
                    onChange={(event) => {
                      setTaskType(event.target.value);
                      setValues((current) => ({ ...current, task_type: event.target.value }));
                    }}
                    value={activeTaskType}
                  >
                    {taskOptions.map((option) => (
                      <option key={option.id} value={option.id}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Model routing
                  <select
                    onChange={(event) => setComplexity(event.target.value as Complexity)}
                    value={complexity}
                  >
                    <option value="routine">Routine · Luna</option>
                    <option value="complex">Complex · Terra (explicit choice)</option>
                  </select>
                </label>
                <label>
                  Task title
                  <input
                    maxLength={160}
                    onChange={(event) => setValues((current) => ({ ...current, task_title: event.target.value }))}
                    readOnly={Boolean(regeneratingTaskId)}
                    required
                    value={typeof values.task_title === "string" ? values.task_title : ""}
                  />
                </label>
                {agent?.workflow.input_fields.filter((field) => !["task_title", "task_type"].includes(field.name)).map((field) => (
                  <label className={field.type === "textarea" ? "wide-field" : ""} key={field.name}>
                    {field.label}
                    {field.type === "textarea" ? (
                      <textarea
                        maxLength={field.max_length}
                        onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                        rows={4}
                        value={typeof values[field.name] === "string" ? values[field.name] as string : ""}
                      />
                    ) : field.type === "checkbox" ? (
                      <span className="checkbox-field">
                        <input
                          checked={values[field.name] === true}
                          onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.checked }))}
                          type="checkbox"
                        />
                        {field.help ?? "Confirm the stated data boundary."}
                      </span>
                    ) : (
                      <input
                        maxLength={field.max_length}
                        onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                        required
                        value={typeof values[field.name] === "string" ? values[field.name] as string : ""}
                      />
                    )}
                    {field.help && field.type !== "checkbox" && <small>{field.help}</small>}
                  </label>
                ))}
              </div>
              {agent && (agent.workflow.admin_only && !isAdmin) && (
                <p className="notice">This role is available only to an organization owner or admin.</p>
              )}
              <div className="workflow-actions">
                <button
                  className="button"
                  disabled={busy || !accessToken || !organizationId || !agent || (agent.workflow.admin_only && !isAdmin)}
                  type="submit"
                >
                  {busy ? "Working…" : regeneratingTaskId ? "Generate revised draft" : "Generate draft"}
                </button>
                {regeneratingTaskId && (
                  <button
                    className="secondary-button"
                    onClick={() => setRegeneratingTaskId("")}
                    type="button"
                  >
                    Cancel regeneration
                  </button>
                )}
              </div>
              <p className="privacy-note">
                Do not enter personal or sensitive information. HR and Finance accept only the restricted,
                generic inputs shown. Drafts are tenant-scoped and remain unapproved until an organization
                owner or admin reviews them.
              </p>
            </form>
          )}
        </section>
      )}

      {sectionId === "agents" || sectionId === "overview" || sectionId === "documentation" ? (
        <section className="agent-grid" aria-label="Operation One role workflows">
          {(isDocumentationPage
            ? catalog?.agents.filter((item) => item.id === "quality-documentation")
            : catalog?.agents
          )?.map((item) => (
            <article className="agent-card" key={item.id}>
              <p className="eyebrow">
                {item.workflow.admin_only ? "OWNER/ADMIN WORKFLOW" : "OPERATION ONE ROLE"}
              </p>
              <h3>{item.name}</h3>
              <p>{item.role_focus}</p>
              <p className="agent-boundary">{item.boundaries}</p>
              <details className="agent-definition">
                <summary>Role prompt and safety contract</summary>
                <p><strong>Role prompt:</strong> {item.prompt}</p>
                <p><strong>Review:</strong> Human approval required; no external actions.</p>
                <ul>{item.safety_boundaries.map((boundary) => <li key={boundary}>{boundary}</li>)}</ul>
              </details>
            </article>
          ))}
        </section>
      ) : null}

      {showTaskList && (
        <section className="task-list-panel" aria-labelledby="operation-tasks-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{isApprovalPage ? "REVIEW QUEUE" : "TENANT TASKS"}</p>
              <h2 id="operation-tasks-title">{isApprovalPage ? "Drafts awaiting review" : "Saved Operation One drafts"}</h2>
            </div>
            <button className="secondary-button" disabled={busy || !accessToken || !organizationId} onClick={() => void refreshTasks()} type="button">
              Refresh
            </button>
          </div>
          {!organizationId ? (
            <p className="notice">Sign in and select or create an organization to load its tasks.</p>
          ) : displayedTasks.length === 0 ? (
            <p className="notice">No saved drafts are available in this organization yet.</p>
          ) : (
            <div className="task-list">
              {displayedTasks.map((task) => (
                <article className="task-card" key={task.id}>
                  <div className="task-card-heading">
                    <div>
                      <p className="eyebrow">{task.agent_role_id.replaceAll("-", " ")} · {task.task_type ?? "manual task"}</p>
                      <h3>{task.title}</h3>
                    </div>
                    <span className={`status ${task.status === "approved" ? "available" : "placeholder"}`}>{task.status.replaceAll("_", " ")}</span>
                  </div>
                  {task.draft_output && (
                    <div className="task-output">
                      <strong>Advisory draft · {task.model ?? "model not recorded"}</strong>
                      <pre>{JSON.stringify(task.draft_output, null, 2)}</pre>
                    </div>
                  )}
                  {task.status === "draft" && (
                    <div className="workflow-actions">
                      {task.task_type && (
                        <button className="secondary-button" disabled={busy || !accessToken} onClick={() => startRegeneration(task)} type="button">
                          Regenerate with new inputs
                        </button>
                      )}
                      {task.draft_output && (
                        <button
                          className="secondary-button"
                          disabled={busy || !accessToken}
                          onClick={() => startEditing(task)}
                          type="button"
                        >
                          Revise draft JSON
                        </button>
                      )}
                      {isAdmin && (
                        <button className="button" disabled={busy || !accessToken} onClick={() => void handleApprove(task.id)} type="button">
                          Approve internally
                        </button>
                      )}
                    </div>
                  )}
                  {editingDraftTaskId === task.id && draftJson && (
                    <div className="draft-editor">
                      <label>
                        Editable draft output (JSON)
                        <textarea onChange={(event) => setDraftJson(event.target.value)} rows={12} value={draftJson} />
                      </label>
                      <div className="workflow-actions">
                        <button className="button" disabled={busy} onClick={() => void handleSaveEdit(task.id)} type="button">
                          Save revision
                        </button>
                        <button className="secondary-button" onClick={() => setEditingDraftTaskId("")} type="button">Cancel</button>
                      </div>
                    </div>
                  )}
                  {task.status === "draft" && !isAdmin && (
                    <p className="privacy-note">Approval is restricted to an organization owner or admin.</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

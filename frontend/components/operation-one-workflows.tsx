"use client";

import Link from "next/link";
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

const AVATARS: Record<string, string> = {
  "executive-assistant": "EA",
  "operations-manager": "OM",
  hr: "HR",
  "finance-operations": "FO",
  "quality-documentation": "QD",
};

function label(key: string): string {
  const text = key.replaceAll("_", " ").replaceAll("-", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function DraftView({ output }: { output: Record<string, unknown> }) {
  return (
    <div className="draft-view">
      {typeof output.summary === "string" && <p>{output.summary}</p>}
      <div className="draft-sections">
        {Object.entries(output).map(([key, value]) =>
          Array.isArray(value) && value.length > 0 ? (
            <section key={key}>
              <h4>{label(key)}</h4>
              <ul>{value.map((item, index) => <li key={index}>{String(item)}</li>)}</ul>
            </section>
          ) : null,
        )}
      </div>
    </div>
  );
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
  const [agentId, setAgentId] = useState(() =>
    typeof window === "undefined"
      ? INITIAL_ROLE_ID
      : new URLSearchParams(window.location.search).get("agent") ?? INITIAL_ROLE_ID,
  );
  const [taskType, setTaskType] = useState("");
  const [complexity, setComplexity] = useState<Complexity>("routine");
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [organizationName, setOrganizationName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [regeneratingTaskId, setRegeneratingTaskId] = useState("");
  const [editingDraftTaskId, setEditingDraftTaskId] = useState("");
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<"all" | "draft" | "approved">("all");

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
      setValues({});
      await refreshTasks();
      return result;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not generate the draft.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit(task: OperationTask) {
    if (!accessToken || !organizationId || !task.draft_output) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const output: Record<string, unknown> = { ...task.draft_output };
      for (const [key, text] of Object.entries(edit)) {
        output[key] = Array.isArray(output[key])
          ? text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
          : text.trim();
      }
      await updateOperationDraft(accessToken, organizationId, task.id, output);
      setNotice("Your revised draft was saved. It remains unapproved.");
      setEditingDraftTaskId("");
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
    setEdit(
      Object.fromEntries(
        Object.entries(task.draft_output)
          .filter(([key]) => key !== "status")
          .map(([key, value]) => [key, Array.isArray(value) ? value.join("\n") : String(value)]),
      ),
    );
  }

  function chooseAgent(id: string) {
    const selected = catalog?.agents.find((item) => item.id === id);
    if (!selected) return;
    const firstTask = selected.workflow.task_types[0]?.id ?? "";
    setAgentId(selected.id);
    setTaskType(firstTask);
    setValues(initialValues(selected, firstTask));
    setRegeneratingTaskId("");
    setEditingDraftTaskId("");
  }

  const isOverview = sectionId === "overview";
  const showWorkflowForm =
    sectionId === "agents" || isDocumentationPage || Boolean(regeneratingTaskId);
  const pending = tasks.filter(
    (task) => task.status === "draft" || task.status === "pending_approval",
  );
  const approvedCount = tasks.filter((task) => task.status === "approved").length;
  const displayedTasks = isApprovalPage
    ? pending
    : isDocumentationPage
      ? tasks.filter((task) => task.agent_role_id === "quality-documentation")
      : isOverview
        ? tasks.slice(0, 3)
        : sectionId === "agents"
          ? tasks.filter((task) => task.agent_role_id === agent?.id).slice(0, 5)
          : tasks.filter((task) => filter === "all" || task.status === filter);
  const count = (value: number) =>
    !organizationId ? "–" : tasksLoaded ? String(value) : tasksLoading ? "…" : "–";
  const documentationRole = catalog?.agents.find((item) => item.id === "quality-documentation");
  const agentName = (id: string) => catalog?.agents.find((item) => item.id === id)?.name ?? label(id);
  const blocked = Boolean(agent && agent.workflow.admin_only && !isAdmin);

  return (
    <div className="operation-workbench">
      {accessToken && organizations.length > 0 && (
        <div className="organization-bar">
          <label>
            Organization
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
        </div>
      )}
      {accessToken && organizations.length === 0 && (
        <section className="panel">
          <h2>Set up your organization</h2>
          <form className="organization-create" onSubmit={handleCreateOrganization}>
            <label htmlFor="operation-organization-name">Organization name</label>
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
        </section>
      )}
      {!accessToken && (
        <p className="notice">Sign in to generate and save drafts. You can still look around.</p>
      )}
      {catalog && !catalog.draft_runtime_enabled && (
        <p className="notice">AI drafting is not switched on yet. Add the OpenAI key on the server.</p>
      )}
      {error && <p className="notice error" role="alert">{error}</p>}
      {notice && <p className="notice success" role="status">{notice}</p>}

      {isOverview && (
        <section className="stat-grid" aria-label="All Operation One components">
          {[
            { title: "AGENTS & WORKFLOWS", value: catalog ? String(catalog.agents.length) : "…", href: "/operation-one/agents" },
            { title: "TASKS", value: count(tasks.length), href: "/operation-one/tasks" },
            { title: "APPROVALS", value: count(pending.length), href: "/operation-one/approvals" },
            { title: "DOCUMENTATION", value: documentationRole ? String(documentationRole.workflow.task_types.length) : "…", href: "/operation-one/documentation" },
          ].map((stat) => (
            <Link className="stat-card" href={stat.href} key={stat.title}>
              <span>{stat.title}</span>
              <strong>{stat.value}</strong>
            </Link>
          ))}
        </section>
      )}

      {isOverview && (
        <section aria-labelledby="operation-agents-title">
          <h2 id="operation-agents-title" className="block-title">Your five agents</h2>
          <div className="agent-tiles">
            {catalog?.agents.map((item) => (
              <Link className="agent-tile" href={`/operation-one/agents?agent=${item.id}`} key={item.id}>
                <span className={`avatar avatar-${item.id}`} aria-hidden="true">{AVATARS[item.id]}</span>
                <strong>{item.name}</strong>
                <span>{item.role_focus}</span>
                {item.workflow.admin_only && <em>Owner / admin</em>}
              </Link>
            ))}
          </div>
        </section>
      )}

      {sectionId === "agents" && !regeneratingTaskId && (
        <div className="agent-picker" role="group" aria-label="Choose an agent">
          {visibleAgents.map((item) => (
            <button
              aria-pressed={agent?.id === item.id}
              key={item.id}
              onClick={() => chooseAgent(item.id)}
              type="button"
            >
              <span className={`avatar avatar-${item.id}`} aria-hidden="true">{AVATARS[item.id]}</span>
              {item.name}
            </button>
          ))}
        </div>
      )}

      {showWorkflowForm && (
        <section className="panel" aria-labelledby="operation-workflow-title">
          {!catalog || !agent ? (
            <p className="notice">Loading agents…</p>
          ) : (
            <form className="workflow-form" onSubmit={handleGenerate}>
              <div>
                <h2 id="operation-workflow-title">
                  {regeneratingTaskId ? "Create a new version" : `New draft with ${agent.name}`}
                </h2>
                <p className="muted">{agent.role_focus}</p>
              </div>
              <div className="form-grid">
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
                {agent.workflow.input_fields.filter((field) => !["task_title", "task_type"].includes(field.name)).map((field) =>
                  field.type === "checkbox" ? (
                    <label className="wide-field checkbox-field" key={field.name}>
                      <input
                        checked={values[field.name] === true}
                        onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.checked }))}
                        required
                        type="checkbox"
                      />
                      {field.label}
                    </label>
                  ) : (
                    <label className={field.type === "textarea" ? "wide-field" : ""} key={field.name}>
                      {field.label}
                      {field.type === "textarea" ? (
                        <textarea
                          maxLength={field.max_length}
                          onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                          required={field.name !== "known_steps"}
                          rows={4}
                          value={typeof values[field.name] === "string" ? values[field.name] as string : ""}
                        />
                      ) : (
                        <input
                          maxLength={field.max_length}
                          onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                          required
                          value={typeof values[field.name] === "string" ? values[field.name] as string : ""}
                        />
                      )}
                      {field.help && <small>{field.help}</small>}
                    </label>
                  ),
                )}
                <label>
                  Detail level
                  <select onChange={(event) => setComplexity(event.target.value as Complexity)} value={complexity}>
                    <option value="routine">Standard</option>
                    <option value="complex">In depth (uses the larger model)</option>
                  </select>
                </label>
              </div>
              {blocked && <p className="notice">Only an organization owner or admin can use this agent.</p>}
              <div className="workflow-actions">
                <button className="button" disabled={busy || !accessToken || !organizationId || blocked} type="submit">
                  {busy ? "Working…" : regeneratingTaskId ? "Generate revised draft" : "Generate draft"}
                </button>
                {regeneratingTaskId && (
                  <button className="secondary-button" onClick={() => setRegeneratingTaskId("")} type="button">
                    Cancel
                  </button>
                )}
              </div>
              <details className="rules">
                <summary>What this agent will not do</summary>
                <ul>{agent.safety_boundaries.map((boundary) => <li key={boundary}>{boundary}</li>)}</ul>
              </details>
            </form>
          )}
        </section>
      )}

      <section aria-labelledby="operation-tasks-title">
        <div className="block-heading">
          <h2 id="operation-tasks-title" className="block-title">
            {isApprovalPage ? "Waiting for review" : isOverview || sectionId === "agents" ? "Recent drafts" : "Saved drafts"}
          </h2>
          <div className="workflow-actions">
            {sectionId === "tasks" &&
              (["all", "draft", "approved"] as const).map((value) => (
                <button aria-pressed={filter === value} className="chip" key={value} onClick={() => setFilter(value)} type="button">
                  {value === "all" ? `All (${tasks.length})` : value === "draft" ? "Drafts" : `Approved (${approvedCount})`}
                </button>
              ))}
            <button className="secondary-button" disabled={busy || !accessToken || !organizationId} onClick={() => void refreshTasks()} type="button">
              Refresh
            </button>
          </div>
        </div>
        {displayedTasks.length === 0 ? (
          <p className="empty-state">
            {tasksLoading ? "Loading…" : isApprovalPage ? "Nothing is waiting for review." : "No drafts yet."}
          </p>
        ) : (
          <div className="task-list">
            {displayedTasks.map((task) => (
              <article className="task-card" key={task.id}>
                <div className="task-card-heading">
                  <span className={`avatar avatar-${task.agent_role_id}`} aria-hidden="true">{AVATARS[task.agent_role_id]}</span>
                  <div>
                    <h3>{task.title}</h3>
                    <p className="muted">
                      {agentName(task.agent_role_id)} · {label(task.task_type ?? "manual task")} · {new Date(task.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`status ${task.status === "approved" ? "available" : "placeholder"}`}>{label(task.status)}</span>
                </div>
                {task.draft_output && editingDraftTaskId !== task.id && (
                  <details>
                    <summary>View draft</summary>
                    <DraftView output={task.draft_output} />
                  </details>
                )}
                {editingDraftTaskId === task.id && (
                  <div className="draft-editor">
                    {Object.entries(edit).map(([key, value]) => (
                      <label key={key}>
                        {label(key)}{Array.isArray(task.draft_output?.[key]) ? " (one per line)" : ""}
                        <textarea
                          onChange={(event) => setEdit((current) => ({ ...current, [key]: event.target.value }))}
                          rows={4}
                          value={value}
                        />
                      </label>
                    ))}
                    <div className="workflow-actions">
                      <button className="button" disabled={busy} onClick={() => void handleSaveEdit(task)} type="button">Save changes</button>
                      <button className="secondary-button" onClick={() => setEditingDraftTaskId("")} type="button">Cancel</button>
                    </div>
                  </div>
                )}
                {task.status === "draft" && !isOverview && editingDraftTaskId !== task.id && (
                  <div className="workflow-actions">
                    {isAdmin && (
                      <button className="button" disabled={busy || !accessToken} onClick={() => void handleApprove(task.id)} type="button">
                        Approve
                      </button>
                    )}
                    {task.draft_output && (
                      <button className="secondary-button" disabled={busy || !accessToken} onClick={() => startEditing(task)} type="button">
                        Edit
                      </button>
                    )}
                    {task.task_type && (
                      <button className="secondary-button" disabled={busy || !accessToken} onClick={() => startRegeneration(task)} type="button">
                        Regenerate
                      </button>
                    )}
                    {!isAdmin && <span className="muted">An owner or admin approves drafts.</span>}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
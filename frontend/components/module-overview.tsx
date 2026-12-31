import Link from "next/link";

import type { ProductId } from "../lib/contracts";

type ModuleReadiness = {
  label: string;
  title: string;
  description: string;
  status: string;
  href: string;
};

const MARKETING_COMPONENTS: ModuleReadiness[] = [
  {
    label: "AGENT DEFINITIONS",
    title: "Nine Marketing roles",
    description:
      "The existing role prompts and contracts are preserved. No Marketing-specific live task, input, or result workflow is available in this UI.",
    status: "Workflow setup required",
    href: "/marketing/agents",
  },
  {
    label: "CONTENT & CAMPAIGNS",
    title: "Campaign workspace",
    description:
      "Tenant workspace records can be stored by the authenticated API, but campaign content, approvals, and channel connections are not implemented.",
    status: "Client workflow and integrations required",
    href: "/marketing/campaigns",
  },
  {
    label: "REPORTS",
    title: "Marketing reporting",
    description:
      "No live analytics sources or tenant-backed reporting workflow are connected. No sample metrics are displayed.",
    status: "Data sources required",
    href: "/marketing/reports",
  },
];

const EXECUTIVE_COMPONENTS: ModuleReadiness[] = [
  {
    label: "PILLAR DEFINITIONS",
    title: "Seven Executive pillars",
    description:
      "The seven advisory role definitions are preserved. Approved client metrics, evidence sources, and live assessment flow are not configured.",
    status: "Client inputs and workflow required",
    href: "/executive/pillars",
  },
  {
    label: "ASSESSMENTS",
    title: "Executive assessments",
    description:
      "Authenticated assessment title records can be stored, but the client evidence intake, assessment generation, and review UI are not implemented.",
    status: "Assessment workflow required",
    href: "/executive/assessments",
  },
  {
    label: "ACTIONS & REPORTS",
    title: "Actions and reporting",
    description:
      "Tenant-scoped action APIs exist, but no client-approved action model, report builder, or user-facing review workflow is configured.",
    status: "Business rules and UI required",
    href: "/executive/actions",
  },
];

function ReadinessCard({ component }: { component: ModuleReadiness }) {
  return (
    <article className="agent-card">
      <p className="eyebrow">{component.label}</p>
      <h3>{component.title}</h3>
      <p>{component.description}</p>
      <p className="status placeholder">{component.status}</p>
      <Link className="text-link" href={component.href}>
        Open section
      </Link>
    </article>
  );
}

export default function ModuleOverview({ productId }: { productId: Exclude<ProductId, "operation-one"> }) {
  const isMarketing = productId === "marketing";
  const productName = isMarketing ? "Marketing" : "Executive";
  const components = isMarketing ? MARKETING_COMPONENTS : EXECUTIVE_COMPONENTS;

  return (
    <div className="module-overview" aria-label={`${productName} module setup status`}>
      <section className="overview-panel" aria-labelledby={`${productId}-readiness-title`}>
        <div className="overview-panel-heading">
          <div>
            <p className="eyebrow">LIVE PRODUCT STATUS</p>
            <h2 id={`${productId}-readiness-title`}>{productName} production workflows</h2>
          </div>
          <span className="status placeholder">Setup required</span>
        </div>
        <p className="notice" role="status">
          Offline demos have been removed from the product view. Connect approved client data and
          complete the listed workflows before using this module for real operations.
        </p>
      </section>

      <section className="overview-panel" aria-label={`${productName} component readiness`}>
        <div className="agent-grid">
          {components.map((component) => (
            <ReadinessCard component={component} key={component.label} />
          ))}
        </div>
      </section>
    </div>
  );
}

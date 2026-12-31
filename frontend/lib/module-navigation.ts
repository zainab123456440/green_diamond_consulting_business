import type { ProductId } from "./contracts";

export type ModuleSection = {
  id: string;
  label: string;
  title: string;
  description: string;
  availability: "demo" | "catalog" | "not-configured";
};

export const MODULE_SECTIONS: Record<ProductId, ModuleSection[]> = {
  marketing: [
    {
      id: "overview",
      label: "Overview",
      title: "Marketing overview",
      description: "Run the existing offline, synthetic Marketing sample.",
      availability: "demo",
    },
    {
      id: "agents",
      label: "Agents",
      title: "Marketing agents",
      description: "Review the bundled role sample from the existing synthetic demo.",
      availability: "demo",
    },
    {
      id: "campaigns",
      label: "Content & campaigns",
      title: "Content & campaigns",
      description: "Campaign planning and content publishing are not configured in this application.",
      availability: "not-configured",
    },
    {
      id: "reports",
      label: "Reports",
      title: "Marketing reports",
      description: "Run the existing synthetic sample; no live analytics or reporting integration is connected.",
      availability: "demo",
    },
  ],
  executive: [
    {
      id: "overview",
      label: "Overview",
      title: "Executive overview",
      description: "Run the existing offline, synthetic Executive review.",
      availability: "demo",
    },
    {
      id: "pillars",
      label: "Seven pillars",
      title: "Seven pillars",
      description: "Review the existing deterministic sample covering the Executive advisory framework.",
      availability: "demo",
    },
    {
      id: "assessments",
      label: "Assessments",
      title: "Assessments",
      description: "Run the offline sample only; this screen does not create or persist organization assessments.",
      availability: "demo",
    },
    {
      id: "actions",
      label: "Actions & reports",
      title: "Actions & reports",
      description: "Organization-scoped persistence APIs exist, but organization selection and this page's UI are not configured.",
      availability: "not-configured",
    },
  ],
  "operation-one": [
    {
      id: "overview",
      label: "Overview",
      title: "Operation One overview",
      description: "Review the five approved operations role definitions; workflows are not enabled.",
      availability: "catalog",
    },
    {
      id: "agents",
      label: "Agents & roles",
      title: "Agents & roles",
      description: "View role prompts, input/output contracts, and safety boundaries. No agent runs are executed.",
      availability: "catalog",
    },
    {
      id: "tasks",
      label: "Tasks",
      title: "Tasks",
      description: "Task APIs require an organization context; organization selection and task-management UI are not configured.",
      availability: "not-configured",
    },
    {
      id: "approvals",
      label: "Approvals",
      title: "Approvals",
      description: "Approval APIs are organization-scoped; no approval queue UI is configured.",
      availability: "not-configured",
    },
    {
      id: "documentation",
      label: "Documentation",
      title: "Documentation",
      description: "A documentation workspace is not configured for Operation One.",
      availability: "not-configured",
    },
  ],
};

export function getModuleSection(productId: ProductId, sectionId: string): ModuleSection | undefined {
  return MODULE_SECTIONS[productId].find((section) => section.id === sectionId);
}

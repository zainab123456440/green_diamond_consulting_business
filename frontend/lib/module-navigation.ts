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
      description: "View all nine Marketing roles, sample draft content, report status, and unavailable live integrations together.",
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
      description: "View all seven pillars, the synthetic assessment, action proposals, and report status together.",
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
      description: "Create tenant-scoped drafts across the five operations roles and review saved work.",
      availability: "catalog",
    },
    {
      id: "agents",
      label: "Agents & roles",
      title: "Agents & roles",
      description: "Use role-specific forms to generate, revise, and regenerate advisory drafts.",
      availability: "catalog",
    },
    {
      id: "tasks",
      label: "Tasks",
      title: "Tasks",
      description: "View tenant tasks, provide inputs, and edit or regenerate saved drafts.",
      availability: "catalog",
    },
    {
      id: "approvals",
      label: "Approvals",
      title: "Approvals",
      description: "Review saved drafts; organization owners and admins can record internal approval.",
      availability: "catalog",
    },
    {
      id: "documentation",
      label: "Documentation",
      title: "Documentation",
      description: "Create SOP outlines, document audits, and change-log drafts from supplied summaries.",
      availability: "catalog",
    },
  ],
};

export function getModuleSection(productId: ProductId, sectionId: string): ModuleSection | undefined {
  return MODULE_SECTIONS[productId].find((section) => section.id === sectionId);
}

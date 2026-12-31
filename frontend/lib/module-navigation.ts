import type { ProductId } from "./contracts";

export type ModuleSection = {
  id: string;
  label: string;
  title: string;
  description: string;
  availability: "catalog" | "not-configured";
};

export const MODULE_SECTIONS: Record<ProductId, ModuleSection[]> = {
  marketing: [
    {
      id: "overview",
      label: "Overview",
      title: "Marketing overview",
      description: "View Marketing role definitions and the setup status of content, campaigns, and reporting.",
      availability: "not-configured",
    },
    {
      id: "agents",
      label: "Agents",
      title: "Marketing agents",
      description: "Marketing role definitions are preserved; live role workflows are not configured.",
      availability: "not-configured",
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
      description: "Live analytics, reporting, and tenant-backed report workflows are not configured.",
      availability: "not-configured",
    },
  ],
  executive: [
    {
      id: "overview",
      label: "Overview",
      title: "Executive overview",
      description: "View the seven role definitions and setup status for evidence, assessments, actions, and reports.",
      availability: "not-configured",
    },
    {
      id: "pillars",
      label: "Seven pillars",
      title: "Seven pillars",
      description: "The seven pillar definitions are preserved; approved client evidence and live assessments are not configured.",
      availability: "not-configured",
    },
    {
      id: "assessments",
      label: "Assessments",
      title: "Assessments",
      description: "Assessment records have a basic authenticated API; the evidence intake and user-facing workflow are not implemented.",
      availability: "not-configured",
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

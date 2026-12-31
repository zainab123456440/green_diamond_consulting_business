import { PRODUCTS, type ProductId } from "../lib/contracts";
import { getModuleSection } from "../lib/module-navigation";
import ModuleSidebar from "./module-sidebar";
import ModuleOverview from "./module-overview";
import OperationOneWorkflows from "./operation-one-workflows";
import ProductMembershipPlans from "./product-membership-plans";

export default function ProductWorkspace({
  productId,
  sectionId = "overview",
}: {
  productId: ProductId;
  sectionId?: string;
}) {
  const product = PRODUCTS.find((item) => item.id === productId);
  const section = getModuleSection(productId, sectionId);

  if (!product || !section) return <p className="notice error">Unknown product section.</p>;

  return (
    <div className="module-layout">
      <ModuleSidebar productId={productId} productName={product.name} />
      <main className="module-content">
        <header className="product-header">
          <p className="eyebrow">{product.name.toUpperCase()} · {section.label.toUpperCase()}</p>
          <h1>{section.title}</h1>
          <p className="lede">{section.description}</p>
        </header>

        <aside className="guardrail" aria-label="Module boundaries">
          {productId === "operation-one" ? (
            <>
              <strong>Advisory drafts only.</strong> Five role-specific workflows can generate
              tenant-scoped drafts when Supabase and OpenAI are configured. Every draft requires
              human review; no publishing, transactions, HR decisions, or external actions are enabled.
            </>
          ) : (
            <>
              <strong>Live workflows are not configured.</strong> No synthetic results are shown.
              Marketing and Executive require approved client data and product workflows before
              they can create real assessments, content, campaigns, or reports.
            </>
          )}
        </aside>

        {productId !== "operation-one" && section.availability === "not-configured" && (
          <p className="notice" role="status">
            <strong>Setup required.</strong> {section.description}
          </p>
        )}
        {productId === "operation-one" ? (
          <OperationOneWorkflows sectionId={section.id} />
        ) : section.id === "overview" ? (
          <ModuleOverview productId={productId} />
        ) : (
          <p className="notice" role="status">
            This section has no live tenant-backed workflow yet. No sample records or results are
            displayed.
          </p>
        )}
        <ProductMembershipPlans productId={productId} productName={product.name} />
      </main>
    </div>
  );
}

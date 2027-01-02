
import { PRODUCTS, type ProductId } from "../lib/contracts";
import { getModuleSection } from "../lib/module-navigation";
import ModuleSidebar from "./module-sidebar";
import ModuleOverview from "./module-overview";
import OperationOneWorkflows from "./operation-one-workflows";
import ProductMembershipPlans from "./product-membership-plans";
import MarketingDashboard from "./marketing-dashboard";
import MarketingAgents from "./marketing-agents";
import ExecutiveAdvisors from "./executive-advisors";

// Which agents appear in each Marketing sidebar section. No list means all nine.
const MARKETING_AGENT_SECTIONS: Record<string, { only?: string[] }> = {
  agents: {},
  campaigns: {
    only: ["research", "strategy", "copy", "video", "publish", "engage", "sales"],
  },
  reports: {
    only: ["analytics", "coordinator"],
  },
};

export default function ProductWorkspace({
  productId,
  sectionId = "overview",
}: {
  productId: ProductId;
  sectionId?: string;
}) {
  const product = PRODUCTS.find((item) => item.id === productId);
  const section = getModuleSection(productId, sectionId);

  if (!product || !section) {
    return <p className="notice error">Unknown product section.</p>;
  }

  const isMarketing = productId === "marketing";
  const isMarketingHub = isMarketing && section.id === "overview";

  const agentSection = isMarketing
    ? MARKETING_AGENT_SECTIONS[section.id]
    : undefined;

  const showExecutive =
    productId === "executive" &&
    (section.id === "overview" || section.id === "agents");

  return (
    <div className="module-layout">
      {productId === "executive" ? null : (
        <ModuleSidebar
          productId={productId}
          productName={product.name}
        />
      )}

      <main
        className={
          productId === "executive"
            ? "executive-main-full"
            : "module-content"
        }
      >
        {productId === "executive" && (
          <nav
            className="executive-topnav"
            aria-label="Executive navigation"
          >
            <a href="#overview">Overview</a>
            <a href="#assessment">New assessment</a>
            <a href="#review">Review queue</a>
            <a href="#plans">Membership plans</a>
          </nav>
        )}

        {!isMarketingHub && (
          <header className="product-header">
            <p className="eyebrow">
              {product.name.toUpperCase()} · {section.label.toUpperCase()}
            </p>

            <h1>{section.title}</h1>

            {!agentSection && (
              <p className="lede">{section.description}</p>
            )}
          </header>
        )}

        <aside className="guardrail" aria-label="Module boundaries">
          {productId === "operation-one" ? (
            <>
              <strong>Drafts only.</strong> A person reviews every result.
              Nothing is published, paid or sent.
            </>
          ) : isMarketingHub ? (
            <>
              <strong>Preview.</strong> Figures, posts and calendar entries
              are sample data. No social accounts are connected and nothing
              is published.
            </>
          ) : agentSection ? (
            <>
              <strong>Drafts only.</strong> Every result needs human review.
              Nothing is published or sent. Demo results are placeholders.
            </>
          ) : showExecutive ? (
            <>
              <strong>Preview.</strong> The assessment server is not
              connected. The sample report uses fictional data, and
              approvals are not saved.
            </>
          ) : (
            <>
              <strong>Live workflows are not configured.</strong> No
              synthetic results are shown. Marketing and Executive require
              approved client data and product workflows before they can
              create real assessments, content, campaigns, or reports.
            </>
          )}
        </aside>

        {!isMarketing &&
          productId !== "operation-one" &&
          section.availability === "not-configured" && (
            <p className="notice" role="status">
              <strong>Setup required.</strong> {section.description}
            </p>
          )}

        {isMarketingHub && <MarketingDashboard />}

        {agentSection && (
          <MarketingAgents
            key={section.id}
            only={agentSection.only}
          />
        )}

        {showExecutive && <ExecutiveAdvisors />}

        {productId === "operation-one" ? (
          <OperationOneWorkflows sectionId={section.id} />
        ) : section.id === "overview" ? (
          <ModuleOverview productId={productId} />
        ) : !agentSection && !showExecutive ? (
          <p className="notice" role="status">
            This section has no live tenant-backed workflow yet. No sample
            records or results are displayed.
          </p>
        ) : null}

        {section.id === "overview" && (
          <div id="plans">
            <ProductMembershipPlans
              productId={productId}
              productName={product.name}
            />
          </div>
        )}
      </main>
    </div>
  );
}

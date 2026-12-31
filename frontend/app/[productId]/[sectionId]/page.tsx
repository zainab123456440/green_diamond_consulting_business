import { notFound } from "next/navigation";

import ProductWorkspace from "../../../components/product-workspace";
import { PRODUCTS } from "../../../lib/contracts";
import { getModuleSection } from "../../../lib/module-navigation";

export default async function ProductSectionPage({
  params,
}: {
  params: Promise<{ productId: string; sectionId: string }>;
}) {
  const { productId, sectionId } = await params;
  const product = PRODUCTS.find((item) => item.id === productId);
  if (!product || !getModuleSection(product.id, sectionId)) notFound();
  return <ProductWorkspace productId={product.id} sectionId={sectionId} />;
}

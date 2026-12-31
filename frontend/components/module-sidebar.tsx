"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { ProductId } from "../lib/contracts";
import { MODULE_SECTIONS } from "../lib/module-navigation";

export default function ModuleSidebar({
  productId,
  productName,
}: {
  productId: ProductId;
  productName: string;
}) {
  const pathname = usePathname();
  const basePath = `/${productId}`;

  return (
    <nav className="module-sidebar" aria-label={`${productName} sections`}>
      <p className="module-sidebar-title">{productName}</p>
      {MODULE_SECTIONS[productId].map((section) => {
        const href = section.id === "overview" ? basePath : `${basePath}/${section.id}`;
        const active = pathname === href;
        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={`module-sidebar-link${active ? " active" : ""}`}
            href={href}
            key={section.id}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}

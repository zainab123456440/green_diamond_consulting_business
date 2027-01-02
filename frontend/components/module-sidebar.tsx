"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { ProductId } from "../lib/contracts";
import { MODULE_SECTIONS } from "../lib/module-navigation";

const ICONS: Record<string, string> = {
  overview: "M3 11l9-8 9 8M5 10v10h14V10",
  agents: "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M17 4a4 4 0 010 7M18 15a6 6 0 014 6",
  tasks: "M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01",
  approvals: "M4 12l5 5L20 6",
  documentation: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7",
};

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
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d={ICONS[section.id] ?? ICONS.documentation} />
            </svg>
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { PRODUCTS } from "../lib/contracts";

export default function ProductNavigation({
  email,
  onSignOut,
}: {
  email: string;
  onSignOut: () => Promise<void>;
}) {
  const pathname = usePathname();
  const insideProduct = PRODUCTS.some(
    (product) => pathname === `/${product.id}` || pathname.startsWith(`/${product.id}/`),
  );

  return (
    <nav className="product-navigation" aria-label="Product navigation">
      <Link className="navigation-brand" href="/">Green Diamond</Link>
      {insideProduct ? (
        <Link className="navigation-links" href="/">Back to products</Link>
      ) : (
        <div className="navigation-links">
          {PRODUCTS.map((product) => (
            <Link href={`/${product.id}`} key={product.id}>{product.name}</Link>
          ))}
          <Link href="/entitlements">Tiers · unconfigured</Link>
        </div>
      )}
      <div className="account-controls">
        <span>{email}</span>
        <button className="nav-signout" onClick={onSignOut} type="button">Sign out</button>
      </div>
    </nav>
  );
}

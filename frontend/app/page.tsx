import ProductCatalog from "../components/product-catalog";

export default function Home() {
  return (
    <main className="shell home">
      <header className="masthead">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">GD</div>
          <span>Green Diamond</span>
        </div>
        <h1>Your work, <em>in one place.</em></h1>
        <p className="lede">
          Marketing, Executive and Operation One, each with its own overview and navigation.
        </p>
        <a className="cta" href="#products">Explore modules →</a>
      </header>

      <section id="products" aria-labelledby="products-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PRODUCT MODULES</p>
            <h2 id="products-heading">Choose your workspace</h2>
          </div>
        </div>
        <ProductCatalog />
      </section>
    </main>
  );
}
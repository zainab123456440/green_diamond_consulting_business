import DiamondHome from "../components/home/diamond-home";
import { PRODUCTS } from "../lib/contracts";

export default function Home() {
  return <DiamondHome productIds={PRODUCTS.map((product) => product.id)} />;
}
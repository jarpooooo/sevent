import type { Metadata } from "next";
import { pageMeta } from "../../../lib/seo";
import ProdukView from "../../../features/produk/ProdukView";

export const metadata: Metadata = pageMeta("/produk", "Produk | Kainara", "Produk olahan sisa kain dari UMKM penjahit di Kainara.");

export default function Page() {
  return (
    <main>
      <ProdukView />
    </main>
  );
}

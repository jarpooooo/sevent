import type { Metadata } from "next";
import ProdukView from "../../../features/produk/ProdukView";

export const metadata: Metadata = {
  title: "Produk | Kainara",
  description: "Produk olahan sisa kain dari UMKM penjahit di Kainara.",
};

export default function Page() {
  return (
    <main>
      <ProdukView />
    </main>
  );
}

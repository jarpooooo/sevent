import type { Metadata } from "next";
import ProdukSayaView from "../../../../features/usaha/ProdukSayaView";

export const metadata: Metadata = {
  title: "Produk | Kainara",
  description: "Kelola produk dan pesanan masuk.",
};

export default function Page() {
  return (
    <main>
      <ProdukSayaView />
    </main>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import ProdukSayaView from "../../../../features/usaha/ProdukSayaView";

export const metadata: Metadata = {
  title: "Produk | Kainara",
  description: "Kelola produk dan pesanan masuk.",
};

export default function Page() {
  return (
    <main>
      <Suspense>
        <ProdukSayaView />
      </Suspense>
    </main>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import ProdukCheckoutView from "../../../../features/produk/ProdukCheckoutView";

export const metadata: Metadata = {
  title: "Checkout produk | Kainara",
  description: "Pilih cara terima, cek rincian, lalu lanjut bayar produk UMKM.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<div className="min-h-svh" />}>
        <ProdukCheckoutView />
      </Suspense>
    </main>
  );
}

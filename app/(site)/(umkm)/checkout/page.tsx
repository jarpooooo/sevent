import type { Metadata } from "next";
import { Suspense } from "react";
import CheckoutView from "../../../features/umkm/pesanan/CheckoutView";

export const metadata: Metadata = {
  title: "Checkout | Kainara",
  description: "Pilih cara terima dan cek rincian pembayaran lotmu. Pembayaran adalah simulasi.",
};

export default function CheckoutPage() {
  return (
    <main>
      <Suspense fallback={<div className="min-h-svh" />}>
        <CheckoutView />
      </Suspense>
    </main>
  );
}

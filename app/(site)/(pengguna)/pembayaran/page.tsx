import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../components/ui/Skeleton";
import PembayaranView from "../../../features/bayar/PembayaranView";

export const metadata: Metadata = {
  title: "Pembayaran | Kainara",
  description: "Bayar tiket workshop atau pesanan produk lewat Midtrans: virtual account, QRIS, atau e-wallet.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <PembayaranView />
      </Suspense>
    </main>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../components/ui/Skeleton";
import BayarView from "../../../../features/umkm/pesanan/BayarView";

export const metadata: Metadata = {
  title: "Pesanan | Kainara",
  description: "Bayar pesanan lot lewat Midtrans: virtual account, QRIS, atau e-wallet.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <BayarView />
      </Suspense>
    </main>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../components/ui/Skeleton";
import BerhasilView from "../../../../features/umkm/pesanan/BerhasilView";

export const metadata: Metadata = {
  title: "Pesanan | Kainara",
  description: "Pembayaran lewat Midtrans tercatat.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <BerhasilView />
      </Suspense>
    </main>
  );
}

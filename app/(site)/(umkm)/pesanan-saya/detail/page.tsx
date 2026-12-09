import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../components/ui/Skeleton";
import DetailPesananView from "../../../../features/umkm/pesanan/DetailPesananView";

export const metadata: Metadata = {
  title: "Detail pesanan | Kainara",
  description: "Perjalanan pesanan, pengiriman, dan komplain.",
};

export default function DetailPesananPage() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <DetailPesananView />
      </Suspense>
    </main>
  );
}

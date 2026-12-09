import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../components/ui/Skeleton";
import ProdukDetailView from "../../../../features/produk/ProdukDetailView";

export const metadata: Metadata = {
  title: "Detail produk | Kainara",
  description: "Detail dan pembelian produk UMKM.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <ProdukDetailView />
      </Suspense>
    </main>
  );
}

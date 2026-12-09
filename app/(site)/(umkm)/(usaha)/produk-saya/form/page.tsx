import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../../components/ui/Skeleton";
import ProdukFormView from "../../../../../features/usaha/ProdukFormView";

export const metadata: Metadata = {
  title: "Tambah produk | Kainara",
  description: "Tambah atau ubah produk UMKM.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <ProdukFormView />
      </Suspense>
    </main>
  );
}

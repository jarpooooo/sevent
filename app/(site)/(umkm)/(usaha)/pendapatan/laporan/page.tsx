import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../../components/ui/Skeleton";
import LaporanView from "../../../../../features/usaha/LaporanView";

export const metadata: Metadata = {
  title: "Laporan penghasilan | Kainara",
  description: "Laporan penghasilan workshop dan produk dengan komisi 5%.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <LaporanView />
      </Suspense>
    </main>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../components/ui/Skeleton";
import PendapatanView from "../../../../features/usaha/PendapatanView";

export const metadata: Metadata = {
  title: "Pendapatan | Kainara",
  description: "Omzet, transaksi berhasil, dan riwayat penjualan workshop dan produk.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <PendapatanView />
      </Suspense>
    </main>
  );
}

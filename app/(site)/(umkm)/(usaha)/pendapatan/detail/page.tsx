import type { Metadata } from "next";
import { Suspense } from "react";
import PendapatanDetailView from "../../../../../features/usaha/PendapatanDetailView";

export const metadata: Metadata = {
  title: "Detail pendapatan | Kainara",
  description: "Rincian transaksi dan invoice.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={null}>
        <PendapatanDetailView />
      </Suspense>
    </main>
  );
}

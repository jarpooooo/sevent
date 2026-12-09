import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../components/ui/Skeleton";
import LotSayaView from "../../../features/pabrik/LotSayaView";

export const metadata: Metadata = {
  title: "Lot saya | Kainara",
  description: "Kelola lot sisa produksi pabrikmu dan balas ulasan UMKM.",
};

export default function LotSayaPage() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <LotSayaView />
      </Suspense>
    </main>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import EximLotView from "../../../../features/exim/EximLotView";

export const metadata: Metadata = {
  title: "Periksa lot | Kainara",
  description: "Pemeriksaan EXIM satu lot sebelum tayang di katalog UMKM.",
};

export default function EximLotPage() {
  return (
    <main>
      <Suspense>
        <EximLotView />
      </Suspense>
    </main>
  );
}

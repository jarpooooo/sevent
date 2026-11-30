import type { Metadata } from "next";
import { Suspense } from "react";
import LihatLot from "../../../../features/umkm/katalog/LihatLot";

export const metadata: Metadata = {
  title: "Detail lot | Kainara",
  description: "Detail lot sisa produksi tekstil dari pabrik.",
  robots: { index: false },
};

/** Detail lot untuk mode Firebase: lot dibaca dari Firestore di klien, jadi alamatnya berparameter (?s=slug). */
export default function LihatPage() {
  return (
    <main>
      <Suspense fallback={<div className="min-h-svh" />}>
        <LihatLot />
      </Suspense>
    </main>
  );
}

import type { Metadata } from "next";
import { pageMeta } from "../../../lib/seo";
import KontakView from "../../../features/publik/kontak/KontakView";

export const metadata: Metadata = pageMeta(
  "/kontak",
  "Kontak | Kainara",
  "Tulis ke kami: UMKM yang cari bahan atau kelola usaha, pabrik yang punya sisa kain, atau masyarakat umum.",
);

export default function KontakPage() {
  return (
    <main>
      <KontakView />
    </main>
  );
}

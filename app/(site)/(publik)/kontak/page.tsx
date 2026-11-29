import type { Metadata } from "next";
import { pageMeta } from "../../../lib/seo";
import KontakView from "../../../features/publik/kontak/KontakView";

export const metadata: Metadata = pageMeta("/kontak", "Kontak | Kainara", "Tulis ke kami: penjahit yang cari bahan, pabrik yang punya sisa produksi, atau peserta workshop.");

export default function KontakPage() {
  return (
    <main>
      <KontakView />
    </main>
  );
}

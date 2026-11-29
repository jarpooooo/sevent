import type { Metadata } from "next";
import KontakView from "../../../features/publik/kontak/KontakView";

export const metadata: Metadata = {
  title: "Kontak | Kainara",
  description: "Tulis ke kami: penjahit yang cari bahan, pabrik yang punya sisa produksi, atau peserta workshop.",
};

export default function KontakPage() {
  return (
    <main>
      <KontakView />
    </main>
  );
}

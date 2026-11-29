import type { Metadata } from "next";
import { pageMeta } from "../../../lib/seo";
import AlurKerja from "../../../features/publik/alur-kerja/AlurKerja";

export const metadata: Metadata = pageMeta(
  "/alur-kerja",
  "Alur kerja | Kainara",
  "Alur kerja Pabrik, UMKM, Pengguna, dan Admin di Kainara dari sisa kain sampai menjadi workshop dan produk jadi.",
);

export default function AlurKerjaPage() {
  return (
    <main>
      <AlurKerja />
    </main>
  );
}

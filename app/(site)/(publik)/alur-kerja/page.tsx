import type { Metadata } from "next";
import { pageMeta } from "../../../lib/seo";
import AlurKerja from "../../../features/publik/alur-kerja/AlurKerja";

export const metadata: Metadata = pageMeta("/alur-kerja", "Alur kerja | Kainara", "Alur UMKM penjahit dan pabrik di Kainara, dari daftar sampai bahan tiba.");

export default function AlurKerjaPage() {
  return (
    <main>
      <AlurKerja />
    </main>
  );
}

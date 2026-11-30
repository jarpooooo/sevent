import type { Metadata } from "next";
import TentangView from "../../../features/publik/tentang/TentangView";
import { pageMeta } from "../../../lib/seo";

export const metadata: Metadata = pageMeta(
  "/tentang",
  "Tentang Kainara | Riset lapangan bersama Rumah Tukik Yogyakarta",
  "Kainara berawal dari kunjungan lapangan ke Ibu Yenny Christin di Tukik Eco Learning Space, Yogyakarta. Halaman ini menceritakan temuannya dan peran pabrik, UMKM, serta masyarakat.",
);

export default function TentangPage() {
  return (
    <main>
      <TentangView />
    </main>
  );
}

import type { Metadata } from "next";
import TentangView from "../../../features/publik/tentang/TentangView";
import { pageMeta } from "../../../lib/seo";

export const metadata: Metadata = pageMeta(
  "/tentang",
  "Tentang Kainara | Riset lapangan bersama Rumah Tukik Yogyakarta",
  "Kisah di balik Kainara dari kunjungan lapangan bersama Ibu Yenny Christin di Tukik Eco Learning Space, Yogyakarta, hingga rantai hulu ke hilir untuk pabrik, UMKM, dan masyarakat.",
);

export default function TentangPage() {
  return (
    <main>
      <TentangView />
    </main>
  );
}

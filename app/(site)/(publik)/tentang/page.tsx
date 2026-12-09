import type { Metadata } from "next";
import TentangView from "../../../features/publik/tentang/TentangView";
import JsonLd from "../../../components/seo/JsonLd";
import { pageLd, pageMeta } from "../../../lib/seo";

const TITLE = "Tentang Kainara | Riset lapangan di Yogyakarta";
const DESC =
  "Kainara berawal dari kunjungan lapangan ke Ibu Yenny Christin di Tukik Eco Learning Space, Yogyakarta. Halaman ini menceritakan temuannya dan peran pabrik, UMKM, serta masyarakat.";

export const metadata: Metadata = pageMeta(
  "/tentang",
  TITLE,
  DESC,
);

export default function TentangPage() {
  return (
    <main>
      <JsonLd data={pageLd("AboutPage", "/tentang", TITLE, DESC, { name: "Tentang" })} />
      <TentangView />
    </main>
  );
}

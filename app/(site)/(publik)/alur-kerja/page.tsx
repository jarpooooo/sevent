import type { Metadata } from "next";
import JsonLd from "../../../components/seo/JsonLd";
import { pageLd, pageMeta } from "../../../lib/seo";
import AlurKerja from "../../../features/publik/alur-kerja/AlurKerja";

const TITLE = "Alur kerja pabrik, UMKM, dan pengguna | Kainara";
const DESC = "Alur kerja Pabrik, UMKM, Pengguna, dan Admin di Kainara dari sisa kain sampai menjadi workshop dan produk jadi.";

export const metadata: Metadata = pageMeta("/alur-kerja", TITLE, DESC);

export default function AlurKerjaPage() {
  return (
    <main>
      <JsonLd data={pageLd("WebPage", "/alur-kerja", TITLE, DESC, { name: "Alur kerja" })} />
      <AlurKerja />
    </main>
  );
}

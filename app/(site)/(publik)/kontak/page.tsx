import type { Metadata } from "next";
import JsonLd from "../../../components/seo/JsonLd";
import { pageLd, pageMeta } from "../../../lib/seo";
import KontakView from "../../../features/publik/kontak/KontakView";

const TITLE = "Kontak Kainara | Tulis ke tim kami";
const DESC = "Tulis ke kami: UMKM yang cari bahan atau kelola usaha, pabrik yang punya sisa kain, atau masyarakat umum. Kami balas lewat email atau WhatsApp.";

export const metadata: Metadata = pageMeta("/kontak", TITLE, DESC);

export default function KontakPage() {
  return (
    <main>
      <JsonLd data={pageLd("ContactPage", "/kontak", TITLE, DESC, { name: "Kontak" })} />
      <KontakView />
    </main>
  );
}

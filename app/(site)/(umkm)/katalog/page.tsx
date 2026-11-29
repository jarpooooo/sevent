import type { Metadata } from "next";
import { pageMeta } from "../../../lib/seo";
import KatalogView from "../../../features/umkm/katalog/KatalogView";
import { getLots } from "../../../lib/data/lots";

export const metadata: Metadata = pageMeta("/katalog", "Katalog lot | Kainara", "Lihat lot sisa produksi tekstil dari pabrik: harga tetap regional (Grade A dan B) serta Material Connect gratis Rp0 (Grade C, D, dan E).");

export default async function KatalogPage() {
  // Data lot dibaca di server (ber-cache) dan dikirim sebagai props; bundel klien tidak memuat data contoh.
  const lots = await getLots();
  return (
    <main>
        <KatalogView lots={lots} />
    </main>
  );
}

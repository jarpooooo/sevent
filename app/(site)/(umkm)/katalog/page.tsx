import type { Metadata } from "next";
import { pageMeta } from "../../../lib/seo";
import KatalogView from "../../../features/umkm/katalog/KatalogView";

export const metadata: Metadata = pageMeta("/katalog", "Katalog lot | Kainara", "Lihat lot sisa produksi tekstil dari pabrik: bahan pilihan (Grade A dan B) serta perca gratis Rp0 (Grade C, D, dan E).");

export default function KatalogPage() {
  return (
    <main>
      <KatalogView />
    </main>
  );
}

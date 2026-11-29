import type { Metadata } from "next";
import { pageMeta } from "../../../lib/seo";
import WorkshopView from "../../../features/workshop/WorkshopView";

export const metadata: Metadata = pageMeta("/workshop", "Workshop | Kainara", "Workshop offline dari UMKM: menjahit, patchwork, dan mengolah perca. Beli tiket dan dapatkan receipt.");

export default function Page() {
  return (
    <main>
      <WorkshopView />
    </main>
  );
}

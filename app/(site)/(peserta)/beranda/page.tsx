import type { Metadata } from "next";
import { pageMeta } from "../../../lib/seo";
import BerandaView from "../../../features/workshop/BerandaView";

export const metadata: Metadata = pageMeta("/beranda", "Beranda | Kainara", "Workshop offline dari UMKM penjahit di Kainara.");

export default function Page() {
  return (
    <main>
      <BerandaView />
    </main>
  );
}

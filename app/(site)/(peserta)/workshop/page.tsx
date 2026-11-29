import type { Metadata } from "next";
import WorkshopView from "../../../features/workshop/WorkshopView";

export const metadata: Metadata = {
  title: "Workshop | Kainara",
  description: "Workshop offline dari UMKM: menjahit, patchwork, dan mengolah perca. Beli tiket dan dapatkan receipt.",
};

export default function Page() {
  return (
    <main>
      <WorkshopView />
    </main>
  );
}

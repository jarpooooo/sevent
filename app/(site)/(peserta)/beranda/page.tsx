import type { Metadata } from "next";
import BerandaView from "../../../features/workshop/BerandaView";

export const metadata: Metadata = {
  title: "Beranda | Kainara",
  description: "Workshop offline dari UMKM penjahit di Kainara.",
};

export default function Page() {
  return (
    <main>
      <BerandaView />
    </main>
  );
}

import type { Metadata } from "next";
import KelolaWorkshopView from "../../../features/workshop/KelolaWorkshopView";

export const metadata: Metadata = {
  title: "Workshop | Kainara",
  description: "Kelola workshop offline milik UMKM.",
};

export default function Page() {
  return (
    <main>
      <KelolaWorkshopView />
    </main>
  );
}

import type { Metadata } from "next";
import PesanView from "../../../features/admin/PesanView";

export const metadata: Metadata = { title: "Pesan | Admin Kainara", description: "Pesan dari halaman Kontak dan formulir kabar." };

export default function Page() {
  return <PesanView />;
}

import type { Metadata } from "next";
import { ListPengguna } from "../../../features/admin/ListViews";

export const metadata: Metadata = {
  title: "Pengguna | Admin Kainara",
  description: "Daftar akun Pengguna (masyarakat umum) di dashboard admin Kainara.",
};

export default function Page() {
  return <ListPengguna />;
}

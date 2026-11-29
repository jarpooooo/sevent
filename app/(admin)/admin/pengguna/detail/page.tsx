import type { Metadata } from "next";
import { Suspense } from "react";
import { DetailPengguna } from "../../../../features/admin/Details";

export const metadata: Metadata = {
  title: "Detail pengguna | Admin Kainara",
  description: "Detail akun Pengguna dan riwayat transaksi di dashboard admin Kainara. Demo, data contoh.",
};

export default function Page() {
  return (
    <Suspense>
      <DetailPengguna />
    </Suspense>
  );
}

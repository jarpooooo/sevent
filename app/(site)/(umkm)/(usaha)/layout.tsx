import type { Metadata } from "next";
import RoleGuard from "../../../features/auth/RoleGuard";

/** Usaha saya (UMKM penjual): pendapatan, workshop, produk. Tamu dialihkan ke halaman masuk, peran lain ke halaman kerjanya. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGuard mode="umkm">{children}</RoleGuard>;
}

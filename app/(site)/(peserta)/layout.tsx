import type { Metadata } from "next";
import RoleGuard from "../../features/auth/RoleGuard";

/** Area Pengguna (masyarakat umum): beranda pengguna, katalog workshop, dan produk UMKM. Khusus setelah masuk sebagai Pengguna. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGuard mode="pengguna">{children}</RoleGuard>;
}

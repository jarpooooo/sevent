import type { Metadata } from "next";
import RoleGuard from "../../features/auth/RoleGuard";

/** Area UMKM: katalog bahan, checkout, pesanan, workshop, produk, dan pendapatan. Khusus setelah masuk sebagai UMKM. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGuard mode="umkm">{children}</RoleGuard>;
}

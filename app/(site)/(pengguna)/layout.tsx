import type { Metadata } from "next";
import RoleGuard from "../../features/auth/RoleGuard";

/** Area Pengguna: tiket, receipt, verifikasi akun. Tamu dialihkan ke halaman masuk. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGuard mode="pengguna">{children}</RoleGuard>;
}

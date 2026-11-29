import RoleGuard from "../../features/auth/RoleGuard";

/** Area peserta: beranda dan katalog workshop. Terbuka untuk tamu dan Pengguna; peran lain dialihkan ke halaman kerjanya. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGuard mode="tamu-pengguna">{children}</RoleGuard>;
}

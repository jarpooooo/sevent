import type { Role } from "../../features/auth/session";

// Menu mengikuti peran. Tamu hanya melihat halaman publik; tiap peran hanya melihat ruang kerjanya.
export type NavLink = { href: string; label: string; /** awalan lain yang ikut menandai menu ini aktif */ also?: string[] };

const GUEST_LINKS: NavLink[] = [
  { href: "/", label: "Beranda" },
  { href: "/tentang", label: "Tentang" },
  { href: "/alur-kerja", label: "Alur kerja" },
  { href: "/kontak", label: "Kontak" },
];
const UMKM_LINKS: NavLink[] = [
  { href: "/katalog", label: "Katalog" },
  { href: "/pesanan-saya", label: "Pesanan saya" },
  { href: "/pendapatan", label: "Pendapatan" },
  { href: "/kelola-workshop", label: "Workshop" },
  { href: "/produk-saya", label: "Produk" },
];
const PENGGUNA_LINKS: NavLink[] = [
  { href: "/beranda", label: "Beranda" },
  { href: "/workshop", label: "Workshop" },
  { href: "/produk", label: "Produk" },
  { href: "/pembelian", label: "Pembelian saya", also: ["/workshop-saya", "/pembayaran"] },
];
const PABRIK_LINKS: NavLink[] = [
  { href: "/lot-saya", label: "Lot saya" },
  { href: "/pesanan-masuk", label: "Pesanan masuk" },
  { href: "/pemeriksaan-exim", label: "Pemeriksaan EXIM" },
  { href: "/pendapatan-pabrik", label: "Pendapatan pabrik" },
];

const ADMIN_LINKS: NavLink[] = [
  { href: "/admin", label: "Panel admin" },
];


/** Tautan menurut peran: dipakai Navbar dan footer supaya keduanya selalu sama. Tamu memakai tautan publik. */
export const linksFor = (role: Role | null | undefined): NavLink[] =>
  role === "pabrik" ? PABRIK_LINKS : role === "admin" ? ADMIN_LINKS : role === "pengguna" ? PENGGUNA_LINKS : role === "umkm" ? UMKM_LINKS : GUEST_LINKS;

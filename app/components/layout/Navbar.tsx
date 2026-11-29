"use client";

import { AnimatePresence, m as motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Bell } from "lucide-react";
import { usePengguna } from "../../features/auth/pengguna";
import { useMyNotifs } from "../../features/notif/store";
import { HOME_OF, logout, ROLE_LABEL, useAccount, useRole } from "../../features/auth/session";
import { KainaraWordmark } from "../brand/KainaraLogo";
import UserAvatar from "../ui/UserAvatar";

// Menu mengikuti peran. Tamu melihat menu UMKM plus Workshop; pabrik dan Pengguna mendapat menunya sendiri.
type NavLink = { href: string; label: string; /** awalan lain yang ikut menandai menu ini aktif */ also?: string[] };

const UMKM_LINKS: NavLink[] = [
  { href: "/", label: "Beranda" },
  { href: "/katalog", label: "Katalog" },
  { href: "/pesanan-saya", label: "Pesanan saya" },
  { href: "/pendapatan", label: "Usaha saya", also: ["/kelola-workshop", "/produk-saya"] },
  { href: "/alur-kerja", label: "Alur kerja" },
  { href: "/kontak", label: "Kontak" },
];
const GUEST_LINKS: NavLink[] = [
  { href: "/", label: "Beranda" },
  { href: "/katalog", label: "Katalog" },
  { href: "/pesanan-saya", label: "Pesanan saya" },
  { href: "/workshop", label: "Workshop" },
  { href: "/produk", label: "Produk" },
  { href: "/alur-kerja", label: "Alur kerja" },
  { href: "/kontak", label: "Kontak" },
];
const PENGGUNA_LINKS: NavLink[] = [
  { href: "/beranda", label: "Beranda" },
  { href: "/workshop", label: "Workshop" },
  { href: "/produk", label: "Produk" },
  { href: "/kontak", label: "Kontak" },
];
const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
const PABRIK_LINKS: NavLink[] = [
  { href: "/lot-saya", label: "Lot saya" },
  { href: "/pesanan-masuk", label: "Pesanan masuk" },
  { href: "/pemeriksaan-exim", label: "Pemeriksaan EXIM" },
  { href: "/tagihan-komisi", label: "Tagihan komisi" },
  { href: "/kontak", label: "Kontak" },
];

const ADMIN_LINKS: NavLink[] = [
  { href: "/admin", label: "Panel admin" },
  { href: "/kontak", label: "Kontak" },
];

const EASE = [0.16, 1, 0.3, 1] as const;

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const role = useRole();
  const links =
    role === "pabrik" ? PABRIK_LINKS : role === "admin" ? ADMIN_LINKS : role === "pengguna" ? PENGGUNA_LINKS : role === "umkm" ? UMKM_LINKS : GUEST_LINKS;
  const account = useAccount();
  const pengguna = usePengguna();
  const unread = useMyNotifs().filter((n) => !n.read).length;
  const router = useRouter();
  const signOut = () => {
    logout();
    router.push("/");
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-surface print:hidden">
      <nav
        aria-label="Navigasi utama"
        className="mx-auto grid h-[72px] max-w-[1440px] grid-cols-[1fr_auto] items-center px-4 md:px-10 lg:grid-cols-[1fr_auto_1fr]"
      >
        <Link href={role === "pengguna" ? HOME_OF.pengguna : "/"} className="flex w-fit items-center py-1" aria-label="Kainara, ke beranda">
          <KainaraWordmark className="h-[26px] w-auto" />
        </Link>

        <ul className="hidden gap-6 text-[14px] font-medium lg:flex xl:gap-8">
          {links.map((l) => {
            // Halaman turunan (/katalog/xxx, /workshop/detail) tetap menandai menunya; /workshop-saya bukan /workshop
            const current = l.href === "/" ? pathname === "/" : under(pathname, l.href) || !!l.also?.some((a) => under(pathname, a));
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={current ? "page" : undefined}
                  className={`relative block pb-1 transition-opacity hover:opacity-60 ${current ? "font-semibold" : ""}`}
                >
                  {l.label}
                  {current && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-brand"
                      transition={{ type: "spring", stiffness: 380, damping: 34 }}
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center justify-end gap-2">
          {role === "pengguna" && (
            <>
              <Link
                href="/pembelian"
                aria-current={["/pembelian", "/workshop-saya", "/pembayaran"].some((a) => under(pathname, a)) ? "page" : undefined}
                className="hidden whitespace-nowrap rounded-[2px] px-3 py-2 text-[13px] font-medium transition-colors hover:bg-brand-soft aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand lg:block"
              >
                Pembelian saya
              </Link>
              {pengguna && !pengguna.verifiedAt && (
                <Link
                  href="/verifikasi"
                  className="hidden whitespace-nowrap rounded-full bg-warn-soft px-2.5 py-[3px] text-[12px] font-medium leading-[15px] text-text md:block"
                >
                  Belum terverifikasi
                </Link>
              )}
            </>
          )}
          {account && unread > 0 && (
            <Link
              href="/profil#notifikasi"
              aria-label={`${unread} notifikasi baru`}
              className="relative grid size-10 place-items-center rounded-[2px] transition-colors hover:bg-brand-soft"
            >
              <Bell aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
              <span aria-hidden="true" className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold leading-4 text-text tabular-nums">
                {unread > 9 ? "9+" : unread}
              </span>
            </Link>
          )}
          {account ? (
            <Link
              href="/profil"
              aria-label={`Profil: ${account.name}, ${account.kind}`}
              className="flex items-center gap-2.5 rounded-full py-1 pr-1 lg:pr-3"
            >
              <UserAvatar
                photoURL={account.photoURL}
                initials={account.initials}
                sizeClass="size-9"
                textClass="text-[13px]"
              />
              <span className="hidden whitespace-nowrap text-[13px] font-medium lg:block">{account.name}</span>
              <span
                className={`hidden rounded-full px-2.5 py-[3px] text-[12px] font-medium leading-[15px] lg:block ${
                  role === "pengguna"
                    ? pengguna?.verifiedAt
                      ? "bg-brand-soft text-brand"
                      : "border border-line text-text-muted"
                    : role && role !== "umkm"
                      ? "bg-warn-soft text-text"
                      : "bg-brand-soft text-brand"
                }`}
              >
                {role === "pengguna" && pengguna?.verifiedAt ? "Terverifikasi" : role ? ROLE_LABEL[role] : "UMKM"}
              </span>
            </Link>
          ) : null}
          {account && role === "pengguna" ? (
            <button
              type="button"
              onClick={signOut}
              className="hidden rounded-[2px] border border-border-strong px-3 py-2 text-[13px] font-medium transition-colors hover:bg-brand-soft lg:block"
            >
              Keluar
            </button>
          ) : account ? null : (
            <motion.div whileTap={{ scale: 0.96 }}>
              <Link
                href="/masuk"
                className="block rounded-[2px] bg-brand px-5 py-3 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
              >
                Masuk
              </Link>
            </motion.div>
          )}
          <button
            type="button"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
            aria-controls="menu-mobile"
            onClick={() => setOpen((v) => !v)}
            className="relative size-11 rounded-[2px] bg-brand lg:hidden"
          >
            <motion.span
              className="absolute left-[13px] top-[21px] h-[2px] w-[18px] bg-card"
              initial={false}
              animate={{ y: open ? 0 : -5, rotate: open ? 45 : 0 }}
              transition={{ duration: 0.3, ease: EASE }}
            />
            <motion.span
              className="absolute left-[13px] top-[21px] h-[2px] w-[18px] bg-card"
              initial={false}
              animate={{ y: open ? 0 : 5, rotate: open ? -45 : 0 }}
              transition={{ duration: 0.3, ease: EASE }}
            />
          </button>
        </div>
      </nav>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="menu-mobile"
            key="menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0, transition: { duration: 0.2 } }}
            transition={{ duration: 0.35, ease: EASE }}
            className="overflow-hidden border-t border-border bg-surface lg:hidden"
          >
            <div className="px-4 pb-5 pt-3">
              <ul className="flex flex-col text-[18px]">
                {links.map((l, i) => (
                  <motion.li
                    key={l.href}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: EASE, delay: 0.08 + i * 0.05 }}
                  >
                    <Link
                      href={l.href}
                      onClick={() => setOpen(false)}
                      className="font-display block border-b border-border py-3"
                    >
                      {l.label}
                    </Link>
                  </motion.li>
                ))}
              </ul>
              {role === "pengguna" && (
                <div className="flex flex-wrap gap-2 pt-4">
                  <Link href="/pembelian" onClick={() => setOpen(false)} className="rounded-[2px] bg-brand-soft px-4 py-2.5 text-[14px] font-medium text-brand">
                    Pembelian saya
                  </Link>
                  {pengguna && !pengguna.verifiedAt && (
                    <Link href="/verifikasi" onClick={() => setOpen(false)} className="rounded-[2px] bg-warn-soft px-4 py-2.5 text-[14px] font-medium">
                      Verifikasi akun
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      signOut();
                    }}
                    className="rounded-[2px] border border-border-strong px-4 py-2.5 text-[14px] font-medium"
                  >
                    Keluar
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

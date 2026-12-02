"use client";

import { AnimatePresence, m as motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useAkses } from "../../features/auth/akses";
import { usePengguna } from "../../features/auth/pengguna";
import { HOME_OF, logout, ROLE_LABEL, useAccount, useRole } from "../../features/auth/session";
import { KainaraWordmark } from "../brand/KainaraLogo";
import { AutoExpire } from "../../features/bayar/PayCountdown";
import NotifMenu from "./NotifMenu";
import UserAvatar from "../ui/UserAvatar";

// Menu mengikuti peran. Tamu hanya melihat halaman publik; tiap peran hanya melihat ruang kerjanya.
type NavLink = { href: string; label: string; /** awalan lain yang ikut menandai menu ini aktif */ also?: string[] };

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
const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
const PABRIK_LINKS: NavLink[] = [
  { href: "/lot-saya", label: "Lot saya" },
  { href: "/pesanan-masuk", label: "Pesanan masuk" },
  { href: "/pemeriksaan-exim", label: "Pemeriksaan EXIM" },
  { href: "/pendapatan-pabrik", label: "Pendapatan pabrik" },
];

const ADMIN_LINKS: NavLink[] = [
  { href: "/admin", label: "Panel admin" },
];

const EASE = [0.16, 1, 0.3, 1] as const;

/** Menu akun: avatar dan nama membuka daftar kecil (profil, verifikasi, keluar), supaya sisi kanan navbar tetap ringkas. */
function AccountMenu({ role, onSignOut }: { role: NonNullable<ReturnType<typeof useRole>>; onSignOut: () => void }) {
  const account = useAccount();
  const pengguna = usePengguna();
  const akses = useAkses();
  // terbuka hanya di halaman tempat ia dibuka, jadi pindah halaman menutupnya tanpa efek tambahan
  const pathname = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const setOpen = (v: boolean | ((x: boolean) => boolean)) => setOpenAt((cur) => ((typeof v === "function" ? v(cur === pathname) : v) ? pathname : null));
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  // tutup saat klik di luar, tekan Esc, atau pindah halaman
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpenAt(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!account) return null;
  const unverified = role === "pengguna" ? !!pengguna && !pengguna.verifiedAt : (role === "umkm" || role === "pabrik") && !!akses.tahan;
  const status = role === "pengguna" ? (pengguna?.verifiedAt ? "Terverifikasi" : "Email belum terverifikasi") : akses.tahan === "email" ? "Email belum terverifikasi" : akses.tahan === "admin" ? "Menunggu verifikasi admin" : ROLE_LABEL[role];
  const item = "flex w-full items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-left text-[14px] font-medium transition-colors hover:bg-brand-soft";

  return (
    <div ref={box} className="relative hidden lg:block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 transition-colors hover:bg-brand-soft"
      >
        <UserAvatar photoURL={account.photoURL} initials={account.initials} sizeClass="size-9" textClass="text-[13px]" />
        <span className="max-w-[140px] truncate text-[13px] font-medium">{account.name}</span>
        <ChevronDown aria-hidden="true" className={`size-4 text-text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} strokeWidth={1.8} />
      </button>
      {open && (
        <div id={id} role="menu" aria-label="Menu akun" className="absolute right-0 top-full z-50 mt-2 w-[260px] rounded-[2px] border border-line bg-surface p-2">
          <div className="px-3 pb-2.5 pt-2">
            <p className="truncate text-[14px] font-semibold">{account.name}</p>
            <p className={`mt-0.5 text-[13px] ${unverified ? "font-medium text-text" : "text-text-muted"}`}>{status}</p>
          </div>
          <div className="border-t border-line pt-1.5">
            <Link href="/profil" role="menuitem" className={item}>
              <UserRound aria-hidden="true" className="size-4 text-brand" strokeWidth={1.8} />
              Profil
            </Link>
            {unverified && (
              <Link href="/verifikasi" role="menuitem" className={item}>
                <ShieldCheck aria-hidden="true" className="size-4 text-brand" strokeWidth={1.8} />
                Verifikasi akun
              </Link>
            )}
            <button type="button" role="menuitem" onClick={onSignOut} className={item}>
              <LogOut aria-hidden="true" className="size-4 text-brand" strokeWidth={1.8} />
              Keluar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const role = useRole();
  const links =
    role === "pabrik" ? PABRIK_LINKS : role === "admin" ? ADMIN_LINKS : role === "pengguna" ? PENGGUNA_LINKS : role === "umkm" ? UMKM_LINKS : GUEST_LINKS;
  const account = useAccount();
  const pengguna = usePengguna();
  const akses = useAkses();
  const unverified = role === "pengguna" ? !!pengguna && !pengguna.verifiedAt : (role === "umkm" || role === "pabrik") && !!akses.tahan;
  const router = useRouter();
  const signOut = () => {
    logout();
    router.push("/");
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-surface print:hidden">
      {(role === "pengguna" || role === "umkm") && <AutoExpire />}
      <nav
        aria-label="Navigasi utama"
        className="mx-auto grid h-[72px] max-w-[1440px] grid-cols-[1fr_auto] items-center px-4 md:px-10 lg:grid-cols-[1fr_auto_1fr]"
      >
        <Link href={role ? HOME_OF[role] : "/"} className="flex w-fit items-center py-1" aria-label={role ? `Kainara, ke halaman utama ${ROLE_LABEL[role]}` : "Kainara, ke beranda"}>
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
          {account && <NotifMenu />}
          {account && role ? (
            <AccountMenu role={role} onSignOut={signOut} />
          ) : (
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
              {account && (
                <div className="flex flex-wrap gap-2 pt-4">
                  {unverified && (
                    <Link href="/verifikasi" onClick={() => setOpen(false)} className="rounded-[2px] bg-warn-soft px-4 py-2.5 text-[14px] font-medium">
                      Verifikasi akun
                    </Link>
                  )}
                  <Link href="/profil" onClick={() => setOpen(false)} className="rounded-[2px] bg-brand-soft px-4 py-2.5 text-[14px] font-medium text-brand">
                    Profil
                  </Link>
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

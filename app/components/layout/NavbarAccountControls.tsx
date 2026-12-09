"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useAkses } from "../../features/auth/akses";
import { usePengguna } from "../../features/auth/pengguna";
import { ROLE_LABEL, useAccount, type Role } from "../../features/auth/session";
import UserAvatar from "../ui/UserAvatar";

function useUnverifiedStatus(role: Role) {
  const pengguna = usePengguna();
  const akses = useAkses();
  const unverified =
    role === "pengguna"
      ? !!pengguna && !pengguna.verifiedAt
      : (role === "umkm" || role === "pabrik") && !!akses.tahan;
  const status =
    role === "pengguna"
      ? pengguna?.verifiedAt
        ? "Terverifikasi"
        : "Email belum terverifikasi"
      : akses.tahan === "email"
        ? "Email belum terverifikasi"
        : akses.tahan === "admin"
          ? "Menunggu verifikasi admin"
          : ROLE_LABEL[role];
  return { unverified, status };
}

/** Menu akun desktop: hanya dimuat saat pengguna sudah login sehingga tamu tidak mengunduh store profil/akses. */
export function AccountMenu({ role, onSignOut }: { role: Role; onSignOut: () => void }) {
  const account = useAccount();
  const { unverified, status } = useUnverifiedStatus(role);
  const pathname = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const setOpen = (v: boolean | ((x: boolean) => boolean)) =>
    setOpenAt((cur) => ((typeof v === "function" ? v(cur === pathname) : v) ? pathname : null));
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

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
  const item =
    "flex w-full items-center gap-2.5 rounded-[2px] px-3 py-2.5 text-left text-[14px] font-medium transition-colors hover:bg-brand-soft";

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
        <ChevronDown aria-hidden="true" className={`size-4 text-text-muted transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} strokeWidth={1.8} />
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

/** Tombol akun di menu mobile: hanya dipasang saat drawer mobile terbuka dan pengguna login. */
export function MobileAccountActions({
  role,
  onNavigate,
  onSignOut,
}: {
  role: Role;
  onNavigate: () => void;
  onSignOut: () => void;
}) {
  const { unverified } = useUnverifiedStatus(role);
  return (
    <div className="flex flex-wrap gap-2 pt-4">
      {unverified && (
        <Link href="/verifikasi" onClick={onNavigate} className="rounded-[2px] bg-warn-soft px-4 py-2.5 text-[14px] font-medium">
          Verifikasi akun
        </Link>
      )}
      <Link href="/profil" onClick={onNavigate} className="rounded-[2px] bg-brand-soft px-4 py-2.5 text-[14px] font-medium text-brand">
        Profil
      </Link>
      <button
        type="button"
        onClick={() => {
          onNavigate();
          onSignOut();
        }}
        className="rounded-[2px] border border-border-strong px-4 py-2.5 text-[14px] font-medium"
      >
        Keluar
      </button>
    </div>
  );
}

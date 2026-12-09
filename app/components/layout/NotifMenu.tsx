"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { accountKey, markAllRead, markRead, useMyNotifs } from "../../features/notif/store";
import { useSession } from "../../features/auth/session";

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "Baru saja" : m < 60 ? `${m} menit lalu` : m < 1440 ? `${Math.round(m / 60)} jam lalu` : `${Math.round(m / 1440)} hari lalu`;
};

/** Lonceng notifikasi: selalu tampil untuk akun yang masuk, dengan daftar terbaru dan tombol tandai terbaca. */
export default function NotifMenu() {
  const session = useSession();
  const items = useMyNotifs();
  const unread = items.filter((n) => !n.read).length;
  // terbuka hanya di halaman tempat ia dibuka, jadi pindah halaman menutupnya
  const pathname = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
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

  if (!session) return null;
  const key = accountKey(session);
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={id}
        aria-label={unread ? `Notifikasi, ${unread > 9 ? "9+" : unread} belum dibaca` : "Notifikasi"}
        onClick={() => setOpenAt(open ? null : pathname)}
        className="relative grid size-10 place-items-center rounded-[2px] transition-colors hover:bg-brand-soft"
      >
        <Bell aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold leading-4 text-text tabular-nums">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div id={id} role="region" aria-label="Notifikasi" className="absolute right-0 top-full z-50 mt-2 w-[min(360px,calc(100vw-2rem))] rounded-[2px] border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <p className="text-[14px] font-semibold">Notifikasi</p>
            <button type="button" disabled={!unread} onClick={() => key && markAllRead(key)} className="text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover disabled:cursor-not-allowed disabled:text-text-muted disabled:no-underline">
              Tandai semua terbaca
            </button>
          </div>
          <ul className="max-h-[360px] overflow-y-auto overscroll-contain border-t border-line">
            {items.length === 0 && <li className="px-4 py-6 text-[14px] text-text-muted">Belum ada notifikasi.</li>}
            {items.slice(0, 8).map((n) => {
              const body = (
                <>
                  <span aria-hidden="true" className={`mt-[7px] size-2 shrink-0 rounded-full ${n.read ? "bg-border-strong" : "bg-brand"}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[14px] leading-5 ${n.read ? "" : "font-medium"}`}>
                      {n.t}
                      {!n.read && <span className="sr-only"> (belum dibaca)</span>}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-[13px] leading-[18px] text-text-muted">{n.d}</span>
                    <span className="mt-1 block text-[12px] text-text-muted">{ago(n.at)}</span>
                  </span>
                </>
              );
              return (
                <li key={n.id} className="border-b border-line last:border-b-0">
                  {n.href ? (
                    <Link href={n.href} onClick={() => markRead(n.id)} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-brand-soft/50">
                      {body}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => markRead(n.id)} className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-brand-soft/50">
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="border-t border-line px-4 py-3">
            <Link href="/profil#notifikasi" className="text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
              Lihat semua notifikasi
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

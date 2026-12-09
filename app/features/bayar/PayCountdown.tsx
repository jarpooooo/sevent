"use client";

import { useEffect, useSyncExternalStore } from "react";
import { PAY_WINDOW_MS } from "../../lib/domain/commerce";
import { expireOrders, usePendingOrders } from "../produk/store";
import { expireTickets, usePendingTickets } from "../workshop/store";

/* ---- jam bersama: satu interval untuk semua penghitung di halaman ---- */
let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const subs = new Set<() => void>();
const subscribeClock = (cb: () => void) => {
  subs.add(cb);
  if (!timer) {
    timer = setInterval(() => {
      now = Date.now();
      subs.forEach((f) => f());
    }, 1000);
  }
  return () => {
    subs.delete(cb);
    if (!subs.size && timer) {
      clearInterval(timer);
      timer = undefined;
      now = 0;
    }
  };
};
/** Waktu sekarang (ms), diperbarui tiap detik selama ada yang berlangganan. */
export const useNow = () => useSyncExternalStore(subscribeClock, () => now || (now = Date.now()), () => 0);

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Hitung mundur batas bayar 15 menit: bar yang menyusut dan sisa waktu. Bar memakai transform (bukan lebar) supaya
 * ringan; berwarna peringatan saat tersisa kurang dari 3 menit. `kecil` untuk daftar.
 */
export default function PayCountdown({ expiresMs, kecil = false }: { expiresMs: number; kecil?: boolean }) {
  const t = useNow();
  const left = Math.max(0, expiresMs - t);
  const habis = t > 0 && left === 0;
  const sedikit = left < 3 * 60 * 1000;
  return (
    <div role="timer" aria-label={habis ? "Waktu bayar habis" : `Sisa waktu bayar ${mmss(left)}`} className={`flex flex-col ${kecil ? "gap-1.5" : "gap-2.5"}`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className={`${kecil ? "text-[12px]" : "text-[14px]"} ${habis ? "font-medium text-text" : "text-text-muted"}`}>{habis ? "Waktu bayar habis" : "Sisa waktu bayar"}</p>
        {!habis && <p className={`${kecil ? "text-[14px]" : "font-display text-[28px] leading-none tracking-[-0.02em]"} font-medium tabular-nums ${sedikit ? "text-text" : "text-brand"}`}>{mmss(left)}</p>}
      </div>
      <div aria-hidden="true" className={`${kecil ? "h-1" : "h-2"} overflow-hidden rounded-[2px] bg-brand-soft`}>
        <div
          className={`h-full origin-left motion-safe:transition-transform motion-safe:duration-1000 motion-safe:ease-linear ${sedikit ? "bg-accent" : "bg-brand"}`}
          style={{ transform: `scaleX(${Math.min(1, left / PAY_WINDOW_MS)})` }}
        />
      </div>
    </div>
  );
}

/**
 * Membatalkan pesanan produk dan tiket yang lewat 15 menit tanpa bayar, selama aplikasi terbuka di akun pembeli atau
 * UMKM penjualnya. Berjalan saat data termuat dan tiap 20 detik. Tanpa server, inilah pengganti pembatalan otomatis.
 */
export function useAutoExpire() {
  // hanya yang menunggu bayar (bukan seluruh riwayat): murah dibaca di setiap halaman
  const orders = usePendingOrders();
  const tickets = usePendingTickets();
  useEffect(() => {
    if (orders.length === 0 && tickets.length === 0) return;
    const run = () => {
      void expireOrders();
      void expireTickets();
    };
    run();
    const id = setInterval(run, 20_000);
    return () => clearInterval(id);
  }, [orders, tickets]);
}

/** Dipasang di navbar untuk akun yang punya pesanan atau tiket menunggu (Pengguna dan UMKM). */
export function AutoExpire() {
  useAutoExpire();
  return null;
}

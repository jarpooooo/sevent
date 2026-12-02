"use client";

import { useMemo, useSyncExternalStore } from "react";
import { type SessionData, useSession } from "../auth/session";
import { makeDataStore } from "../../lib/cloud/store";

/**
 * Notifikasi transaksi (mis. "Pembayaran berhasil"). Mode Firebase: koleksi `notifications`, tiap akun membaca yang
 * ditujukan kepadanya (`to` = uid). Notifikasi untuk semua Admin memakai `to: "admin"`, dibaca peran Admin saja.
 * Mode demo: localStorage. Kunci akun: uid, atau "umkm-demo" untuk UMKM demo lokal.
 */
export type Notif = { id: string; to: string; t: string; d: string; href?: string; at: string; read?: boolean };

const EMPTY: Notif[] = [];
const main = makeDataStore<Notif>({
  // 30 notifikasi terbaru saja (hemat kuota baca); yang lebih lama tidak ditampilkan di bel
  cloud: { collection: "notifications", idField: "id", scope: (s) => (s?.uid ? [["to", "==", s.uid]] : null), page: () => ({ limit: 30, orderBy: ["at", "desc"] }) },
});
// Notifikasi untuk semua Admin ("admin"): store terpisah supaya query-nya sesuai aturan Firestore.
const adminBox = makeDataStore<Notif>({
  cloud: { collection: "notifications", idField: "id", scope: (s) => (s?.role === "admin" ? [["to", "==", "admin"]] : null), page: () => ({ limit: 30, orderBy: ["at", "desc"] }) },
});
// notifikasi lama dipangkas supaya penyimpanan tidak tumbuh tanpa batas
const save = (st: typeof main, next: Notif[]) => st.write(next.slice(0, 100));
const boxOf = (to: string) => (to === "admin" ? adminBox : main);

export const accountKey = (s: SessionData | null | undefined) =>
  !s ? null : s.uid ?? (s.role === "umkm" ? "umkm-demo" : s.role);

export function notify(to: string, t: string, d: string, href?: string) {
  if (!to) return;
  const b = boxOf(to);
  save(b, [{ id: `nt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, to, t, d, href, at: new Date().toISOString() }, ...b.read()]);
}

/** Tandai semua notifikasi akun sebagai terbaca (juga yang untuk Admin bila akunnya Admin). */
export function markAllRead(to: string) {
  for (const [b, key] of [[main, to], [adminBox, "admin"]] as const) {
    if (!b.read().some((n) => n.to === key && !n.read)) continue;
    save(b, b.read().map((n) => (n.to === key ? { ...n, read: true } : n)));
  }
}

/** Tandai satu notifikasi terbaca (saat dibuka). */
export function markRead(id: string) {
  for (const b of [main, adminBox]) {
    if (b.read().some((n) => n.id === id && !n.read)) save(b, b.read().map((n) => (n.id === id ? { ...n, read: true } : n)));
  }
}

/** Notifikasi untuk akun yang sedang masuk, terbaru dulu (ditambah yang untuk Admin bila perannya Admin). */
export function useMyNotifs(): Notif[] {
  const s = useSession();
  const key = accountKey(s);
  const all = useSyncExternalStore(main.subscribe, main.read, () => EMPTY);
  const adm = useSyncExternalStore(adminBox.subscribe, adminBox.read, () => EMPTY);
  return useMemo(() => {
    if (!key) return EMPTY;
    const mine = all.filter((n) => n.to === key);
    const forAdmin = s?.role === "admin" ? adm.filter((n) => n.to === "admin") : [];
    return [...mine, ...forAdmin].sort((a, b) => b.at.localeCompare(a.at));
  }, [all, adm, key, s?.role]);
}

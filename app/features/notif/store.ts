"use client";

import { useMemo, useSyncExternalStore } from "react";
import { readSession, type SessionData, useSession } from "../auth/session";
import { commitBatch, makeDataStore } from "../../lib/cloud/store";

/**
 * Notifikasi transaksi (mis. "Pembayaran berhasil"). Mode Firebase: koleksi `notifications`, tiap akun membaca yang
 * ditujukan kepadanya (`to` = uid). Notifikasi untuk semua Admin memakai `to: "admin"`, dibaca peran Admin saja.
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

export const accountKey = (s: SessionData | null | undefined) => s?.uid ?? null;

/** Tulis notifikasi langsung ke koleksi `notifications` tanpa mencemari inbox lokal pengirim. */
export function notify(to: string, t: string, d: string, href?: string) {
  if (!to) return;
  const id = `nt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const docData: Record<string, unknown> = {
    to,
    t: t.slice(0, 120),
    d: d.slice(0, 400),
    at: new Date().toISOString(),
    ...(href ? { href } : {}),
  };
  void Promise.all([import("firebase/firestore"), import("../../lib/firebase")]).then(([fs, { firestore }]) =>
    fs.setDoc(fs.doc(firestore(), "notifications", id), docData).catch(() => undefined),
  );
}

/** Tandai semua notifikasi akun sebagai terbaca (hanya menyentuh adminBox bila akun memang Admin). */
export function markAllRead(to: string) {
  const isAdmin = readSession()?.role === "admin";
  const boxes = isAdmin ? ([[main, to], [adminBox, "admin"]] as const) : ([[main, to]] as const);
  const ops: { col: string; id: string; data: { read: true }; update: true }[] = [];
  for (const [b, key] of boxes) {
    const unread = b.read().filter((n) => n.to === key && !n.read);
    if (!unread.length) continue;
    b.local(b.read().map((n) => (n.to === key ? { ...n, read: true } : n)));
    for (const n of unread) ops.push({ col: "notifications", id: n.id, data: { read: true }, update: true });
  }
  if (ops.length) void commitBatch(ops);
}

/** Tandai satu notifikasi terbaca (saat dibuka). */
export function markRead(id: string) {
  const isAdmin = readSession()?.role === "admin";
  const boxes = isAdmin ? [main, adminBox] : [main];
  for (const b of boxes) {
    if (b.read().some((n) => n.id === id && !n.read)) {
      void b.patch(id, { read: true });
    }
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

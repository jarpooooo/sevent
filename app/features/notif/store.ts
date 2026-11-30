"use client";

import { useSyncExternalStore } from "react";
import { type SessionData, useSession } from "../auth/session";
import { makeDataStore } from "../../lib/cloud/store";

/**
 * Notifikasi transaksi (mis. "Pembayaran berhasil"), disimpan di localStorage per akun.
 * Kunci akun: uid, atau "umkm-demo" untuk UMKM demo (sama dengan pemilik workshop dan produk demo).
 */
export type Notif = { id: string; to: string; t: string; d: string; href?: string; at: string; read?: boolean };

const KEY = "kn-notif-v1";
const EMPTY: Notif[] = [];
// Mode Firebase: tiap akun hanya membaca notifikasi yang ditujukan kepadanya; siapa pun yang masuk boleh mengirim.
const { read, write, subscribe } = makeDataStore<Notif>({
  local: { key: KEY, seed: EMPTY },
  cloud: { collection: "notifications", idField: "id", scope: (s) => (s?.uid ? [["to", "==", s.uid]] : null) },
});
// notifikasi lama dipangkas supaya localStorage tidak tumbuh tanpa batas
const save = (next: Notif[]) => write(next.slice(0, 100));

export const accountKey = (s: SessionData | null | undefined) =>
  !s ? null : s.uid ?? (s.role === "umkm" ? "umkm-demo" : s.role);

export function notify(to: string, t: string, d: string, href?: string) {
  save([{ id: `nt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, to, t, d, href, at: new Date().toISOString() }, ...read()]);
}

export function markAllRead(to: string) {
  if (!read().some((n) => n.to === to && !n.read)) return;
  save(read().map((n) => (n.to === to ? { ...n, read: true } : n)));
}

/** Notifikasi untuk akun yang sedang masuk, terbaru dulu. */
export function useMyNotifs(): Notif[] {
  const key = accountKey(useSession());
  const all = useSyncExternalStore(subscribe, read, () => EMPTY);
  return key ? all.filter((n) => n.to === key) : EMPTY;
}

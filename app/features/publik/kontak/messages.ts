"use client";

import { useSyncExternalStore } from "react";
import { makeDataStore } from "../../../lib/cloud/store";

/**
 * Pesan dari halaman Kontak, disimpan di localStorage (demo, belum ada pengiriman email).
 * Pesan yang menyebut workshop tampil di halaman peserta workshop itu untuk UMKM penyelenggara.
 */
export type ContactMessage = {
  id: string;
  peran: string;
  nama: string;
  kontak: string;
  topik: string;
  pesan: string;
  workshopId?: string;
  userId?: string;
  /** mode Firebase: uid UMKM penyelenggara workshop yang disebut pesan ini */
  ownerId?: string;
  createdAt: string;
};

const KEY = "kn-pesan-v1";
const EMPTY: ContactMessage[] = [];
// Mode Firebase: pesan dikirim siapa saja (juga tanpa akun), dibaca pengirim, UMKM penyelenggara, dan Admin.
const { read, write, subscribe } = makeDataStore<ContactMessage>({
  local: { key: KEY, seed: EMPTY },
  cloud: {
    collection: "messages",
    idField: "id",
    scope: (s) => (!s?.uid ? null : s.role === "admin" ? [] : s.role === "umkm" ? [["ownerId", "==", s.uid]] : [["userId", "==", s.uid]]),
  },
});

export const useMessages = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function addMessage(m: Omit<ContactMessage, "id" | "createdAt">) {
  const msg: ContactMessage = { ...m, id: `ps-${Date.now().toString(36)}`, createdAt: new Date().toISOString() };
  write([msg, ...read()]);
  return msg;
}

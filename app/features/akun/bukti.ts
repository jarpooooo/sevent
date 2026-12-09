"use client";

import { useSyncExternalStore } from "react";
import { makeDataStore } from "../../lib/cloud/store";
import { uploadBuktiFile } from "../../lib/supabase-storage";
import { readSession } from "../auth/session";

/**
 * Berkas bukti usaha yang diunggah UMKM atau pabrik, supaya Admin bisa membukanya dari panel. Gambar diperkecil dulu;
 * berkas diunggah ke Supabase Storage (alamat acak) dan alamatnya dicatat di dokumen privat. Berkas yang terlalu besar
 * tetap tercatat namanya, tetapi isinya tidak tersimpan.
 */
/** `data` = alamat berkas di Supabase Storage, atau data URL kecil sebagai cadangan bila Supabase belum siap. */
export type Bukti = { key: string; name: string; type: "image" | "pdf"; data: string; size: number; /** pemilik berkas */ ownerId?: string };

const EMPTY: Bukti[] = [];
// Koleksi `bukti` (dokumen di bawah 1 MB). Hanya pemilik dan Admin yang membaca, jadi berkas legalitas tidak publik.
const store = makeDataStore<Bukti>({
  cloud: { collection: "bukti", idField: "key", scope: (s) => (s?.role === "admin" ? [] : s?.uid ? [["ownerId", "==", s.uid]] : null) },
});

/** Kunci berkas: id dokumen unik per pemilik (tanpa karakter "/"). */
export const buktiKey = (kind: string, name: string, ownerId?: string) =>
  ownerId ? `${ownerId}_${encodeURIComponent(`${kind}:${name}`)}` : `${kind}:${name}`;
export const useBukti = () => useSyncExternalStore(store.subscribe, store.read, () => EMPTY);

const MAX_SIDE = 1400;
const MAX_PDF_ONLINE = 5_000_000; // byte, bila diunggah ke Supabase Storage
const MAX_PDF_INLINE = 650_000; // byte, cadangan bila Supabase belum siap (disimpan di dokumen)

const toDataUrl = (blob: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });

async function shrink(file: File): Promise<string> {
  const c = document.createElement("canvas");
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      c.width = Math.max(1, Math.round(bmp.width * k));
      c.height = Math.max(1, Math.round(bmp.height * k));
      c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      return c.toDataURL("image/jpeg", 0.82);
    } catch {
      /* fallback ke elemen <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const el = new Image();
      el.onload = () => ok(el);
      el.onerror = () => no(new Error("Gagal membaca gambar."));
      el.src = url;
    });
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Simpan isi satu berkas. Mengembalikan false bila tidak bisa disimpan (terlalu besar, tipe lain, atau penyimpanan penuh). */
export async function saveBukti(kind: string, file: File): Promise<boolean> {
  try {
    const owner = readSession()?.uid;
    if (!owner) return false;
    const key = buktiKey(kind, file.name, owner);
    let item: Bukti | null = null;
    const own = owner ? { ownerId: owner } : {};
    if (file.type.startsWith("image/")) {
      const data = await shrink(file);
      // unggah ke Supabase (alamat acak, hanya tercatat di dokumen privat); cadangan: data URL di Firestore
      const url = await uploadBuktiFile(await (await fetch(data)).blob(), owner, "jpg");
      item = { key, name: file.name, type: "image", data: url ?? data, size: file.size, ...own };
    } else if (file.type === "application/pdf") {
      const url = file.size <= MAX_PDF_ONLINE ? await uploadBuktiFile(file, owner, "pdf") : null;
      if (url) item = { key, name: file.name, type: "pdf", data: url, size: file.size, ...own };
      else if (file.size <= MAX_PDF_INLINE) item = { key, name: file.name, type: "pdf", data: await toDataUrl(file), size: file.size, ...own };
    }
    if (!item || item.data.length > 950_000) return false;
    store.write([...store.read().filter((b) => b.key !== key), item]);
    return true;
  } catch {
    return false;
  }
}

export function removeBukti(kind: string, name: string) {
  const key = buktiKey(kind, name, readSession()?.uid);
  if (store.read().some((b) => b.key === key)) store.write(store.read().filter((b) => b.key !== key));
}

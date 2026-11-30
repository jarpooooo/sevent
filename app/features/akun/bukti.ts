"use client";

import { useSyncExternalStore } from "react";
import { CLOUD } from "../../lib/cloud/config";
import { makeDataStore } from "../../lib/cloud/store";
import { uploadBuktiFile } from "../../lib/supabase-storage";
import { readSession } from "../auth/session";

/**
 * Isi berkas bukti usaha yang diunggah UMKM atau pabrik, disimpan di localStorage browser ini (demo)
 * supaya Admin bisa membukanya dari panel. Gambar diperkecil dulu agar muat; PDF kecil disimpan apa adanya.
 * Berkas yang terlalu besar tetap tercatat namanya, tetapi isinya tidak tersimpan.
 */
/** `data` = data URL (mode demo, atau cadangan bila Supabase belum siap) atau alamat berkas di Supabase Storage (mode Firebase). */
export type Bukti = { key: string; name: string; type: "image" | "pdf"; data: string; size: number; /** pemilik berkas (mode Firebase) */ ownerId?: string };

const EMPTY: Bukti[] = [];
// Mode Firebase: koleksi `bukti` (dokumen di bawah 1 MB). Hanya pemilik dan Admin yang membaca, jadi berkas legalitas tidak publik.
const store = makeDataStore<Bukti>({
  local: { key: "kn-bukti-v1", seed: EMPTY },
  cloud: { collection: "bukti", idField: "key", scope: (s) => (s?.role === "admin" ? [] : s?.uid ? [["ownerId", "==", s.uid]] : null) },
});

/** Kunci berkas. Mode demo: "jenis:nama". Mode Firebase: id dokumen unik per pemilik (tanpa karakter "/"). */
export const buktiKey = (kind: string, name: string, ownerId?: string) =>
  CLOUD && ownerId ? `${ownerId}_${encodeURIComponent(`${kind}:${name}`)}` : `${kind}:${name}`;
export const useBukti = () => useSyncExternalStore(store.subscribe, store.read, () => EMPTY);

const MAX_SIDE = 1400;
const MAX_PDF = 1_200_000; // byte (mode demo, localStorage)
const MAX_PDF_ONLINE = 5_000_000; // byte, bila diunggah ke Supabase Storage

const toDataUrl = (blob: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });

async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.82);
}

/** Simpan isi satu berkas. Mengembalikan false bila tidak bisa disimpan (terlalu besar, tipe lain, atau penyimpanan penuh). */
export async function saveBukti(kind: string, file: File): Promise<boolean> {
  try {
    const owner = CLOUD ? readSession()?.uid : undefined;
    if (CLOUD && !owner) return false;
    const key = buktiKey(kind, file.name, owner);
    let item: Bukti | null = null;
    const own = owner ? { ownerId: owner } : {};
    if (file.type.startsWith("image/")) {
      const data = await shrink(file);
      // mode Firebase: unggah ke Supabase (alamat acak, hanya tercatat di dokumen privat); cadangan: data URL di Firestore
      const url = CLOUD && owner ? await uploadBuktiFile(await (await fetch(data)).blob(), owner, "jpg") : null;
      item = { key, name: file.name, type: "image", data: url ?? data, size: file.size, ...own };
    } else if (file.type === "application/pdf") {
      const url = CLOUD && owner && file.size <= MAX_PDF_ONLINE ? await uploadBuktiFile(file, owner, "pdf") : null;
      if (url) item = { key, name: file.name, type: "pdf", data: url, size: file.size, ...own };
      else if (file.size <= (CLOUD ? 650_000 : MAX_PDF)) item = { key, name: file.name, type: "pdf", data: await toDataUrl(file), size: file.size, ...own };
    }
    if (!item || item.data.length > 950_000) return false;
    store.write([...store.read().filter((b) => b.key !== key), item]);
    return true;
  } catch {
    return false;
  }
}

export function removeBukti(kind: string, name: string) {
  const key = buktiKey(kind, name, CLOUD ? readSession()?.uid : undefined);
  if (store.read().some((b) => b.key === key)) store.write(store.read().filter((b) => b.key !== key));
}

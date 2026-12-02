"use client";

/**
 * Unggah gambar ke Supabase Storage lewat REST API publik, tanpa menambah dependensi berat.
 * Database tetap di Firestore; Supabase hanya dipakai untuk penyimpanan media unggahan.
 *
 * Bila konfigurasi/bucket belum aktif atau jaringan gagal, fungsi otomatis jatuh kembali (fallback)
 * ke penyimpanan lokal browser (data URL / object URL) agar alur demo tidak pernah terputus.
 */
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "").replace(/\/(rest|storage)\/v1$/, "") ?? "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const SUPABASE_BUCKET = process.env.NEXT_PUBLIC_SUPABASE_BUCKET || "kainara-media";

export type MediaFolder = "lots" | "workshops" | "products";

export type UploadOutcome =
  | { ok: true; url: string; via: "supabase" | "local" }
  | { ok: false; error: string };

/** Batas video katalog: cukup untuk menunjukkan produk atau tumpukan kain, dan muat di batas unggah Supabase gratis. */
export const VIDEO_MAX_MB = 30;
export const VIDEO_MAX_SEC = 60;
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

const sanitizeExt = (file: File) => {
  const fromName = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (fromName && ["jpg", "jpeg", "png", "webp", "avif", "gif", "mp4", "webm", "mov"].includes(fromName)) return fromName;
  const fromMime = file.type.split("/")[1]?.toLowerCase().replace(/[^a-z0-9]/g, "");
  return fromMime || "jpg";
};

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Gagal membaca berkas gambar."));
    reader.readAsDataURL(file);
  });
}

async function trySupabaseUpload(file: File, folder: MediaFolder): Promise<string | null> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  const ext = sanitizeExt(file);
  const rand = Math.random().toString(36).slice(2, 8);
  const path = `${folder}/${Date.now()}-${rand}.${ext}`;
  const endpoint = `${SUPABASE_URL}/storage/v1/object/${encodeURIComponent(SUPABASE_BUCKET)}/${path}`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": file.type || "application/octet-stream",
      },
      body: file,
    });
    if (!res.ok) return null;
    return `${SUPABASE_URL}/storage/v1/object/public/${encodeURIComponent(SUPABASE_BUCKET)}/${path}`;
  } catch {
    return null;
  }
}

/**
 * Unggah berkas bukti usaha (KTP, NIB, dan sejenisnya). Bucket kita publik, jadi berkasnya dibuat tidak bisa ditebak:
 * nama acak 128 bit di bawah folder `bukti/<uid>/`, dan alamatnya hanya disimpan di dokumen Firestore `bukti`
 * (dibaca pemilik dan Admin saja). Bucket tidak punya policy SELECT, jadi isinya tidak bisa didaftar. Mengembalikan null
 * bila Supabase belum siap.
 */
export async function uploadBuktiFile(file: Blob, ownerId: string, ext: string): Promise<string | null> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const path = `bukti/${encodeURIComponent(ownerId)}/${rnd}.${ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin"}`;
  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${encodeURIComponent(SUPABASE_BUCKET)}/${path}`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": file.type || "application/octet-stream" },
      body: file,
    });
    if (!res.ok) return null;
    return `${SUPABASE_URL}/storage/v1/object/public/${encodeURIComponent(SUPABASE_BUCKET)}/${path}`;
  } catch {
    return null;
  }
}

export async function uploadMediaImage(
  file: File,
  folder: MediaFolder,
  opts: { maxMb?: number; localFallback: "data-url" | "object-url"; maxLocalKb?: number },
): Promise<UploadOutcome> {
  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "Berkas harus gambar (JPG, PNG, atau WebP)." };
  }
  const maxMb = opts.maxMb ?? 5;
  if (file.size > maxMb * 1024 * 1024) {
    return { ok: false, error: `Ukuran gambar maksimal ${maxMb} MB.` };
  }

  const remote = await trySupabaseUpload(file, folder);
  if (remote) return { ok: true, url: remote, via: "supabase" };

  if (opts.localFallback === "object-url") {
    return { ok: true, url: URL.createObjectURL(file), via: "local" };
  }

  const maxLocalKb = opts.maxLocalKb ?? 900;
  if (file.size > maxLocalKb * 1024) {
    return {
      ok: false,
      error: `Penyimpanan cloud belum siap dan ukuran lokal maksimal ${maxLocalKb} KB. Gunakan gambar lebih kecil.`,
    };
  }
  try {
    return { ok: true, url: await readAsDataUrl(file), via: "local" };
  } catch {
    return { ok: false, error: "Gagal membaca berkas gambar." };
  }
}

/** Unggah satu video katalog ke Supabase Storage. Tanpa cadangan lokal: video terlalu besar untuk disimpan di browser. */
export async function uploadMediaVideo(file: File, folder: MediaFolder): Promise<UploadOutcome> {
  const type = file.type || (file.name.toLowerCase().endsWith(".mov") ? "video/quicktime" : "");
  if (!VIDEO_TYPES.includes(type)) return { ok: false, error: "Berkas harus video mp4, webm, atau mov." };
  if (file.size > VIDEO_MAX_MB * 1024 * 1024) return { ok: false, error: `Ukuran video maksimal ${VIDEO_MAX_MB} MB.` };
  const remote = await trySupabaseUpload(file, folder);
  if (remote) return { ok: true, url: remote, via: "supabase" };
  return { ok: false, error: "Video belum bisa tersimpan di penyimpanan online. Periksa koneksi lalu coba lagi." };
}

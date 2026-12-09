"use client";

import { firebaseAuth } from "./firebase";

/**
 * Pembayaran Midtrans (Snap). Server (Supabase Edge Function `midtrans`) membuat transaksi dari data di Firestore dan
 * menandai lunas lewat notifikasi Midtrans; klien hanya membuka jendela Snap. Kunci server tidak pernah ada di sini.
 * NEXT_PUBLIC_MIDTRANS_CLIENT_KEY wajib diisi; tanpa itu tombol bayar menampilkan pesan bahwa pembayaran belum diatur.
 */
const CLIENT_KEY = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY ?? "";
export const MIDTRANS_PRODUCTION = process.env.NEXT_PUBLIC_MIDTRANS_PRODUCTION === "true";
const FN_URL = `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "").replace(/\/(rest|storage)\/v1$/, "")}/functions/v1/midtrans`;
const SNAP_JS = MIDTRANS_PRODUCTION ? "https://app.midtrans.com/snap/snap.js" : "https://app.sandbox.midtrans.com/snap/snap.js";

export const MIDTRANS_ON = !!CLIENT_KEY && FN_URL.startsWith("http");
export type PayKind = "workshop" | "produk" | "lot";
export type PayOutcome = "success" | "pending" | "closed";

type SnapCallbacks = { onSuccess?: () => void; onPending?: () => void; onError?: () => void; onClose?: () => void };
declare global {
  interface Window {
    snap?: { pay: (token: string, cb: SnapCallbacks) => void };
  }
}

let loading: Promise<void> | null = null;
function loadSnap(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Snap hanya berjalan di browser."));
  if (window.snap) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SNAP_JS;
    s.async = true;
    s.dataset.clientKey = CLIENT_KEY;
    s.onload = () => {
      if (window.snap) {
        resolve();
      } else {
        loading = null;
        s.remove();
        reject(new Error("Jendela pembayaran diblokir browser. Periksa ekstensi lalu coba lagi."));
      }
    };
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error("Jendela pembayaran gagal dimuat. Periksa koneksimu."));
    };
    document.head.appendChild(s);
  });
  return loading;
}

async function call(action: "create" | "sync", kind: PayKind, id: string): Promise<{ token?: string }> {
  const auth = firebaseAuth();
  await auth.authStateReady();
  const u = auth.currentUser;
  if (!u) throw new Error("Masuk dulu untuk membayar.");
  let res: Response;
  try {
    res = await fetch(FN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await u.getIdToken()}` },
      body: JSON.stringify({ action, kind, id }),
    });
  } catch {
    throw new Error("Tidak bisa terhubung ke layanan pembayaran. Periksa koneksimu.");
  }
  const j = (await res.json().catch(() => ({}))) as { error?: string; token?: string };
  if (!res.ok) throw new Error(j.error ?? "Pembayaran gagal dimulai. Coba lagi.");
  return j;
}

/** Buka jendela Snap untuk satu tagihan. Status tagihan berubah sendiri lewat server; hasilnya hanya untuk pesan di layar. */
export async function payWithMidtrans(kind: PayKind, id: string): Promise<PayOutcome> {
  if (!MIDTRANS_ON) throw new Error("Pembayaran belum diatur. Hubungi admin Kainara.");
  const [{ token }] = await Promise.all([call("create", kind, id), loadSnap()]);
  if (!token || !window.snap) throw new Error("Jendela pembayaran tidak tersedia.");
  const outcome = await new Promise<PayOutcome>((resolve, reject) => {
    window.snap!.pay(token, {
      onSuccess: () => resolve("success"),
      onPending: () => resolve("pending"),
      onError: () => reject(new Error("Pembayaran gagal. Coba lagi atau pilih cara bayar lain.")),
      onClose: () => resolve("closed"),
    });
  });
  // menarik status terbaru dari Midtrans, jaga-jaga notifikasi server belum sampai
  await call("sync", kind, id).catch(() => {});
  return outcome;
}

/** Tanyakan status ke server (dipakai tombol "Periksa status"). */
export const syncPayment = (kind: PayKind, id: string) => call("sync", kind, id).then(() => undefined);

"use client";

import { useEffect } from "react";

const KONTEN_RE = /\/storage\/v1\/object\/public\/[^/]+\/konten\/([^?#]+)/;

/**
 * Penjaga gambar untuk seluruh situs:
 * 1. Jika foto konten Supabase gagal (jaringan juri lambat/diblokir), langsung jatuh ke cadangan lokal `/images/...`.
 * 2. Untuk URL eksternal lain, coba ulang sekali setelah 900ms (hanya jika elemen masih terpasang dengan src yang sama).
 * 3. Jika tetap gagal, sembunyikan ikon rusak; saat foto valid dimuat ulang di elemen yang sama, tampilkan kembali.
 * 4. Pada mount, periksa gambar yang mungkin sudah gagal sebelum hidrasi selesai.
 */
export default function ImageGuard() {
  useEffect(() => {
    const reset = (img: HTMLImageElement) => {
      if (img.style.visibility === "hidden") img.style.visibility = "";
      delete img.dataset.broken;
      delete img.dataset.retried;
      delete img.dataset.fallback;
    };

    const recover = (img: HTMLImageElement) => {
      const raw = img.currentSrc || img.getAttribute("src") || img.src || "";
      if (!raw) return;

      // 1. Cadangan lokal instan untuk aset konten bawaan di Supabase Storage
      const m = KONTEN_RE.exec(raw);
      if (m && img.dataset.fallback !== "1") {
        img.dataset.fallback = "1";
        img.removeAttribute("srcset");
        img.src = `/images/${decodeURIComponent(m[1]!)}`;
        return;
      }

      // 2. Coba ulang sekali untuk URL eksternal (foto unggahan pengguna)
      if (img.dataset.retried !== "1" && /^https?:/.test(raw)) {
        img.dataset.retried = "1";
        const failedSrc = raw;
        window.setTimeout(() => {
          if (!img.isConnected) return;
          const current = img.currentSrc || img.src;
          if (current !== failedSrc) return;
          img.removeAttribute("srcset");
          img.src = `${failedSrc}${failedSrc.includes("?") ? "&" : "?"}r=1`;
        }, 900);
        return;
      }

      if (img.isConnected) {
        img.dataset.broken = "1";
        img.style.visibility = "hidden";
      }
    };

    const onError = (e: Event) => {
      if (e.target instanceof HTMLImageElement) recover(e.target);
    };
    const onLoad = (e: Event) => {
      if (e.target instanceof HTMLImageElement) reset(e.target);
    };

    document.addEventListener("error", onError, true);
    document.addEventListener("load", onLoad, true);

    // Tangkap gambar yang gagal dimuat sebelum React selesai hidrasi
    for (const img of Array.from(document.images)) {
      if (img.complete && img.naturalWidth === 0 && (img.currentSrc || img.getAttribute("src"))) {
        recover(img);
      }
    }

    return () => {
      document.removeEventListener("error", onError, true);
      document.removeEventListener("load", onLoad, true);
    };
  }, []);
  return null;
}

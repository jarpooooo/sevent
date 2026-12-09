"use client";

import { useEffect } from "react";

/**
 * Penjaga gambar untuk seluruh situs. Gambar yang gagal dimuat (jaringan lambat, berkas terhapus, tautan lama di data)
 * dicoba sekali lagi; kalau tetap gagal, gambar disembunyikan supaya yang tampil bingkai kosong yang rapi, bukan ikon
 * rusak dan teks alt. Satu pendengar di dokumen, tanpa mengubah komponen gambar satu per satu.
 */
export default function ImageGuard() {
  useEffect(() => {
    const onError = (e: Event) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement)) return;
      if (img.dataset.retried !== "1" && /^https?:/.test(img.currentSrc || img.src)) {
        img.dataset.retried = "1";
        const src = img.currentSrc || img.src;
        // coba lagi sekali dengan penanda baru supaya respons gagal yang ter-cache tidak dipakai
        window.setTimeout(() => {
          img.removeAttribute("srcset");
          img.src = `${src}${src.includes("?") ? "&" : "?"}r=1`;
        }, 1200);
        return;
      }
      img.dataset.broken = "1";
      img.style.visibility = "hidden";
    };
    document.addEventListener("error", onError, true);
    return () => document.removeEventListener("error", onError, true);
  }, []);
  return null;
}

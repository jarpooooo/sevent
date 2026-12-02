"use client";

import { useEffect } from "react";

/**
 * Menjaga sesi aplikasi tetap selaras dengan Firebase Auth dan dokumen `users/{uid}` (akun, peran, status verifikasi).
 * Modul Firebase dimuat malas setelah halaman tampil, sehingga pengunjung biasa tidak menanggung beban JS Firebase
 * di render pertama.
 */
export default function AuthSync() {
  useEffect(() => {
    let off = false;
    void import("./cloud-auth").then((m) => {
      if (!off) m.startCloudAuth();
    });
    return () => {
      off = true;
    };
  }, []);

  return null;
}

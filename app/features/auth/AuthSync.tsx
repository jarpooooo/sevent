"use client";

import { useEffect } from "react";
import { PENDING_ROLE_KEY } from "./google-auth-keys";
import { readSession } from "./session";

/**
 * Menjaga sesi aplikasi tetap selaras dengan Firebase Auth dan dokumen `users/{uid}` (akun, peran, status verifikasi).
 * - Jika sudah ada sesi lokal atau sedang menyelesaikan redirect Google: muat segera.
 * - Jika pengunjung tamu: tunda hingga browser idle (maks. 1,5 dtk) agar render pertama dan animasi tidak terhambat SDK Firebase.
 */
export default function AuthSync() {
  useEffect(() => {
    let off = false;
    let idleId = 0;
    let timerId = 0;

    const start = () => {
      if (off) return;
      void import("./cloud-auth").then((m) => {
        if (!off) m.startCloudAuth();
      });
    };

    const hasSession = !!readSession() || !!window.sessionStorage.getItem(PENDING_ROLE_KEY);
    if (hasSession) {
      start();
    } else {
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (w.requestIdleCallback) {
        idleId = w.requestIdleCallback(start, { timeout: 1500 });
      } else {
        timerId = window.setTimeout(start, 1200);
      }
    }

    return () => {
      off = true;
      const w = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (idleId && w.cancelIdleCallback) w.cancelIdleCallback(idleId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, []);

  return null;
}

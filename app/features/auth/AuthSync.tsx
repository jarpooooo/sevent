"use client";

import { useEffect } from "react";
import { CLOUD } from "../../lib/cloud/config";
import { PENDING_ROLE_KEY } from "./google-auth-keys";
import { ensureGooglePengguna } from "./pengguna";
import { login, logout, readSession } from "./session";

/**
 * Menjaga sesi lokal tetap selaras dengan Firebase Auth (login Google).
 * Modul Firebase hanya dimuat bila pengguna sedang memakai sesi Google atau baru kembali dari redirect,
 * sehingga pengunjung biasa tidak menanggung beban JS Firebase saat membuka beranda.
 */
export default function AuthSync() {
  useEffect(() => {
    // Mode Firebase: akun dan peran selalu dibaca dari Firebase Auth + users/{uid} (cloud-auth.ts)
    if (CLOUD) {
      let off = false;
      void import("./cloud-auth").then((m) => {
        if (!off) m.startCloudAuth();
      });
      return () => {
        off = true;
      };
    }
    const existing = readSession();
    const hasPendingRedirect = !!window.sessionStorage.getItem(PENDING_ROLE_KEY);
    if (existing?.provider !== "google" && !hasPendingRedirect) return;

    let active = true;
    let unsub: (() => void) | undefined;

    (async () => {
      try {
        const mod = await import("./google-auth");
        if (!active) return;

        if (hasPendingRedirect) {
          const redirected = await mod.completeGoogleRedirect();
          if (active && redirected) {
            if (redirected.role === "pengguna") {
              ensureGooglePengguna({ uid: redirected.uid, name: redirected.name, email: redirected.email });
            }
            login(redirected.role, {
              uid: redirected.uid,
              name: redirected.name,
              email: redirected.email,
              photoURL: redirected.photoURL,
              provider: "google",
            });
          }
        }

        unsub = mod.subscribeGoogleAuth(
          existing?.role ?? "umkm",
          (profile) => {
            if (!active) return;
            if (profile.role === "pengguna") {
              ensureGooglePengguna({ uid: profile.uid, name: profile.name, email: profile.email });
            }
            login(profile.role, {
              uid: profile.uid,
              name: profile.name,
              email: profile.email,
              photoURL: profile.photoURL,
              provider: "google",
            });
          },
          () => {
            if (!active) return;
            // Hanya bersihkan sesi bila sebelumnya memang sesi Google; sesi akun demo tetap dibiarkan.
            if (readSession()?.provider === "google") logout();
          },
        );
      } catch {
        /* biarkan sesi lokal bekerja bila Firebase belum tersedia */
      }
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, []);

  return null;
}

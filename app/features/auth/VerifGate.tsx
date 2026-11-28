"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useProfil, vstatus, type VStatus } from "../akun/profil";
import { useRole } from "./session";

/**
 * Status verifikasi akun yang sedang masuk.
 * undefined = belum hidrasi, null = tamu, "ok" untuk admin (tidak perlu verifikasi).
 */
export function useVerif(): VStatus | null | undefined {
  const role = useRole();
  const p = useProfil(role === "pabrik" ? "pabrik" : "umkm");
  if (role === undefined || p === undefined) return undefined;
  if (role === null) return null;
  if (role === "admin") return "ok";
  return p ? vstatus(p) : "belum";
}

/** Tujuan tombol "verifikasi" untuk status selain ok. */
export const verifHref = (s: VStatus | null) => (s === null ? "/masuk" : "/profil#verifikasi");

/**
 * Pembatas aksi: isi halaman hanya tampil untuk akun terverifikasi (disetujui admin).
 * Demo, dicek di browser saja; bukan pengganti aturan server.
 */
export default function VerifGate({ action, children }: { action: string; children: ReactNode }) {
  const s = useVerif();
  const role = useRole();
  const p = useProfil(role === "pabrik" ? "pabrik" : "umkm");
  if (s === undefined) return <div className="min-h-svh" aria-hidden="true" />;
  if (s === "ok") return <>{children}</>;

  const copy: Record<Exclude<VStatus, "ok"> | "tamu", { t: string; d: string; cta: string }> = {
    tamu: {
      t: "Masuk dulu",
      d: `Kamu perlu akun terverifikasi untuk ${action}. Masuk atau daftar, lalu kirim data usahamu untuk diverifikasi.`,
      cta: "Masuk atau daftar",
    },
    belum: {
      t: "Verifikasi akunmu dulu",
      d: `Kamu perlu akun terverifikasi untuk ${action}. Lengkapi profil dan bukti usaha, lalu kirim untuk verifikasi.`,
      cta: "Lengkapi verifikasi",
    },
    menunggu: {
      t: "Verifikasi sedang diperiksa",
      d: `Admin Kainara sedang memeriksa data usahamu. Setelah disetujui, kamu bisa ${action}.`,
      cta: "Lihat status verifikasi",
    },
    revisi: {
      t: "Verifikasi perlu diperbaiki",
      d: `Admin meminta perbaikan sebelum kamu bisa ${action}. Perbaiki datanya, lalu kirim ulang.`,
      cta: "Perbaiki data",
    },
  };
  const c = copy[s ?? "tamu"];

  return (
    <section aria-labelledby="verif-judul" className="pt-[72px]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start px-5 pb-24 pt-12 sm:px-10 lg:px-16">
        <span className="flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand">
          <ShieldCheck aria-hidden="true" className="size-6" strokeWidth={1.8} />
        </span>
        <h1 id="verif-judul" className="mt-6 font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">
          {c.t}
        </h1>
        <p className="mt-4 max-w-[560px] text-[16px] leading-6 text-text-muted">{c.d}</p>
        {s === "revisi" && p?.revisionNote && (
          <p className="mt-5 max-w-[560px] rounded-[2px] bg-warn-soft px-4 py-3 text-[14px] leading-5">
            Catatan admin: {p.revisionNote}
          </p>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-5">
          <Link
            href={verifHref(s)}
            className="rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
          >
            {c.cta}
          </Link>
          <Link href="/" className="text-[14px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </section>
  );
}

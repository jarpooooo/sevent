import type { ReactNode } from "react";
import { panel } from "./styles";

/**
 * Kerangka pemuatan untuk isi yang baru ada setelah hidrasi (data Firestore, sesi, peran).
 * Ukurannya meniru isi aslinya supaya tata letak tidak bergeser saat data tiba (CLS 0,083 -> 0).
 * Sengaja diam tanpa animate-pulse: denyutnya menunda konten asli sekitar 150 ms di HP lambat (diukur, CPU 4x).
 */
export function Bone({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`block rounded-[2px] bg-brand-soft ${className}`} />;
}

/** Pembungkus: satu pengumuman "Memuat" untuk pembaca layar, blok-bloknya disembunyikan. */
function Loading({ children, className = "", label = "Memuat" }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}...</span>
      {children}
    </div>
  );
}

/** Tabel seperti components/ui/table: kepala pil lalu baris. */
export function TableSkeleton({ rows = 4, label }: { rows?: number; label?: string }) {
  return (
    <Loading className={`${panel} overflow-hidden`} label={label}>
      <Bone className="mx-6 mt-3 h-9 rounded-[2px]" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-t border-border px-6 py-[18px] first-of-type:border-t-0">
          <Bone className="size-11 shrink-0" />
          <Bone className="h-4 flex-1" />
          <Bone className="hidden h-4 w-24 sm:block" />
          <Bone className="hidden h-6 w-20 rounded-full sm:block" />
        </div>
      ))}
    </Loading>
  );
}

/** Deretan kotak angka (statistik pendapatan, peserta). */
export function StatsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <Loading className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`${panel} flex flex-col gap-3 p-5`}>
          <Bone className="h-3 w-24" />
          <Bone className="h-7 w-32" />
          <Bone className="h-3 w-28" />
        </div>
      ))}
    </Loading>
  );
}

/**
 * Halaman yang menunggu sesi atau data: bentuk umum halaman kerja (judul, deskripsi, dua panel).
 * Menggantikan layar kosong selama peran dan data browser belum terbaca.
 */
export function PageSkeleton() {
  return (
    // setinggi layar: tanpa ini footer besar masuk layar pertama, jadi elemen LCP, lalu terdorong turun (CLS) saat isi muncul
    <Loading className="min-h-svh pt-[72px]">
      <div className="mx-auto max-w-page px-5 pb-10 pt-9 sm:px-10 lg:px-16">
        <Bone className="h-11 w-64 max-w-full" />
        <Bone className="mt-3 h-4 w-[min(520px,100%)]" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className={`${panel} flex flex-col gap-4 p-6`}>
            <Bone className="h-5 w-40" />
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-5/6" />
            <Bone className="h-[180px] w-full" />
          </div>
          <div className={`${panel} flex flex-col gap-4 p-6`}>
            <Bone className="h-5 w-32" />
            <Bone className="h-10 w-40" />
            <Bone className="h-4 w-full" />
            <Bone className="h-12 w-full" />
          </div>
        </div>
      </div>
    </Loading>
  );
}

"use client";

import { useEffect, useState } from "react";
import { CLOUD_ERROR_EVENT } from "../../lib/cloud/store";

/**
 * Pita pemberitahuan bila Firestore menolak karena kuota baca harian paket gratis habis (resource-exhausted). Tanpa pita ini
 * halaman hanya tampil kosong dan terkesan rusak. Kuota kembali sendiri sekitar pukul 15.00 WIB.
 */
export default function QuotaNotice() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const h = (e: Event) => {
      const msg = String((e as CustomEvent<{ error?: string }>).detail?.error ?? "");
      if (/resource-exhausted|quota exceeded/i.test(msg)) setOn(true);
    };
    window.addEventListener(CLOUD_ERROR_EVENT, h);
    return () => window.removeEventListener(CLOUD_ERROR_EVENT, h);
  }, []);
  if (!on) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[150] flex items-center justify-center gap-3 bg-warn-soft px-4 py-2.5 text-center text-[13px] leading-5 text-text print:hidden">
      <span>
        <strong className="font-semibold">Batas baca harian server tercapai.</strong> Data belum bisa dimuat. Coba lagi sekitar pukul 15.00 WIB, kuotanya kembali sendiri.
      </span>
      <button type="button" onClick={() => setOn(false)} className="shrink-0 rounded-[2px] px-2 py-1 text-[12px] font-medium underline underline-offset-4 hover:bg-card/60">
        Tutup
      </button>
    </div>
  );
}

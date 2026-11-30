"use client";

import { BellRing } from "lucide-react";
import { AnimatePresence, m as motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { rupiah } from "../../lib/format";
import { useSession } from "../auth/session";
import { useHydrated } from "../workshop/store";
import { EASE, Missing } from "../workshop/ui";
import InvoiceSheet from "./InvoiceSheet";
import { kindParam, payParam, usePayable } from "./payable";
import { PrintActions } from "./print";
import { PageSkeleton } from "../../components/ui/Skeleton";

/** Pembayaran berhasil: notifikasi singkat, nota pembayaran (cetak/PDF), dan tiket bila workshop. */
export default function BerhasilBayarView() {
  const q = useSearchParams();
  const kind = kindParam(q.get("jenis"));
  const session = useSession();
  const hydrated = useHydrated();
  const p = usePayable(kind, q.get("id"));
  const sheet = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setToast(false), 6000);
    return () => clearTimeout(t);
  }, []);

  if (!hydrated || session === undefined) return <PageSkeleton />;
  if (!p || !kind || p.buyerId !== session?.uid) {
    return <Missing title="Nota tidak ditemukan" text="Nota hanya bisa dibuka pembelinya, di browser tempat pesanan dibuat." href="/pembelian" cta="Ke Pembelian saya" />;
  }
  if (!p.paid) {
    return <Missing title="Belum dibayar" text="Nota terbit setelah pembayaran ke virtual account diterima." href={`/pembayaran?jenis=${payParam(kind)}&id=${p.id}`} cta="Selesaikan pembayaran" />;
  }

  return (
    <section aria-label="Pembayaran berhasil" className="pt-[72px] print:pt-0">
      {/* Notifikasi singkat; salinannya tersimpan di daftar notifikasi akun */}
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="fixed right-4 top-[84px] z-40 flex max-w-[360px] items-start gap-3 rounded-[2px] bg-inverse px-4 py-3.5 text-on-dark shadow-[0_8px_24px_rgb(11_15_12/0.18)] print:hidden"
          >
            <BellRing aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} />
            <span className="flex flex-col gap-0.5">
              <span className="text-[14px] font-semibold">Pembayaran berhasil</span>
              <span className="text-[13px] text-on-dark-muted">
                {rupiah(p.total)} untuk {p.title}.
              </span>
            </span>
            <button type="button" onClick={() => setToast(false)} aria-label="Tutup notifikasi" className="ml-1 text-[18px] leading-none text-on-dark-muted hover:text-on-dark">
              ×
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mx-auto grid grid-cols-[minmax(0,1fr)] max-w-[1440px] items-start gap-10 px-5 pb-16 pt-9 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,720px)] lg:gap-16 lg:px-16 print:block print:p-0">
        <div className="flex min-w-0 flex-col gap-6 print:hidden lg:sticky lg:top-28">
          <motion.span
            aria-hidden="true"
            className="grid size-14 place-items-center rounded-[2px] bg-brand text-[26px] text-surface"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            ✓
          </motion.span>
          <div className="flex flex-col gap-2.5">
            <h1 className="font-display text-[clamp(34px,4.4vw,52px)] leading-[1.05] tracking-[-0.03em]">Pembayaran berhasil</h1>
            <p className="max-w-[460px] text-[15px] leading-[22px] text-text-muted">
              {rupiah(p.total)} sudah diterima untuk {p.seller}.{" "}
              {kind === "workshop" ? "Tiketmu sudah terbit. Tunjukkan di lokasi workshop." : "Penjual menyiapkan pesananmu dan mengabari saat dikirim."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {p.ticketHref && (
              <Link href={p.ticketHref} className="rounded-[2px] bg-brand px-6 py-3.5 text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover">
                Lihat tiket
              </Link>
            )}
            <Link
              href="/pembelian"
              className={`rounded-[2px] px-6 py-3.5 text-[15px] font-medium transition-colors ${p.ticketHref ? "border border-border-strong hover:bg-brand-soft" : "bg-brand text-on-dark hover:bg-brand-hover"}`}
            >
              Pembelian saya
            </Link>
          </div>
          <PrintActions sheet={sheet} fileName={`nota-${p.id}.pdf`} align="start" />
        </div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}>
          <InvoiceSheet ref={sheet} p={p} />
        </motion.div>
      </div>
    </section>
  );
}

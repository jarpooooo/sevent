"use client";

import { Download, Printer } from "lucide-react";
import { m as motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "../../components/ui/icons";
import { StatusPill } from "../../components/ui/table";
import { rupiah } from "../../lib/format";
import { TICKET_STATUS_LABEL, type TicketStatus } from "../../lib/domain/workshop";
import { KainaraWordmark } from "../../components/brand/KainaraLogo";
import { useSession } from "../auth/session";
import { useHydrated, useTickets, useWorkshops } from "./store";
import { EASE, fmtDate, fmtStamp, fmtTime, Missing } from "./ui";
import { PageSkeleton } from "../../components/ui/Skeleton";

const TONE: Record<TicketStatus, "ok" | "wait" | "idle"> = { menunggu: "wait", terdaftar: "ok", lunas: "ok", dikonfirmasi: "ok", dibatalkan: "idle" };

/**
 * Receipt tiket workshop: bukti pendaftaran yang ditunjukkan di lokasi.
 * Cetak lewat dialog browser (navbar dan tombol disembunyikan saat cetak), atau unduh PDF.
 */
export default function ReceiptView() {
  const kode = useSearchParams().get("kode");
  const session = useSession();
  const hydrated = useHydrated();
  const t = useTickets().find((x) => x.code === kode);
  const w = useWorkshops().find((x) => x.id === t?.workshopId);
  const sheet = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  if (!hydrated || session === undefined) return <PageSkeleton />;
  // Receipt hanya untuk pemilik tiket
  if (!t || t.userId !== session?.uid) {
    return <Missing title="Tiket tidak ditemukan" text="Tiket hanya bisa dibuka oleh pemiliknya, di browser tempat tiket dibeli." href="/pembelian" cta="Ke Pembelian saya" />;
  }
  // Tiket berbayar baru terbit setelah pembayaran diterima
  if (t.status === "menunggu") {
    return <Missing title="Tiket belum terbit" text="Selesaikan pembayaran ke virtual account dulu. Tiket dan nota terbit begitu pembayaran diterima." href={`/pembayaran?jenis=tiket&id=${t.code}`} cta="Bayar sekarang" />;
  }

  const download = async () => {
    if (!sheet.current) return;
    setBusy(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
      const canvas = await html2canvas(sheet.current, { scale: 2, backgroundColor: "#ffffff" });
      const pdf = new jsPDF({ unit: "mm", format: "a5" });
      const pw = pdf.internal.pageSize.getWidth() - 16;
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", 8, 8, pw, (canvas.height * pw) / canvas.width);
      pdf.save(`receipt-${t.code}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  const rows: [string, string][] = [
    ["Workshop", w?.title ?? "Workshop sudah dihapus penyelenggara"],
    ["Penyelenggara", w?.organizer ?? "-"],
    ["Tanggal", w ? fmtDate(w.date) : "-"],
    ["Jam", w ? fmtTime(w) : "-"],
    ["Lokasi", w ? `${w.venue}, ${w.address}` : "-"],
    ["Nama peserta", t.name],
    ["Email peserta", t.email],
    ["Jumlah", `${t.qty} tiket`],
    ["Harga", t.amount > 0 ? rupiah(t.amount) : "Gratis"],
    ["Waktu transaksi", fmtStamp(t.createdAt)],
    ...(t.note ? ([["Catatan", t.note]] as [string, string][]) : []),
  ];

  return (
    <section aria-label="Receipt workshop" className="pt-[72px] print:pt-0">
      <div className="mx-auto max-w-[760px] px-5 pb-16 pt-9 sm:px-10 print:max-w-none print:p-0">
        <div className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between print:hidden">
          <div className="flex flex-col gap-2">
            <Link href="/pembelian" className="flex w-fit items-center gap-1.5 text-[13px] font-medium text-brand hover:text-brand-hover">
              <Icon name="arrow-left" size={14} />
              Pembelian saya
            </Link>
            <h1 className="font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Tiket workshop</h1>
            <p className="text-[15px] text-text-muted">Tunjukkan receipt ini ke penyelenggara saat tiba di lokasi.</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex h-11 items-center gap-2 rounded-[2px] border border-border-strong px-4 text-[14px] font-medium transition-colors hover:bg-brand-soft"
            >
              <Printer aria-hidden="true" className="size-4" strokeWidth={1.9} />
              Cetak
            </button>
            <button
              type="button"
              onClick={download}
              disabled={busy}
              className="flex h-11 items-center gap-2 rounded-[2px] bg-brand px-4 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-70"
            >
              <Download aria-hidden="true" className="size-4" strokeWidth={1.9} />
              {busy ? "Menyiapkan PDF..." : "Unduh PDF"}
            </button>
          </div>
        </div>

        <motion.div
          ref={sheet}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="overflow-hidden rounded-[2px] border border-line bg-card print:border-0"
        >
          <div className="flex items-center justify-between gap-4 px-7 pb-5 pt-7">
            <KainaraWordmark className="h-[22px] w-auto" />
            <StatusPill tone={TONE[t.status]}>{TICKET_STATUS_LABEL[t.status]}</StatusPill>
          </div>

          {/* Kode receipt: satu hal yang dicari penyelenggara di lokasi */}
          <div className="bg-brand px-7 py-6 text-on-dark">
            <p className="text-[13px] text-on-dark-muted">Nomor tiket / receipt</p>
            <p className="font-display mt-1 break-all text-[clamp(30px,5.4vw,44px)] leading-none tracking-[-0.01em] tabular-nums">{t.code}</p>
          </div>
          {/* Tepi sobekan dari ubin, motif mozaik Kainara */}
          <div aria-hidden="true" className="flex gap-[3px] bg-card px-7 pt-[3px]">
            {Array.from({ length: 28 }, (_, i) => (
              <span key={i} className={`h-2 flex-1 ${i % 7 === 3 ? "bg-accent" : "bg-brand"}`} />
            ))}
          </div>

          <dl className="px-7 pb-2 pt-5">
            {rows.map(([k, v]) => (
              <div key={k} className="grid gap-x-6 gap-y-0.5 border-b border-line py-3 last:border-b-0 sm:grid-cols-[150px_1fr]">
                <dt className="text-[13px] text-text-muted">{k}</dt>
                <dd className="text-[14px] font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          <p className="border-t border-line bg-panel px-7 py-4 text-[12px] leading-5 text-text-muted">
            Receipt ini adalah bukti pendaftaran workshop offline di Kainara. Penyelenggara mencocokkan nomor receipt dengan daftar peserta.
            {t.amount > 0 ? " Pembayaran adalah simulasi demo." : ""}
          </p>
        </motion.div>
      </div>
    </section>
  );
}

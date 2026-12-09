"use client";

import { m as motion } from "motion/react";
import { ClipboardCheck, Package, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { inputBox, panel } from "../../components/ui/styles";
import { StatusPill } from "../../components/ui/table";
import { num, rupiah, waktu } from "../../lib/format";
import { Field } from "../akun/FormParts";
import LotCustomsForm from "../pabrik/LotCustomsForm";
import { customsComplete, customsOf, useLotCustomsStore } from "../pabrik/lotdoc";
import PabrikPage from "../pabrik/PabrikPage";
import Title from "../pabrik/Title";
import { LotThumb } from "../pabrik/tiles";
import { useMyLots } from "../umkm/katalog/lots-cloud";
import { eximLolos, eximTahan } from "./lot-exim";

const primary =
  "h-11 rounded-[2px] bg-brand px-5 text-[14px] font-medium text-surface transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50";
const ghost =
  "h-11 rounded-[2px] border border-border-strong px-5 text-[14px] font-medium transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-50";

/** Pemeriksaan EXIM satu lot: lot hanya tayang di katalog UMKM setelah data kepabeanannya lengkap dan EXIM meloloskannya. */
export default function EximLotView() {
  const slug = useSearchParams().get("s");
  const lot = useMyLots().find((l) => l.slug === slug);
  const store = useLotCustomsStore();
  const id = useId();
  const [alasan, setAlasan] = useState("");
  const [pesan, setPesan] = useState("");
  const [sibuk, setSibuk] = useState(false);

  if (!lot) {
    return (
      <PabrikPage label="Lot tidak ditemukan" title="Lot tidak ditemukan" desc="Lot ini tidak ada di akunmu." note="">
        <Link href="/pemeriksaan-exim" className="text-[14px] font-medium text-brand underline underline-offset-4">
          Kembali ke Pemeriksaan EXIM
        </Link>
      </PabrikPage>
    );
  }

  const lengkap = customsComplete(customsOf(store, lot.slug));
  const tayang = lot.status === "tayang";
  const jalan = async (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) => {
    setSibuk(true);
    setPesan("");
    const r = await fn();
    setPesan(r.ok ? ok : (r.error ?? "Gagal."));
    setSibuk(false);
  };

  return (
    <PabrikPage
      label={`Lot ${lot.title}`}
      title={`Periksa lot ${lot.title}`}
      desc="Lot baru tayang di katalog UMKM setelah data kepabeanan lengkap dan EXIM meloloskannya."
      note="Pemeriksaan per pesanan sebelum barang keluar tetap berjalan terpisah."
      action={<StatusPill tone={tayang ? "ok" : "wait"}>{tayang ? "Tayang" : "Menunggu EXIM"}</StatusPill>}
    >
      <Link href="/pemeriksaan-exim" className="-mt-4 text-[13px] font-medium text-brand underline underline-offset-4">
        Kembali ke Pemeriksaan EXIM
      </Link>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_444px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-label="Ringkasan lot" className={`${panel} flex flex-col gap-3 p-[25px]`}>
            <Title icon={Package}>Ringkasan lot</Title>
            <div className="flex gap-4">
              <LotThumb lot={lot} seed={13} />
              <dl className="flex min-w-0 flex-1 flex-col gap-2 text-[14px] leading-[17px]">
                <div className="flex justify-between gap-4"><dt className="text-text-muted">Kode lot</dt><dd className="font-medium">{lot.code}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-text-muted">Grade</dt><dd className="font-medium">Grade {lot.grade}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-text-muted">Stok</dt><dd className="font-medium">{num(lot.stock)} {lot.unit}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-text-muted">Harga</dt><dd className="font-medium">{lot.price ? `${rupiah(lot.price)} per ${lot.unit}` : "Gratis (Rp0)"}</dd></div>
                {lot.eximAt && <div className="flex justify-between gap-4"><dt className="text-text-muted">Lolos EXIM</dt><dd className="font-medium">{waktu(lot.eximAt)}</dd></div>}
              </dl>
            </div>
          </section>
          <LotCustomsForm slug={lot.slug} title={lot.title} by="exim" />
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
          <section aria-label="Keputusan EXIM" className={`${panel} flex flex-col gap-3 p-[25px]`}>
            <Title icon={ShieldCheck}>Keputusan EXIM</Title>
            <p className="flex items-center gap-2 text-[13px] leading-5">
              <ClipboardCheck aria-hidden="true" className="size-4 shrink-0 text-brand" strokeWidth={1.9} />
              Data kepabeanan {lengkap ? "lengkap" : "belum lengkap: HS Code, asal bahan, dan negara asal"}.
            </p>
            {lot.eximNote && !tayang && <p className="rounded-[2px] bg-warn-soft px-3.5 py-3 text-[13px] leading-5">Lot ditahan: {lot.eximNote}</p>}
            {!tayang ? (
              <motion.button type="button" whileTap={{ scale: 0.98 }} disabled={!lengkap || sibuk} onClick={() => void jalan(() => eximLolos(lot.slug), "Lot lolos EXIM dan sekarang tayang di katalog UMKM.")} className={primary}>
                Loloskan dan tayangkan lot
              </motion.button>
            ) : (
              <>
                <Field label="Alasan menahan lot" hint="UMKM tidak lagi melihat lot ini, dan pesanan yang belum dibayar dibatalkan." htmlFor={`${id}-alasan`}>
                  <input id={`${id}-alasan`} className={inputBox} value={alasan} onChange={(e) => setAlasan(e.target.value)} />
                </Field>
                <button type="button" disabled={sibuk} onClick={() => void jalan(() => eximTahan(lot.slug, alasan), "Lot ditahan dan disembunyikan dari katalog.")} className={ghost}>
                  Tahan lot
                </button>
              </>
            )}
            <p role="status" className="min-h-4 text-[13px] text-text-muted">{pesan}</p>
          </section>
        </aside>
      </div>
    </PabrikPage>
  );
}

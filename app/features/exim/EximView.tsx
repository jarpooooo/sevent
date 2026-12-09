"use client";

import { ScanSearch } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import MosaicLoop from "../../components/mosaic/MosaicLoop";
import { Icon } from "../../components/ui/icons";
import { panel } from "../../components/ui/styles";
import { Row, StatusPill, Table } from "../../components/ui/table";
import type { PengeluaranStatus } from "../../lib/domain/types";
import { waktu } from "../../lib/format";
import { useDebounced } from "../../lib/useDebounced";
import { customsComplete, customsOf, useLotCustomsStore } from "../pabrik/lotdoc";
import { useMyLots } from "../umkm/katalog/lots-cloud";
import { lotWaktu } from "./lot-exim";

const WL = "minmax(0,1fr) 80px 170px 170px 150px 150px 120px";

/** Kolom cari di kanan judul tabel. */
function Cari({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex h-11 w-full min-w-0 items-center gap-2.5 rounded-[2px] border border-border bg-card/60 px-4 focus-within:border-brand sm:w-[380px]">
      <Icon name="search" size={14} className="shrink-0 text-text-muted" />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-text-placeholder"
      />
    </label>
  );
}

const DOCS = [
  { t: "Commercial invoice", tag: "Draf", wait: false },
  { t: "Laporan pendukung kepabeanan", tag: "Menunggu EXIM", wait: true },
  { t: "Rekonsiliasi fiskal dan stok", tag: "Draf", wait: false },
];
export const lockTone = (l: PengeluaranStatus) => (l === "terpenuhi" ? "ok" : l === "draf" ? "idle" : "wait");

/**
 * Panel EXIM: daftar lot untuk diperiksa sebelum tayang. Pemeriksaan per pesanan (sebelum barang keluar) dibuka dari
 * detail pesanan di menu Pesanan masuk.
 */
export default function EximView() {
  const store = useLotCustomsStore();
  const allLots = useMyLots();
  const [qLot, setQLot] = useState("");
  const dLot = useDebounced(qLot).trim().toLowerCase();

  // terbaru di atas; pencarian tidak mengubah urutan
  const lotsAll = useMemo(() => [...allLots].sort((a, b) => lotWaktu(b) - lotWaktu(a)), [allLots]);
  const lots = useMemo(
    () => (dLot ? lotsAll.filter((l) => `${l.title} ${l.code} ${l.slug} grade ${l.grade} ${l.status === "tayang" ? "tayang" : "menunggu exim"}`.toLowerCase().includes(dLot)) : lotsAll),
    [lotsAll, dLot],
  );
  const lotTunggu = lotsAll.filter((l) => l.status !== "tayang").length;

  return (
    <section aria-label="Pemeriksaan EXIM" className="pt-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 pb-10 sm:px-10 lg:px-16">
        {/* Atas: dokumen internal dan Compliance Lock di kiri, banner mosaik di kanan (sama dengan katalog) */}
        <div className="flex flex-col gap-8 pb-2 pt-8 lg:flex-row lg:items-start lg:justify-between lg:pt-11">
          <div className="flex min-w-0 flex-col gap-5 lg:max-w-[560px] lg:flex-1">
            <h1 className="font-display text-[clamp(30px,3.4vw,40px)] leading-[1.1] tracking-[-0.03em]">Dokumen internal dan Compliance Lock</h1>
            <div className={`${panel} flex flex-col gap-4 p-[25px]`}>
              <ul className="flex flex-col gap-4">
                {DOCS.map((d) => (
                  <li key={d.t} className="flex h-11 items-center justify-between gap-3 border-b border-line text-[14px] leading-[17px]">
                    <span>{d.t}</span>
                    <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium leading-[15px] ${d.wait ? "bg-[#f7e4c7] text-[#734705]" : "bg-brand-soft text-brand"}`}>{d.tag}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-col gap-0.5 rounded-[2px] bg-[#f7e4c7] px-3.5 py-3">
                <p className="text-[14px] font-medium leading-[17px]">Compliance Lock tertutup</p>
                <p className="text-[12px] leading-[15px] text-text-muted">Terbuka setelah EXIM memeriksa bukti. Pajak yang belum diketahui tidak ditulis Rp0.</p>
              </div>
            </div>
          </div>

          <div aria-hidden="true" className="relative h-[110px] w-full shrink-0 overflow-hidden rounded-[2px] bg-inverse sm:h-[150px] lg:h-[300px] lg:w-[600px]">
            <Image src="/images/gudang.webp" alt="" fill loading="eager" sizes="(min-width: 1024px) 600px, 92vw" className="object-cover" style={{ objectPosition: "50% 55%" }} />
            <MosaicLoop cols={6} rows={3} seed={51} line={1} slow={1.1} className="absolute inset-0" />
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-[18px] font-medium leading-[22px]">Lot untuk diperiksa</h2>
            <Cari label="Cari lot" placeholder="Cari nama lot, kode batch, atau grade" value={qLot} onChange={setQLot} />
          </div>
          <p className="max-w-[640px] text-[14px] leading-6 text-text-muted">
            Lot baru tayang di katalog UMKM setelah data kepabeanannya lengkap dan EXIM meloloskannya.
            {lotTunggu > 0 ? ` ${lotTunggu} lot menunggu.` : ""}
          </p>
          {lotsAll.length === 0 ? (
            <p className="rounded-[2px] border border-line bg-panel px-5 py-4 text-[14px] text-text-muted">Belum ada lot. Tambah lot dari menu Lot saya.</p>
          ) : lots.length === 0 ? (
            <p role="status" className="rounded-[2px] border border-line bg-panel px-5 py-4 text-[14px] text-text-muted">Tidak ada lot yang cocok dengan pencarian. Coba nama bahan, kode batch, atau grade.</p>
          ) : (
            <Table label="Tabel lot untuk EXIM" head={["Lot", "Grade", "Waktu ditambahkan", "Waktu lolos EXIM", "Data lot", "Status", "Tindakan"]} widths={WL}>
              {lots.map((l) => {
                const lengkap = customsComplete(customsOf(store, l.slug));
                const tayang = l.status === "tayang";
                const wDibuat = lotWaktu(l);
                return (
                  <Row key={l.slug} widths={WL}>
                    <span className="flex flex-col gap-0.5">
                      <span className="font-medium">{l.title}</span>
                      <span className="text-[12px] leading-[15px] text-text-muted">{l.eximNote && !l.eximAt ? `Ditahan: ${l.eximNote}` : l.code}</span>
                    </span>
                    <span>{l.grade}</span>
                    <span className="tabular-nums">{wDibuat ? waktu(new Date(wDibuat).toISOString()) : "-"}</span>
                    <span className="tabular-nums">{l.eximAt ? waktu(l.eximAt) : "-"}</span>
                    <span>
                      <StatusPill tone={lengkap ? "ok" : "wait"}>{lengkap ? "Lengkap" : "Belum lengkap"}</StatusPill>
                    </span>
                    <span>
                      <StatusPill tone={tayang ? "ok" : "wait"}>{tayang ? "Tayang" : "Menunggu EXIM"}</StatusPill>
                    </span>
                    <span>
                      <Link
                        href={`/pemeriksaan-exim/lot?s=${encodeURIComponent(l.slug)}`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-[2px] border border-brand px-4 text-[13px] font-semibold text-brand transition-colors hover:bg-brand-soft"
                      >
                        <ScanSearch aria-hidden="true" className="size-4" strokeWidth={1.9} />
                        Periksa
                      </Link>
                    </span>
                  </Row>
                );
              })}
            </Table>
          )}
        </div>

        <p className="pt-8 text-[12px] text-text-muted">
          Platform membantu administrasi dan tidak menggantikan Bea Cukai. Jenis pemberitahuan pabean, klasifikasi, dan persyaratan ditentukan EXIM sesuai ketentuan yang berlaku. Dokumen di atas bukan Faktur Pajak atau dokumen BC.
        </p>
      </div>
    </section>
  );
}

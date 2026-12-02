"use client";

import { useMemo, useState } from "react";
import { panel } from "../../components/ui/styles";
import { useMessages } from "../publik/kontak/messages";
import { fmtStamp } from "../workshop/ui";
import { PageHead } from "./ui";

/** Kotak masuk admin: pesan dari halaman Kontak dan formulir "kabar pembukaan" di footer. */
export default function PesanView() {
  const all = useMessages();
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...all]
      .filter((m) => !t || `${m.nama} ${m.kontak} ${m.topik} ${m.pesan} ${m.peran}`.toLowerCase().includes(t))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [all, q]);

  return (
    <div className="flex flex-col gap-7">
      <PageHead title="Pesan" desc="Pesan dari halaman Kontak dan permintaan kabar dari footer. Balas lewat email atau WhatsApp yang ditinggalkan pengirim." />
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="cari-pesan" className="sr-only">
          Cari pesan
        </label>
        <input id="cari-pesan" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, kontak, atau isi pesan" className="h-11 w-full max-w-[420px] rounded-[2px] border border-border bg-card px-3.5 text-[14px] outline-none placeholder:text-text-muted focus:border-brand" />
        <p className="text-[13px] tabular-nums text-text-muted">
          {rows.length} dari {all.length} pesan
        </p>
      </div>
      {rows.length === 0 ? (
        <p className={`${panel} p-6 text-[15px] text-text-muted`}>{all.length ? "Tidak ada pesan yang cocok." : "Belum ada pesan masuk."}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((m) => (
            <li key={m.id} className={`${panel} flex flex-col gap-2 p-5`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="text-[15px] font-semibold">{m.nama}</p>
                <p className="text-[12px] text-text-muted">{fmtStamp(m.createdAt)}</p>
              </div>
              <p className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-text-muted">
                <span>{m.kontak}</span>
                {m.peran && <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[12px] font-medium text-brand">{m.peran}</span>}
                {m.topik && <span className="rounded-full bg-brand-soft/70 px-2.5 py-0.5 text-[12px] text-text">{m.topik}</span>}
              </p>
              <p className="whitespace-pre-line text-[14px] leading-6 text-text-soft">{m.pesan}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

import { useId, useMemo, useState } from "react";
import { FileSearch } from "lucide-react";
import Title from "./Title";
import { bukaKalender } from "../../components/ui/kalender";
import NegaraSelect from "../../components/ui/NegaraSelect";
import { inputBox, panel } from "../../components/ui/styles";
import type { LotCustoms } from "../../lib/domain/types";
import { Field, Grid, Select } from "../akun/FormParts";
import { customsComplete, customsOf, saveLotCustoms, useLotCustomsStore } from "./lotdoc";
import { useMyLots } from "../umkm/katalog/lots-cloud";
import { useKepabeanan, useRiwayatExim } from "../exim/lot-exim";

const ASAL = [
  { v: "domestik", t: "Domestik" },
  { v: "impor", t: "Impor" },
];

const hsValid = (v: string) => /^\d{4}([.\s]?\d{2}){0,3}$/.test(v.trim());
const KUNCI = "cursor-not-allowed select-none bg-line/50 text-text-muted";

/**
 * Data kepabeanan satu lot. Diisi pabrik, dikonfirmasi EXIM. Isian kosong terisi dari pemeriksaan EXIM sebelumnya;
 * nomor dokumen dan angka khas lot tidak pernah terisi otomatis: kosong berarti dokumen menulis "Menunggu".
 * `readOnly`: hanya menampilkan data yang tersimpan (halaman pesanan), tanpa bisa diubah.
 */
export default function LotCustomsForm({ slug, title, by, readOnly = false }: { slug: string; title: string; by: "pabrik" | "exim"; readOnly?: boolean }) {
  const id = useId();
  // Data diambil langsung dari penyimpanan, jadi tetap tampil setelah halaman dimuat ulang. Perubahan yang sedang diketik
  // ada di `edit`; selama belum ada, isian mengikuti data tersimpan. Negara asal diusulkan "Indonesia" bila asal bahan domestik.
  const store = useLotCustomsStore();
  const stored = useMemo(() => {
    const d = customsOf(store, slug);
    return d.asalBahan === "domestik" && !d.negaraAsal.trim() ? { ...d, negaraAsal: "Indonesia" } : d;
  }, [store, slug]);
  const [edit, setEdit] = useState<LotCustoms | null>(null);
  const c = readOnly ? stored : (edit ?? stored);
  const setC = (fn: (p: LotCustoms) => LotCustoms) => setEdit((cur) => fn(cur ?? stored));
  const lotIni = useMyLots().find((l) => l.slug === slug);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  // isian kosong terisi dari pemeriksaan EXIM sebelumnya; HS Code dikunci (EXIM boleh membukanya lewat "Ubah")
  const riwayat = useRiwayatExim(lotIni?.material, slug);
  const { nilai: cEff, diisiOtomatis, sentuh } = useKepabeanan(c, readOnly ? null : riwayat);
  const [hsBuka, setHsBuka] = useState(false);
  const hsKunci = readOnly || by === "pabrik" ? true : diisiOtomatis("hsCode") && !hsBuka;
  const gray = readOnly ? KUNCI : "";

  const set = <K extends keyof LotCustoms>(k: K, v: LotCustoms[K]) => {
    sentuh(k);
    setC((p) => ({ ...p, [k]: v }));
    setErrs((p) => ({ ...p, [k]: "" }));
  };
  const setDok = (k: "jenis" | "nomor" | "tanggal", v: string) => setC((p) => ({ ...p, dokPemasukan: { ...p.dokPemasukan, [k]: v } }));
  const fid = (k: string) => `${id}-${k}`;

  const save = async () => {
    const e: Record<string, string> = {};
    if (cEff.hsCode.trim() && !hsValid(cEff.hsCode)) e.hsCode = "HS Code terdiri dari 4 sampai 10 angka, mis. 6310.10.00.";
    if (cEff.kemasanJumlah.trim() && !/^\d+$/.test(cEff.kemasanJumlah.trim())) e.kemasanJumlah = "Isi angka.";
    if (cEff.beratKotor.trim() && !/^\d+([.,]\d+)?$/.test(cEff.beratKotor.trim())) e.beratKotor = "Isi angka.";
    setErrs(e);
    if (Object.keys(e).length) {
      setNote("Periksa isian yang ditandai.");
      return;
    }
    setNote("Menyimpan data lot...");
    const ok = await saveLotCustoms(slug, cEff);
    if (!ok) {
      setNote("Gagal menyimpan data lot ke server. Coba lagi.");
      return;
    }
    setEdit(null); // setelah tersimpan, isian mengikuti data tersimpan lagi
    setNote(customsComplete(cEff) ? "Data lot tersimpan." : "Data lot tersimpan. HS Code, negara asal, dan asal bahan masih perlu diisi.");
  };

  return (
    <section aria-label="Data kepabeanan lot" className={`${panel} flex flex-col gap-5 p-[25px]`}>
      <div className="flex flex-col gap-1">
        <Title icon={FileSearch}>Data kepabeanan lot</Title>
        <p className="max-w-[640px] text-[13px] leading-5 text-text-muted">
          {title}.{" "}
          {readOnly
            ? "Hanya dibaca di sini. Data ini diisi saat menambah lot dan dikonfirmasi EXIM di menu Pemeriksaan EXIM."
            : `${by === "pabrik" ? "Diisi pabrik, lalu dikonfirmasi EXIM." : "Dikonfirmasi EXIM; pabrik mengisi data awalnya."} ${
                riwayat
                  ? `HS Code, negara asal, asal bahan, dan jenis kemasan terisi dari pemeriksaan EXIM sebelumnya (lot ${riwayat.dari}) bila masih kosong. Periksa lagi sebelum menyimpan.`
                  : "Belum ada pemeriksaan EXIM sebelumnya yang bisa dipakai untuk mengisi otomatis."
              }`}
        </p>
      </div>
      <Grid>
        <Field
          label="HS Code"
          error={errs.hsCode}
          hint={
            diisiOtomatis("hsCode")
              ? `Dari pemeriksaan EXIM sebelumnya (lot ${riwayat?.dari}).${by === "pabrik" ? " Tidak bisa diubah di sini." : ""}`
              : readOnly
                ? undefined
                : by === "pabrik"
                  ? "Diisi EXIM saat memeriksa lot. Belum ada riwayat untuk bahan ini."
                  : "Pos tarif barang. Klasifikasi akhir ditentukan EXIM."
          }
          htmlFor={fid("hs")}
        >
          <input
            id={fid("hs")}
            className={`${inputBox} tabular-nums ${hsKunci ? KUNCI : ""}`}
            value={cEff.hsCode}
            onChange={(e) => set("hsCode", e.target.value)}
            disabled={hsKunci}
            aria-invalid={!!errs.hsCode}
          />
          {!readOnly && by === "exim" && hsKunci && (
            <button type="button" onClick={() => setHsBuka(true)} className="w-fit text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
              Ubah HS Code
            </button>
          )}
        </Field>
        <Field label="Negara asal" htmlFor={fid("negara")}>
          <NegaraSelect id={fid("negara")} value={cEff.negaraAsal} onChange={(v) => set("negaraAsal", v)} disabled={readOnly} />
        </Field>
        <Field label="Asal bahan" htmlFor={fid("asal")}>
          <Select
            id={fid("asal")}
            value={cEff.asalBahan}
            disabled={readOnly}
            onChange={(v) => {
              sentuh("asalBahan");
              sentuh("negaraAsal");
              setC((p) => ({ ...p, asalBahan: v as LotCustoms["asalBahan"], negaraAsal: v === "domestik" && !(p.negaraAsal.trim() || cEff.negaraAsal.trim()) ? "Indonesia" : p.negaraAsal || cEff.negaraAsal }));
            }}
            options={ASAL}
            placeholder="Pilih asal bahan"
          />
        </Field>
        <Field label="Berat kotor (kg)" error={errs.beratKotor} hint={readOnly ? undefined : "Berat bersama kemasan."} htmlFor={fid("kotor")}>
          <input id={fid("kotor")} className={`${inputBox} tabular-nums ${gray}`} inputMode="decimal" value={c.beratKotor} onChange={(e) => set("beratKotor", e.target.value)} disabled={readOnly} aria-invalid={!!errs.beratKotor} />
        </Field>
        <Field label="Jenis kemasan" htmlFor={fid("kemJenis")}>
          <input id={fid("kemJenis")} className={`${inputBox} ${gray}`} placeholder={readOnly ? undefined : "Contoh: karung, bal"} value={cEff.kemasanJenis} onChange={(e) => set("kemasanJenis", e.target.value)} disabled={readOnly} />
        </Field>
        <Field label="Jumlah kemasan" error={errs.kemasanJumlah} htmlFor={fid("kemJml")}>
          <input id={fid("kemJml")} className={`${inputBox} tabular-nums ${gray}`} inputMode="numeric" value={c.kemasanJumlah} onChange={(e) => set("kemasanJumlah", e.target.value)} disabled={readOnly} aria-invalid={!!errs.kemasanJumlah} />
        </Field>
      </Grid>
      <div className="flex flex-col gap-3">
        <p className="text-[14px] font-medium leading-[17px]">Dokumen pemasukan bahan</p>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Jenis dokumen" htmlFor={fid("dokJenis")}>
            <input id={fid("dokJenis")} className={`${inputBox} ${gray}`} value={c.dokPemasukan.jenis} onChange={(e) => setDok("jenis", e.target.value)} disabled={readOnly} />
          </Field>
          <Field label="Nomor" htmlFor={fid("dokNo")}>
            <input id={fid("dokNo")} className={`${inputBox} ${gray}`} value={c.dokPemasukan.nomor} onChange={(e) => setDok("nomor", e.target.value)} disabled={readOnly} />
          </Field>
          <Field label="Tanggal" htmlFor={fid("dokTgl")}>
            <input id={fid("dokTgl")} type="date" onClick={bukaKalender} className={`${inputBox} ${gray}`} value={c.dokPemasukan.tanggal} onChange={(e) => setDok("tanggal", e.target.value)} disabled={readOnly} />
          </Field>
        </div>
      </div>
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={save} className="h-11 rounded-[2px] border border-brand px-5 text-[14px] font-medium text-brand transition-colors hover:bg-brand-soft">
            Simpan data lot
          </button>
          <p role="status" className="min-h-4 text-[13px] text-text-muted">
            {note}
          </p>
        </div>
      )}
    </section>
  );
}

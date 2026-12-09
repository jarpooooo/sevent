"use client";

import { bukaKalender } from "../../components/ui/kalender";
import { AnimatePresence, m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "../../components/ui/icons";
import { inputBox, panel } from "../../components/ui/styles";
import {
  CATEGORIES, CATEGORY_HELP, type Category, type Grade, GRADE_HELP, GRADES, isMaterialConnect, type LotCustoms,
  type Material, MATERIALS,
} from "../../lib/domain/types";
import { assessGrade, type GradeMeasure, gradeLine } from "../../lib/domain/grading";
import { num, rupiah } from "../../lib/format";
import { uploadMediaImage } from "../../lib/supabase-storage";
import { customsComplete, EMPTY_CUSTOMS, saveLotCustoms } from "./lotdoc";
import { useKepabeanan, useRiwayatExim } from "../exim/lot-exim";
import FotoSlot from "./FotoSlot";
import VideoField from "../../components/ui/VideoField";
import NegaraSelect from "../../components/ui/NegaraSelect";
import KanalJual, { KANAL_AWAL, type Kanal, kanalErrors } from "./KanalJual";
import { readSession } from "../auth/session";
import { useProfil } from "../akun/profil";
import { saveCloudLot } from "../umkm/katalog/lots-cloud";
import { useAkses } from "../auth/akses";
import { AksesBanner } from "../workshop/ui";

const EASE = [0.16, 1, 0.3, 1] as const;

const CHECKS = [
  "Foto seluruh lot jelas",
  "Tekstur dan ukuran terlihat",
  "Ada benda pembanding ukuran",
  "Kode lot terbaca di foto",
] as const;

const FOTO = [
  { label: "Foto seluruh lot", hint: "Tampak keseluruhan tumpukan." },
  { label: "Tekstur dan ukuran", hint: "Dekat, dengan ukuran potongan terlihat." },
  { label: "Foto skala", hint: "Dengan benda pembanding ukuran." },
  { label: "Foto kode lot", hint: "Label atau kode batch terbaca." },
] as const;

const MAX_MB = 8;

const digits = (s: string) => Number(s.replace(/\D/g, "")) || 0;
/** Angka ukur: kosong atau bukan angka = belum diisi (bukan 0). */
const ukur = (s: string) => {
  const v = Number(s.trim().replace(",", "."));
  return s.trim() && Number.isFinite(v) ? v : undefined;
};

/** Satu isian: label, kolom, lalu pesan galat berikut konteksnya tepat di bawah kolom. */
function Field({
  label, children, className = "", error, fid,
}: { label: string; children: React.ReactNode; className?: string; error?: string; fid?: string }) {
  return (
    <div id={fid} className={`flex scroll-mt-28 flex-col gap-1.5 ${className}`}>
      <span className="text-[12px] font-medium text-text-muted">{label}</span>
      {children}
      {error && (
        <p role="alert" className="text-[13px] leading-[17px] text-text-soft">
          {error}
        </p>
      )}
    </div>
  );
}

/** Kode batch otomatis: dua huruf bahan, lalu penanda unik dari waktu dan angka acak. */
const kodeBatch = (material: string, seed: string) =>
  seed ? `${material.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase()}-${seed}` : "";
const newSeed = () => `${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`.toUpperCase();

type Galat = Partial<Record<"bahan" | "p" | "l" | "m" | "w" | "pct" | "grade" | "berat" | "moq" | "lokasi" | "foto", string>>;
/** Urutan isian seperti di halaman, dipakai untuk melompat ke isian pertama yang belum benar. */
const URUT: (keyof Galat | "harga")[] = ["bahan", "p", "l", "m", "w", "pct", "grade", "berat", "moq", "lokasi", "foto", "harga"];

const panelIn = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } };

/** Tombol pilih atau ganti thumbnail (kotaknya sudah ada di pratinjau). */
function ThumbButton({ url, onFile }: { url: string | null; onFile: (f: File | undefined) => void }) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[2px] border border-brand px-3 text-[13px] font-medium text-brand transition-colors hover:bg-brand-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand"
    >
      <ImagePlus aria-hidden="true" className="size-3.5" strokeWidth={1.9} />
      {url ? "Ganti thumbnail" : "Pilih thumbnail"}
      <input
        id={id}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </label>
  );
}

export default function TambahLotView() {
  const id = useId();
  const profil = useProfil("pabrik");
  const router = useRouter();

  // penanda kode batch dibuat setelah tampil di browser, supaya sama dengan hasil render awal
  const [seed, setSeed] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setSeed(newSeed()), 0);
    return () => window.clearTimeout(t);
  }, []);
  const [bahan, setBahan] = useState("Perca katun polos");
  const [category, setCategory] = useState<Category>("Sisa potongan");
  const [material, setMaterial] = useState<Material>("Katun");
  // Grade C-E dipilih setelah penilaian Perca gratis; A/B selalu dari hasil ukur
  const [gradeCde, setGradeCde] = useState<Grade>("C");
  const [ukuran, setUkuran] = useState({ shape: "potongan" as "potongan" | "gulungan", p: "35", l: "35", m: "", w: "", pct: "100" });
  const [defect, setDefect] = useState<NonNullable<GradeMeasure["defect"]>>("bersih");
  const [hazard, setHazard] = useState(false);
  const setU = (k: keyof typeof ukuran, v: string) => setUkuran((u) => ({ ...u, [k]: v }));
  const [berat, setBerat] = useState("300 kg");
  const [moq, setMoq] = useState("5 kg");
  const [lokasi, setLokasi] = useState("Kab. Bantul, DI Yogyakarta");
  const [kanal, setKanal] = useState<Kanal>(KANAL_AWAL);
  const [tried, setTried] = useState(false);
  // Foto bukti (4 slot) dan thumbnail pratinjau. Kosong dulu: kotak placeholder, lalu tombol pilih foto.
  const [fotos, setFotos] = useState<(string | null)[]>([null, null, null, null]);
  const [thumb, setThumb] = useState<string | null>(null);
  const [video, setVideo] = useState<string | undefined>(undefined);
  const [fotoErr, setFotoErr] = useState("");
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const [checks, setChecks] = useState<boolean[]>([false, false, false, false]);
  const [sent, setSent] = useState(false);
  // Data kepabeanan lot (opsional di sini; bisa dilengkapi lagi dari detail pesanan). Tidak ada isian bawaan.
  const [kb, setKb] = useState<LotCustoms>(EMPTY_CUSTOMS);
  // HS Code, negara asal, asal bahan, dan jenis kemasan terisi dari pemeriksaan EXIM sebelumnya (lot lolos terakhir)
  const riwayat = useRiwayatExim(material);
  const { nilai: kbEff, diisiOtomatis, sentuh } = useKepabeanan(kb, riwayat);
  const setK = <K extends keyof LotCustoms>(k: K, v: LotCustoms[K]) => {
    sentuh(k);
    setKb((p) => ({ ...p, [k]: v }));
  };
  const setKDok = (k: "jenis" | "nomor" | "tanggal", v: string) => setKb((p) => ({ ...p, dokPemasukan: { ...p.dokPemasukan, [k]: v } }));

  const kg = digits(berat) || 25;

  const pj = ukur(ukuran.p), lb = ukur(ukuran.l);
  const nilai = assessGrade({
    shape: ukuran.shape,
    usablePct: ukur(ukuran.pct),
    pieceCm: pj != null && lb != null ? [pj, lb] : undefined,
    rollM: ukur(ukuran.m),
    widthPct: ukur(ukuran.w),
    defect,
    hazard,
  });
  const gradeAB = nilai.result === "A" || nilai.result === "B";
  const graded = gradeAB || nilai.result === "connect";
  const grade: Grade = gradeAB ? (nilai.result as Grade) : gradeCde;
  const connect = isMaterialConnect({ category, grade });
  const codeShort = kodeBatch(material, seed);
  const moqKg = digits(moq) || 5;

  // Isian wajib. Pesannya hanya tampil setelah tombol kirim ditekan, tepat di bawah isian yang bersangkutan.
  const galat: Galat = {};
  if (!bahan.trim()) galat.bahan = "Isi nama bahan, misalnya Perca katun polos. Nama ini tampil di katalog UMKM.";
  if (ukuran.shape === "potongan") {
    if (pj == null || pj <= 0) galat.p = "Isi panjang bidang utuh terbesar dalam cm, misalnya 35. Dipakai untuk menentukan grade.";
    if (lb == null || lb <= 0) galat.l = "Isi lebar bidang utuh terbesar dalam cm, misalnya 35. Dipakai untuk menentukan grade.";
  } else {
    if (ukur(ukuran.m) == null) galat.m = "Isi panjang kain utuh dalam meter, misalnya 2,5. Dipakai untuk menentukan grade.";
    if (ukur(ukuran.w) == null) galat.w = "Isi lebar efektif sebagai persen dari lebar asli, misalnya 80.";
  }
  const pctV = ukur(ukuran.pct);
  if (pctV == null) galat.pct = "Isi persen luas yang layak dipakai, misalnya 90.";
  else if (pctV < 0 || pctV > 100) galat.pct = "Isi angka 0 sampai 100. Persen ini bagian kain yang masih layak pakai.";
  if (nilai.result === "tahan") galat.grade = "Grade belum bisa ditetapkan karena lot ditahan. Periksa lagi cacat dan kontaminasi di atas sebelum mengirim.";
  if (digits(berat) <= 0) galat.berat = "Isi berat total lot dalam kg, misalnya 300 kg.";
  if (digits(moq) <= 0) galat.moq = "Isi minimal pembelian dalam kg, misalnya 5 kg.";
  else if (digits(berat) > 0 && digits(moq) > digits(berat)) galat.moq = `Minimal pembelian tidak boleh lebih besar dari berat total (${num(digits(berat))} kg).`;
  const lokasiBagian = lokasi.split(",").map((x) => x.trim()).filter(Boolean);
  if (lokasiBagian.length < 2) galat.lokasi = "Isi kabupaten atau kota, lalu provinsi, dipisah koma. Contoh: Kab. Bantul, DI Yogyakarta.";
  if (!fotos[0]) galat.foto = "Unggah foto seluruh lot. UMKM melihat foto ini sebelum membeli.";
  const galatHarga = kanalErrors(kanal, connect);
  const tampil: Galat = tried ? galat : {};
  const jumlahGalat = Object.keys(galat).length + Object.keys(galatHarga).length;

  const toggleCheck = (i: number) => setChecks((c) => c.map((v, k) => (k === i ? !v : v)));

  /** Terima satu berkas gambar: coba simpan ke Supabase Storage, fallback ke alamat sementara di browser. */
  const uploadFoto = async (file: File | undefined): Promise<string | null> => {
    if (!file) return null;
    setFotoErr("Mengunggah foto...");
    const res = await uploadMediaImage(file, "lots", { maxMb: MAX_MB, localFallback: "object-url" });
    if (!res.ok) {
      setFotoErr(res.error);
      return null;
    }
    setFotoErr("");
    if (res.via === "local" && res.url.startsWith("blob:")) urls.current.push(res.url);
    return res.url;
  };
  const setFoto = async (i: number, file: File | undefined) => {
    const u = await uploadFoto(file);
    if (!u) return;
    setFotos((f) => f.map((v, k) => (k === i ? u : v)));
    setChecks((c) => c.map((v, k) => (k === i ? true : v))); // slot terisi = butir checklist yang sesuai tercentang
  };
  const clearFoto = (i: number) => {
    setFotos((f) => f.map((v, k) => (k === i ? null : v)));
    setChecks((c) => c.map((v, k) => (k === i ? false : v)));
  };
  // Thumbnail: pilihan sendiri, atau foto seluruh lot bila belum memilih, atau placeholder.
  const thumbUrl = thumb ?? fotos[0];

  const akses = useAkses();
  const [aksesNote, setAksesNote] = useState("");
  const submit = () => {
    if (akses.ok === false) {
      setAksesNote(akses.tahan === "admin" ? "Profil pabrikmu belum disetujui admin, jadi lot belum bisa dikirim." : "Verifikasi email dulu sebelum mengirim lot.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setTried(true);
    const pertama = URUT.find((k) => (k === "harga" ? galatHarga.harga : galat[k]));
    if (pertama) {
      const el = document.getElementById(`${id}-${pertama}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.querySelector<HTMLElement>("input:not([type=file]), select")?.focus({ preventScroll: true });
      return;
    }
    const uid = readSession()?.uid;
    const photo = thumbUrl ?? fotos[0]!;
    if (!codeShort) return; // kode batch dibuat sesaat setelah halaman tampil
    if (!uid) {
      setFotoErr("Masuk dulu sebagai pabrik untuk menambah lot.");
      return;
    }
    if ([photo, fotos[1], fotos[2], fotos[3]].some((u) => u && (u.startsWith("blob:") || u.startsWith("data:")))) {
      setFotoErr("Foto belum tersimpan di penyimpanan online. Periksa koneksi lalu unggah ulang.");
      return;
    }
    const title = bahan.trim() || "Lot baru";
    const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "lot"}-${Date.now().toString(36)}`;
    const [kota, ...sisa] = lokasi.split(",").map((x) => x.trim()).filter(Boolean);
    const belum = "Belum diisi pabrik";
    saveCloudLot({
      slug,
      code: codeShort,
      title,
      category,
      material,
      grade,
      unit: "kg",
      moq: moqKg,
      stock: kg,
      capacity: kg,
      origin: (kota ?? "").replace(/^(Kab\.|Kabupaten|Kota)\s+/i, ""),
      province: sisa.join(", "),
      model: "tetap",
      ...(connect ? {} : { price: digits(kanal.harga) }),
      photo,
      ...(video ? { video } : {}),
      ...(fotos[1] || fotos[2] || fotos[3]
        ? { gallery: { ...(fotos[1] ? { tekstur: fotos[1] } : {}), ...(fotos[2] ? { skala: fotos[2] } : {}), ...(fotos[3] ? { kode: fotos[3] } : {}) } }
        : {}),
      focus: "50% 50%",
      alt: `Foto lot ${title}`,
      spec: { jenis: title, komposisi: belum, ukuran: belum, warna: belum, kondisi: belum, kontaminasi: belum },
      notes: `Lot ${category.toLowerCase()} ${material.toLowerCase()} grade ${grade} dari pabrik.`,
      ownerId: uid,
      ownerName: profil?.business || readSession()?.name || "",
      // lot baru menunggu EXIM; tayang di katalog UMKM setelah EXIM pabrik meloloskannya
      status: "menunggu",
      held: 0,
      createdAt: new Date().toISOString(),
    });
    saveLotCustoms(slug, kbEff);
    setSent(true);
    window.setTimeout(() => router.push("/lot-saya"), 1400);
  };

  return (
    <section aria-label="Tambah lot" className="pt-[72px] leading-[1.23]">
      <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-9 sm:px-10 lg:px-16">
        {akses.ok === false && <AksesBanner tahan={akses.tahan} className="mb-6" />}
        {aksesNote && <p role="alert" className="mb-4 text-[13px] text-text-soft">{aksesNote}</p>}
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
        >
          <div className="flex flex-col gap-2.5">
            <h1 className="font-display text-[clamp(34px,4vw,44px)] leading-[1.09] tracking-[-0.03em]">Tambah lot</h1>
            <p className="max-w-[700px] text-[15px] text-text-muted">
              Isi data lot dan unggah bukti lapangan. Halaman lot tampil di Katalog setelah kami periksa.
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={submit}
            disabled={sent}
            className="h-[45px] shrink-0 rounded-[2px] bg-brand px-[22px] text-[14px] font-medium text-surface transition-colors hover:bg-brand-hover disabled:opacity-70"
          >
            {sent ? "Terkirim ke EXIM, dibuka di Lot saya" : "Kirim untuk diperiksa"}
          </motion.button>
        </motion.header>
        {tried && jumlahGalat > 0 && (
          <p role="alert" className="mt-4 text-[13px] text-text-soft">
            {jumlahGalat} isian belum lengkap. Pesannya ada tepat di bawah tiap isian yang perlu diperbaiki.
          </p>
        )}

        <motion.div
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } } }}
          className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,800px)_minmax(0,480px)]"
        >
          <div className="flex flex-col gap-6">
            {/* Data lot */}
            <motion.section variants={panelIn} aria-label="Data lot" className={`${panel} flex flex-col gap-5 p-[25px]`}>
              <h2 className="text-[18px] font-medium">Data lot</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Kode batch">
                  <input className={`${inputBox} cursor-not-allowed select-none bg-line/50 tabular-nums text-text-muted`} value={codeShort} disabled aria-label="Kode batch" aria-describedby={`${id}-kode`} />
                  <p id={`${id}-kode`} className="text-[13px] leading-[17px] text-text-muted">
                    Dibuat otomatis dan unik untuk lot ini. Tidak perlu diisi.
                  </p>
                </Field>
                <Field label="Nama bahan" fid={`${id}-bahan`} error={tampil.bahan}>
                  <input className={inputBox} value={bahan} onChange={(e) => setBahan(e.target.value)} aria-label="Nama bahan" aria-invalid={!!tampil.bahan} />
                </Field>
              </div>

              <div>
                <span className="block text-[12px] font-medium text-text-muted">Kategori</span>
                <div role="radiogroup" aria-label="Kategori" className="mt-2 flex flex-wrap gap-2">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={category === c}
                      onClick={() => setCategory(c)}
                      className={`h-9 rounded-[2px] px-4 text-[13px] font-medium transition-colors duration-300 ${
                        category === c ? "bg-brand text-surface" : "bg-brand-soft text-brand hover:bg-brand-soft/70"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[13px] text-text-muted">{CATEGORY_HELP[category]}</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Subkategori bahan">
                  <select
                    className={inputBox}
                    value={material}
                    onChange={(e) => setMaterial(e.target.value as Material)}
                    aria-label="Subkategori bahan"
                  >
                    {MATERIALS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </Field>
                <div>
                  <span className="block text-[12px] font-medium text-text-muted">Grade</span>
                  <div role="radiogroup" aria-label="Grade" className="mt-1.5 flex gap-1.5">
                    {GRADES.map((g) => {
                      const on = graded && grade === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          // A/B terkunci ke hasil ukur; C-E hanya dipilih bila lot perlu penilaian Perca gratis
                          disabled={g <= "B" || nilai.result !== "connect"}
                          title={GRADE_HELP[g]}
                          onClick={() => setGradeCde(g)}
                          className={`h-9 w-10 rounded-[2px] text-[13px] font-medium transition-colors duration-300 disabled:cursor-not-allowed ${
                            on ? "bg-brand text-surface" : "bg-brand-soft text-brand enabled:hover:bg-brand-soft/70 disabled:opacity-50"
                          }`}
                        >
                          {g}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <fieldset id={`${id}-grade`} className="flex flex-col gap-4 border-t border-line pt-5">
                <legend className="sr-only">Pengukuran grade</legend>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-2 text-[12px] font-medium text-text-muted">Bentuk kain</span>
                  {(["potongan", "gulungan"] as const).map((sh) => (
                    <button
                      key={sh}
                      type="button"
                      aria-pressed={ukuran.shape === sh}
                      onClick={() => setU("shape", sh)}
                      className={`h-9 rounded-[2px] px-4 text-[13px] font-medium transition-colors duration-300 ${
                        ukuran.shape === sh ? "bg-brand text-surface" : "bg-brand-soft text-brand hover:bg-brand-soft/70"
                      }`}
                    >
                      {sh === "potongan" ? "Potongan" : "Sisa gulungan"}
                    </button>
                  ))}
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  {ukuran.shape === "potongan" ? (
                    <>
                      <Field label="Bidang utuh terbesar, panjang (cm)" fid={`${id}-p`} error={tampil.p}>
                        <input className={inputBox} value={ukuran.p} onChange={(e) => setU("p", e.target.value)} inputMode="decimal" aria-label="Panjang bidang utuh terbesar dalam cm" aria-invalid={!!tampil.p} />
                      </Field>
                      <Field label="Bidang utuh terbesar, lebar (cm)" fid={`${id}-l`} error={tampil.l}>
                        <input className={inputBox} value={ukuran.l} onChange={(e) => setU("l", e.target.value)} inputMode="decimal" aria-label="Lebar bidang utuh terbesar dalam cm" aria-invalid={!!tampil.l} />
                      </Field>
                    </>
                  ) : (
                    <>
                      <Field label="Panjang kain utuh (m)" fid={`${id}-m`} error={tampil.m}>
                        <input className={inputBox} value={ukuran.m} onChange={(e) => setU("m", e.target.value)} inputMode="decimal" aria-label="Panjang kain utuh dalam meter" aria-invalid={!!tampil.m} />
                      </Field>
                      <Field label="Lebar efektif (% lebar asli)" fid={`${id}-w`} error={tampil.w}>
                        <input className={inputBox} value={ukuran.w} onChange={(e) => setU("w", e.target.value)} inputMode="decimal" aria-label="Lebar efektif dalam persen lebar asli" aria-invalid={!!tampil.w} />
                      </Field>
                    </>
                  )}
                  <Field label="Luas layak pakai (%)" fid={`${id}-pct`} error={tampil.pct}>
                    <input className={inputBox} value={ukuran.pct} onChange={(e) => setU("pct", e.target.value)} inputMode="decimal" aria-label="Persentase luas layak pakai" aria-invalid={!!tampil.pct} />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
                  <Field label="Cacat di bidang pakai">
                    <select className={inputBox} value={defect} onChange={(e) => setDefect(e.target.value as typeof defect)} aria-label="Cacat di bidang pakai">
                      <option value="bersih">Bersih, tanpa cacat</option>
                      <option value="tepi">Hanya di tepi, ikut dipotong</option>
                      <option value="lokal">Noda, lubang, atau sobek kecil yang bisa dihindari</option>
                    </select>
                  </Field>
                  <label className="flex min-h-9 items-center gap-2 text-[13px]">
                    <input type="checkbox" checked={hazard} onChange={(e) => setHazard(e.target.checked)} className="size-4 accent-brand" />
                    Ada jamur, kontaminasi, atau bau menyengat
                  </label>
                </div>
                <p role="status" className="rounded-[2px] bg-brand-soft px-3 py-2.5 text-[13px] text-brand">
                  <span className="font-medium">{gradeLine(nilai)}</span>
                  {nilai.result === "connect" && ". Pilih Grade C, D, atau E sesuai penilaian untuk Perca gratis."}
                  {nilai.result === "tahan" && ". Lot belum bisa dijual atau disalurkan sampai lolos pemeriksaan."}
                  {nilai.result === "belum" && ". Lengkapi ukuran dan luas layak pakai sebelum mengirim."}
                </p>
                {tampil.grade && (
                  <p id={`${id}-grade-err`} role="alert" className="-mt-2 text-[13px] leading-[17px] text-text-soft">
                    {tampil.grade}
                  </p>
                )}
              </fieldset>
              {graded && (
                <p className="-mt-2 text-[13px] text-text-muted">
                  Grade {grade}: {GRADE_HELP[grade]}.
                  {connect && " Lot ini masuk Perca gratis: Rp0, tanpa potongan marketplace, diantar pabrik."}
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Berat total" fid={`${id}-berat`} error={tampil.berat}>
                  <input className={inputBox} value={berat} onChange={(e) => setBerat(e.target.value)} aria-label="Berat total" inputMode="numeric" aria-invalid={!!tampil.berat} />
                </Field>
                <Field label={connect ? "Minimal pengambilan" : "MOQ per pembelian"} fid={`${id}-moq`} error={tampil.moq}>
                  <input className={inputBox} value={moq} onChange={(e) => setMoq(e.target.value)} aria-label={connect ? "Minimal pengambilan" : "MOQ per pembelian"} inputMode="numeric" aria-invalid={!!tampil.moq} />
                </Field>
                <Field label="Lokasi pabrik" fid={`${id}-lokasi`} error={tampil.lokasi}>
                  <input className={inputBox} value={lokasi} onChange={(e) => setLokasi(e.target.value)} aria-label="Lokasi pabrik" aria-invalid={!!tampil.lokasi} />
                </Field>
              </div>
            </motion.section>

            {/* Bukti lapangan */}
            <motion.section variants={panelIn} aria-label="Bukti lapangan" className={`${panel} flex flex-col gap-5 p-[25px]`}>
              <h2 className="text-[18px] font-medium">Bukti lapangan</h2>
              <p className="text-[13px] text-text-muted">
                Foto ini tampil di halaman lot. UMKM melihat kondisi bahan sebelum membeli.
              </p>

              <ul id={`${id}-foto`}className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
                {FOTO.map((f, i) => (
                  <li key={f.label} className="min-w-0">
                    <FotoSlot label={f.label} hint={f.hint} url={fotos[i]} onFile={(file) => setFoto(i, file)} onClear={() => clearFoto(i)} />
                  </li>
                ))}
              </ul>
              <p role="alert" className="min-h-4 text-[13px] leading-4 text-text-soft">
                {fotoErr || tampil.foto}
              </p>

              <VideoField label="Video lot" hint="Tunjukkan tumpukan dari dekat, mp4, webm, atau mov" value={video} onChange={setVideo} folder="lots" />

              <fieldset>
                <legend className="block text-[12px] font-medium leading-[15px] text-text-muted">Checklist sebelum kirim</legend>
                <ul className="mt-2.5 flex flex-col gap-2.5">
                  {CHECKS.map((c, i) => (
                    <li key={c}>
                      <label className="flex w-fit cursor-pointer items-center gap-[10px] text-[14px] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand">
                        <input type="checkbox" checked={checks[i]} onChange={() => toggleCheck(i)} className="sr-only" />
                        <span
                          aria-hidden="true"
                          className={`flex size-[18px] items-center justify-center rounded-[2px] border transition-colors ${
                            checks[i] ? "border-brand bg-brand text-on-dark" : "border-line bg-card"
                          }`}
                        >
                          {checks[i] && (
                            <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M2.5 6.2 5 8.6 9.5 3.6" />
                            </svg>
                          )}
                        </span>
                        <span className={checks[i] ? "" : "text-text-muted"}>{c}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            </motion.section>

            {/* Harga dan jalur distribusi */}
            <motion.div variants={panelIn} id={`${id}-harga`} className="scroll-mt-28">
              <KanalJual k={kanal} connect={connect} onChange={setKanal} errors={tried ? galatHarga : {}} />
            </motion.div>

            {/* Data kepabeanan */}
            <motion.section variants={panelIn} aria-label="Data kepabeanan lot" className={`${panel} flex flex-col gap-5 p-[25px]`}>
              <h2 className="text-[18px] font-medium">Data kepabeanan lot</h2>
              <p className="text-[13px] text-text-muted">
                Dipakai di laporan pendukung kepabeanan. Boleh dikosongkan dulu; EXIM mengonfirmasi.
                {riwayat
                  ? ` HS Code, negara asal, asal bahan, dan jenis kemasan terisi dari pemeriksaan EXIM sebelumnya (lot ${riwayat.dari}). Periksa lagi, dan ubah yang berbeda untuk lot ini.`
                  : " Belum ada pemeriksaan EXIM sebelumnya yang bisa dipakai untuk mengisi otomatis."}
              </p>
              <div>
                <span className="block text-[12px] font-medium text-text-muted">Data minimal untuk dokumen</span>
                <ul aria-label="Kelengkapan data minimal" className="mt-2 flex gap-1.5">
                  {[
                    ["HS Code", !!kbEff.hsCode.trim()],
                    ["Negara asal", !!kbEff.negaraAsal.trim()],
                    ["Asal bahan", !!kbEff.asalBahan],
                  ].map(([t, ok], i) => (
                    <motion.li
                      key={t as string}
                      className="flex flex-col gap-1.5"
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.35, ease: EASE, delay: 0.5 + i * 0.05 }}
                    >
                      <span aria-hidden="true" className={`block h-7 w-[76px] rounded-[2px] transition-colors duration-300 ${ok ? "bg-brand" : "bg-brand-soft"}`} />
                      <span className="text-[11px] text-text-muted">
                        {t as string}
                        <span className="sr-only">{ok ? ", terisi" : ", belum terisi"}</span>
                      </span>
                    </motion.li>
                  ))}
                </ul>
                <p className="mt-2 text-[13px] text-text-muted">
                  {customsComplete(kbEff) ? "Data minimal lengkap." : "Tiga ubin hijau berarti HS Code, negara asal, dan asal bahan sudah diisi."}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="HS Code">
                  <input
                    className={`${inputBox} cursor-not-allowed select-none bg-line/50 tabular-nums text-text-muted`}
                    value={kbEff.hsCode}
                    disabled
                    aria-label="HS Code"
                    aria-describedby={`${id}-hs`}
                  />
                  <p id={`${id}-hs`} className="text-[13px] leading-[17px] text-text-muted">
                    {diisiOtomatis("hsCode")
                      ? `Dari pemeriksaan EXIM sebelumnya (lot ${riwayat?.dari}). Tidak bisa diubah di sini.`
                      : "Diisi EXIM saat memeriksa lot. Belum ada riwayat untuk bahan ini."}
                  </p>
                </Field>
                <Field label="Negara asal">
                  <NegaraSelect value={kbEff.negaraAsal} onChange={(v) => setK("negaraAsal", v)} />
                </Field>
                <Field label="Asal bahan">
                  <select className={inputBox} value={kbEff.asalBahan} onChange={(e) => setK("asalBahan", e.target.value as LotCustoms["asalBahan"])} aria-label="Asal bahan">
                    <option value="">Pilih</option>
                    <option value="domestik">Domestik</option>
                    <option value="impor">Impor</option>
                  </select>
                </Field>
                <Field label="Jenis kemasan">
                  <input className={inputBox} value={kbEff.kemasanJenis} onChange={(e) => setK("kemasanJenis", e.target.value)} aria-label="Jenis kemasan" placeholder="Contoh: karung" />
                </Field>
                <Field label="Jumlah kemasan">
                  <input className={inputBox} value={kb.kemasanJumlah} onChange={(e) => setK("kemasanJumlah", e.target.value.replace(/\D/g, ""))} aria-label="Jumlah kemasan" inputMode="numeric" />
                </Field>
                <Field label="Berat kotor (kg)">
                  <input className={inputBox} value={kb.beratKotor} onChange={(e) => setK("beratKotor", e.target.value)} aria-label="Berat kotor" inputMode="decimal" />
                </Field>
                <Field label="Dokumen pemasukan, jenis">
                  <input className={inputBox} value={kb.dokPemasukan.jenis} onChange={(e) => setKDok("jenis", e.target.value)} aria-label="Jenis dokumen pemasukan" />
                </Field>
                <Field label="Nomor">
                  <input className={inputBox} value={kb.dokPemasukan.nomor} onChange={(e) => setKDok("nomor", e.target.value)} aria-label="Nomor dokumen pemasukan" />
                </Field>
                <Field label="Tanggal">
                  <input type="date" onClick={bukaKalender} className={inputBox} value={kb.dokPemasukan.tanggal} onChange={(e) => setKDok("tanggal", e.target.value)} aria-label="Tanggal dokumen pemasukan" />
                </Field>
              </div>
            </motion.section>
          </div>

          {/* Pratinjau */}
          <motion.aside variants={panelIn} aria-label="Pratinjau halaman lot" className={`${panel} flex flex-col p-[25px] lg:sticky lg:top-[96px]`}>
            <h2 className="text-[18px] font-medium">Pratinjau halaman lot</h2>
            <p className="mt-4 text-[13px] text-text-muted">Begini lot tampil di Katalog setelah diperiksa.</p>

            <div className={`relative mt-4 h-[250px] overflow-hidden rounded-[2px] ${thumbUrl ? "bg-inverse" : "border border-dashed border-border-strong bg-brand-soft/50"}`}>
              {thumbUrl ? (
                <>
                  <Image unoptimized src={thumbUrl} alt="Thumbnail lot di Katalog" fill sizes="430px" className="object-cover" />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[2px] ring-1 ring-inset ring-black/10" />
                </>
              ) : (
                <div className="absolute inset-0 grid place-items-center">
                  <div className="flex flex-col items-center gap-2 text-text-muted">
                    <ImagePlus aria-hidden="true" className="size-9" strokeWidth={1.4} />
                    <p className="text-[13px]">Thumbnail belum ada</p>
                  </div>
                </div>
              )}
              <span className="absolute left-0 top-0 flex h-7 w-[150px] items-center bg-panel px-3 text-[12px] font-medium">Belum tayang</span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ThumbButton
                url={thumb}
                onFile={async (f) => {
                  const u = await uploadFoto(f);
                  if (u) setThumb(u);
                }}
              />
              {thumb && (
                <button type="button" onClick={() => setThumb(null)} className="h-9 rounded-[2px] px-2.5 text-[13px] font-medium text-text-muted transition-colors hover:text-text">
                  {fotos[0] ? "Pakai foto seluruh lot" : "Hapus thumbnail"}
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[12px] leading-[15px] text-text-muted">
              {thumb ? "Thumbnail pilihanmu." : fotos[0] ? "Memakai foto seluruh lot. Pilih foto lain bila mau menggantinya." : "Isi foto seluruh lot atau pilih thumbnail sendiri."}
            </p>

            <p className="mt-4 text-[12px] text-text-muted">
              Lot {codeShort}, Pabrik Contoh, {lokasi.split(",")[0]}
            </p>
            <p className="font-display mt-4 text-[26px] leading-[28px] tracking-[-0.02em]">{bahan || "Nama bahan"}</p>
            <p className="mt-4 text-[13px] text-text-muted">
              {connect ? "Perca gratis" : "Bahan pilihan"}, {category}, {material}, {graded ? `grade ${grade}` : nilai.label.toLowerCase()},{" "}
              {connect ? "min. ambil" : "MOQ"} {num(moqKg)} kg
            </p>
            {connect ? (
              <p className="mt-4 flex items-baseline gap-1.5">
                <span className="font-display text-[32px] leading-[35px] tracking-[-0.02em] text-brand">Gratis</span>
                <span className="text-[14px] text-text-muted">Rp0 / kg</span>
              </p>
            ) : (
              <p className="mt-4 flex items-end gap-1.5">
                <span className="font-display text-[32px] leading-[35px] tabular-nums tracking-[-0.02em] text-brand">
                  {digits(kanal.harga) ? rupiah(digits(kanal.harga)) : "Rp0"}
                </span>
                <span className="pb-0.5 text-[14px] text-text-muted">/ kg</span>
              </p>
            )}
            <p className="mt-4 rounded-[2px] bg-brand-soft px-3 py-[8px] text-[12px] font-medium leading-[15px] text-brand">
              {connect
                ? "Disalurkan lewat jalur perca gratis (Rp0), tanpa potongan marketplace, diantar pabrik"
                : "Pembelian kecil 5 sampai 25 kg dilayani lebih dulu"}
            </p>

            <div className="mt-4">
              <span className="block text-[12px] font-medium text-text-muted">Status halaman</span>
              <ol className="mt-2 flex gap-1">
                {(["Draf", "Dikirim", "Diperiksa EXIM", "Tayang"] as const).map((s, i) => {
                  const done = i < 2 || (sent && i === 2);
                  return (
                    <li
                      key={s}
                      aria-current={done && i === (sent ? 2 : 1) ? "step" : undefined}
                      className={`flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-[2px] px-1 text-[12px] font-medium transition-colors duration-500 ${
                        done ? "bg-brand text-surface" : "border border-dashed border-brand text-brand"
                      }`}
                    >
                      {s}
                    </li>
                  );
                })}
              </ol>
              <p className="mt-4 text-[12px] text-text-muted">
                Lot tayang di katalog UMKM setelah EXIM pabrik memeriksa data kepabeanannya dan meloloskannya, di menu Pemeriksaan EXIM.
              </p>
            </div>

            <AnimatePresence>
              {sent && (
                <motion.p
                  role="status"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-4 text-[13px] text-text-soft"
                >
                  Lot terkirim ke EXIM. Lot saya menampilkannya dengan status Menunggu EXIM sampai diloloskan.
                </motion.p>
              )}
            </AnimatePresence>
          </motion.aside>
        </motion.div>

        <div className="flex items-center justify-between gap-4 pt-10">
          <Link href="/lot-saya" className="flex items-center gap-1.5 text-[13px] font-medium text-brand hover:text-brand-hover">
            <Icon name="arrow-left" size={14} />
            Kembali ke Lot saya
          </Link>
        </div>
      </div>
    </section>
  );
}

"use client";

import { Building2, Circle, CircleCheck, FileText, Landmark, MapPin, ReceiptText, Save, Send, ShieldCheck, Store, Upload, UserRound } from "lucide-react";
import { AnimatePresence, m as motion } from "motion/react";
import { useId, useState, type ReactNode } from "react";
import { useSafeReducedMotion } from "../../components/motion/useSafeReducedMotion";
import { inputBox } from "../../components/ui/styles";
import { PROVINSI } from "../../lib/domain/wilayah";
import type { Account, Role } from "../auth/session";
import { removeBukti, saveBukti } from "./bukti";
import { Field, Grid, Section, Select } from "./FormParts";
import ProfilHero from "./ProfilHero";
import SectionNav, { type NavItem } from "./SectionNav";
import { notify } from "../notif/store";
import {
  emailValid,
  initialProfil,
  isKawasanBerikat,
  nibValid,
  npwpValid,
  phoneValid,
  type Profil,
  rekeningValid,
  saveProfil,
  SEKTOR_LABEL,
  type SektorPabrik,
} from "./profil";

const EASE = [0.16, 1, 0.3, 1] as const;
/** Bagian profil yang diperiksa Admin. Mengubahnya setelah pengajuan dicatat, dan setelah terverifikasi memicu cek ulang. */
const verifData = (p: Profil): Record<string, string> => ({
  "Nama usaha": p.business.trim(),
  NIB: (p.nib ?? "").replace(/\D/g, ""),
  NPWP: (p.npwp ?? "").replace(/\D/g, ""),
  "Izin Kawasan Berikat": `${isKawasanBerikat(p.pabrik) ? "ya" : "tidak"}|${p.pabrik?.nomorIzinKB?.trim() ?? ""}`,
  "Kantor pabean": p.pabrik?.kantorPabean?.trim() ?? "",
  "Berkas bukti": [...p.docs].sort().join("|"),
});
const changedVerifData = (a: Profil, b: Profil) => {
  const x = verifData(a);
  const y = verifData(b);
  return Object.keys(x).filter((k) => x[k] !== y[k]);
};

const ghost =
  "rounded-[2px] border border-border-strong px-[22px] py-3.5 text-[14px] font-medium transition-colors hover:bg-brand-soft";

const STEPS_UMKM = ["Identitas", "Bukti usaha", "Kebutuhan material", "Cek admin"];
const STEPS_PABRIK = ["Identitas", "Izin dan bukti usaha", "Cek admin"];

type Errs = Partial<Record<string, string>>;
/** "pengguna" = peserta workshop: seperti staf (tanpa data usaha), jabatan opsional. */
type Kind = "umkm" | "pabrik" | "staf" | "pengguna";

const simple = (k: Kind) => k === "staf" || k === "pengguna";

const PROV_OPTS = PROVINSI.map((p) => ({ v: p, t: p }));
const SEKTOR_OPTS = (Object.keys(SEKTOR_LABEL) as Exclude<SektorPabrik, "">[]).map((k) => ({ v: k, t: SEKTOR_LABEL[k] }));

function check(f: Profil, verify: boolean, kind: Kind): Errs {
  const e: Errs = {};
  if (!f.person.trim()) e.person = "Isi nama lengkap.";
  if (!simple(kind) && !f.business.trim()) e.business = kind === "pabrik" ? "Isi nama pabrik." : "Isi nama usaha.";
  if (!f.phone.trim()) e.phone = "Isi nomor telepon.";
  else if (!phoneValid(f.phone)) e.phone = "Nomor tidak valid. Contoh: 0812 3456 7890.";
  if (!(f.email ?? "").trim()) e.email = "Isi email.";
  else if (!emailValid(f.email ?? "")) e.email = "Format email belum benar.";
  if ((kind === "pabrik" || kind === "staf") && !(f.jabatan ?? "").trim()) {
    e.jabatan = "Isi jabatan. Dipakai di kolom tanda tangan dokumen.";
  }
  if ((f.kodePos ?? "").trim() && !/^\d{5}$/.test((f.kodePos ?? "").trim())) e.kodePos = "Kode pos terdiri dari 5 angka.";
  if (!simple(kind)) {
    if (!f.address.trim()) e.address = "Isi alamat lengkap.";
    if (!(f.provinsi ?? "").trim()) e.provinsi = "Pilih provinsi.";
    if (f.nib.trim() && !nibValid(f.nib)) e.nib = "NIB terdiri dari 13 angka.";
    if ((f.npwp ?? "").trim() && !npwpValid(f.npwp ?? "")) e.npwp = "NPWP terdiri dari 15 atau 16 angka.";
    if ((f.rekening?.nomor ?? "").trim() && !rekeningValid(f.rekening?.nomor ?? "")) e.rekNo = "Nomor rekening 6 sampai 20 angka.";
    const tel = f.pabrik?.picTelepon ?? "";
    if (tel.trim() && !phoneValid(tel)) e.picTelepon = "Nomor tidak valid.";
  }
  if (verify && !simple(kind)) {
    if (!(f.kota ?? "").trim()) e.kota = "Isi kota atau kabupaten.";
    if (kind === "umkm" && !nibValid(f.nib) && f.docs.length === 0) {
      e.docs = "Belum punya NIB? Unggah minimal satu bukti usaha lain, mis. foto tempat produksi atau katalog produk.";
    }
  }
  if (verify && kind === "umkm") {
    if (!f.needs?.fabric.trim()) e.fabric = "Isi jenis kain yang kamu cari.";
    if (!/^\d+$/.test((f.needs?.monthlyKg ?? "").trim())) e.monthlyKg = "Isi kapasitas beli per bulan dalam kg (angka).";
  }
  if (verify && kind === "pabrik") {
    const kb = isKawasanBerikat(f.pabrik);
    if (!nibValid(f.nib)) e.nib = "Wajib diisi untuk verifikasi pabrik (13 angka dari OSS).";
    if (!(f.npwp ?? "").trim()) e.npwp = "Isi NPWP pabrik. Dipakai di invoice.";
    if (!f.pabrik?.sektor) e.sektor = "Pilih kegiatan usaha pabrik.";
    if (kb && !(f.pabrik?.nomorIzinKB ?? "").trim()) e.izin = "Wajib diisi untuk pabrik Kawasan Berikat.";
    if (kb && !(f.pabrik?.kantorPabean ?? "").trim()) e.kantor = "Wajib diisi untuk pabrik Kawasan Berikat.";
    if (!(f.rekening?.bank ?? "").trim()) e.bank = "Isi nama bank.";
    if (!(f.rekening?.nomor ?? "").trim()) e.rekNo = "Isi nomor rekening.";
    if (!(f.rekening?.atasNama ?? "").trim()) e.rekNama = "Isi nama pemilik rekening.";
  }
  return e;
}

/** Daftar data yang dipakai dokumen dan apakah sudah terisi. */
function readiness(f: Profil, kind: Kind) {
  const ok = (v?: string) => !!v?.trim();
  if (kind === "pabrik") {
    const kb = isKawasanBerikat(f.pabrik);
    return [
      ["Nama, alamat, dan telepon pabrik", ok(f.business) && ok(f.address) && ok(f.phone)],
      ["NPWP", ok(f.npwp)],
      ["NIB 13 angka (wajib)", nibValid(f.nib)],
      ...(kb
        ? ([
            ["Nomor izin fasilitas Kawasan Berikat (wajib KB)", ok(f.pabrik?.nomorIzinKB)],
            ["Kantor pabean pengawas (wajib KB)", ok(f.pabrik?.kantorPabean)],
          ] as [string, boolean][])
        : ([["Izin Kawasan Berikat dan kantor pabean (opsional, non-KB)", true]] as [string, boolean][])),
      ["Jabatan penanda tangan", ok(f.jabatan)],
      ["Rekening pencairan dana", ok(f.rekening?.nomor) && ok(f.rekening?.bank) && ok(f.rekening?.atasNama)],
    ] as [string, boolean][];
  }
  return [
    ["Nama usaha, alamat, dan telepon", ok(f.business) && ok(f.address) && ok(f.phone)],
    ["Alamat kirim", ok(f.alamatKirim) || ok(f.address)],
    ["NIB atau NPWP (jika relevan)", ok(f.nib) || ok(f.npwp)],
    ["Email kontak", ok(f.email)],
  ] as [string, boolean][];
}

export default function ProfilForm({
  role,
  a,
  saved,
  notif,
  onLogout,
}: {
  role: Role;
  a: Account;
  saved: Profil | null;
  notif: ReactNode;
  onLogout: () => void;
}) {
  const id = useId();
  const reduce = useSafeReducedMotion();
  const kind: Kind = role === "pabrik" ? "pabrik" : role === "umkm" ? "umkm" : role === "pengguna" ? "pengguna" : "staf";
  const isPabrik = kind === "pabrik";
  const [f, setF] = useState<Profil>(() => initialProfil(a, saved));
  const [errs, setErrs] = useState<Errs>({});
  const [note, setNote] = useState("");
  const [confirmKey, setConfirmKey] = useState("");

  const clear = (...ks: string[]) => setErrs((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !ks.includes(k))));
  const set = <K extends keyof Profil>(k: K, v: Profil[K], ...also: string[]) => {
    setF((p) => ({ ...p, [k]: v }));
    clear(String(k), ...also);
  };
  const setUsaha = (k: "jenis" | "produk" | "lamaTahun" | "pekerja" | "akun", v: string) =>
    setF((p) => ({ ...p, usaha: { jenis: "", produk: "", lamaTahun: "", pekerja: "", akun: "", ...p.usaha, [k]: v } }));
  const setPabrik = (k: "sektor" | "jenisSisa" | "nomorIzinKB" | "kantorPabean" | "picNama" | "picTelepon" | "jamAmbil" | "eximNama" | "eximJabatan", v: string, ...also: string[]) => {
    setF((p) => ({
      ...p,
      pabrik: { sektor: "", kawasanBerikat: isKawasanBerikat(p.pabrik), jenisSisa: "", nomorIzinKB: "", kantorPabean: "", picNama: "", picTelepon: "", jamAmbil: "", ...p.pabrik, [k]: v } as NonNullable<Profil["pabrik"]>,
    }));
    clear(...also);
  };
  const setKawasanBerikat = (v: boolean) => {
    setF((p) => ({
      ...p,
      pabrik: { sektor: "", jenisSisa: "", nomorIzinKB: "", kantorPabean: "", picNama: "", picTelepon: "", jamAmbil: "", ...p.pabrik, kawasanBerikat: v } as NonNullable<Profil["pabrik"]>,
    }));
    if (!v) clear("izin", "kantor");
  };
  const setRek = (k: "bank" | "nomor" | "atasNama", v: string, ...also: string[]) => {
    setF((p) => ({ ...p, rekening: { bank: "", nomor: "", atasNama: "", ...p.rekening, [k]: v } }));
    clear(...also);
  };
  const setNeed = (k: "fabric" | "minSize" | "monthlyKg" | "budget", v: string) => {
    setF((p) => ({ ...p, needs: { fabric: "", minSize: "", monthlyKg: "", budget: "", ...p.needs, [k]: v } }));
    clear("fabric", "monthlyKg");
  };

  const submitted = !!f.submittedAt && !!saved?.submittedAt;
  const approved = submitted && !!f.approvedAt;
  const base = check(f, false, kind);
  const idOk = !base.person && !base.business && !base.phone && !base.address && !base.email;
  const proofOk = isPabrik ? nibValid(f.nib) : nibValid(f.nib) || f.docs.length > 0;
  const kb = isKawasanBerikat(f.pabrik);
  const legalOk =
    npwpValid(f.npwp ?? "") &&
    !!f.pabrik?.sektor &&
    (!kb || (!!f.pabrik?.nomorIzinKB.trim() && !!f.pabrik?.kantorPabean.trim()));
  const needsOk = !!f.needs?.fabric.trim() && /^\d+$/.test((f.needs?.monthlyKg ?? "").trim());
  const STEPS = isPabrik ? STEPS_PABRIK : STEPS_UMKM;
  const flags = isPabrik
    ? [idOk, idOk && proofOk && legalOk, approved]
    : [idOk, idOk && proofOk, idOk && proofOk && needsOk, approved];
  const state = (i: number) => {
    if (flags[i]) return "done";
    return i === flags.findIndex((d) => !d) ? "now" : "next";
  };

  const save = (verify: boolean) => {
    const e = check(f, verify, kind);
    setErrs(e);
    const keys = Object.keys(e);
    if (keys.length) {
      setNote(verify ? "Lengkapi data yang ditandai dulu." : "Periksa isian yang ditandai.");
      const el = document.getElementById(`${id}-${keys[0]}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
      return;
    }
    const now = new Date().toISOString();
    // Data yang diperiksa Admin boleh diubah kapan saja. Bila profil sudah diajukan, perubahannya dicatat untuk Admin;
    // bila sudah terverifikasi, mengubahnya mengembalikan status ke "menunggu cek" (perlu persetujuan ulang).
    const changed = !verify && saved?.submittedAt ? changedVerifData(saved, f) : [];
    if (changed.length && saved?.approvedAt && confirmKey !== changed.join()) {
      setConfirmKey(changed.join());
      setNote(`Mengubah ${changed.join(", ")} membuat akunmu diperiksa ulang oleh Admin. Klik Simpan profil sekali lagi untuk melanjutkan.`);
      return;
    }
    setConfirmKey("");
    let next: Profil = verify ? { ...f, submittedAt: now } : f;
    if (changed.length) {
      const fields = Array.from(new Set([...(saved?.perubahan?.fields ?? []), ...changed]));
      next = { ...next, perubahan: { at: now, fields }, ...(saved?.approvedAt ? { approvedAt: undefined, submittedAt: now } : {}) };
    }
    saveProfil(role, next);
    setF(next);
    if (!simple(kind) && (verify || changed.length)) {
      const siapa = f.business.trim() || f.person.trim() || "Akun";
      notify("admin", verify ? "Verifikasi menunggu" : "Data verifikasi diubah", verify ? `${siapa} (${kind === "pabrik" ? "pabrik" : "UMKM"}) mengirim data untuk diperiksa.` : `${siapa} mengubah ${changed.join(", ")}. Periksa ulang datanya.`, `/admin/${kind === "pabrik" ? "pabrik" : "umkm"}`);
    }
    setNote(
      verify
        ? "Data terkirim. Admin Kainara memeriksa data dan bukti usahamu."
        : changed.length
          ? saved?.approvedAt
            ? "Tersimpan. Karena data verifikasi berubah, akunmu diperiksa ulang oleh Admin."
            : "Tersimpan. Admin akan memeriksa data terbaru."
          : "Profil tersimpan di akunmu.",
    );
  };

  const addDocs = (list: FileList | null) => {
    if (!list) return;
    const files = Array.from(list);
    const names = files.map((x) => x.name);
    setF((p) => ({ ...p, docs: Array.from(new Set([...p.docs, ...names])) }));
    clear("docs");
    // isi berkas disimpan di browser ini supaya Admin bisa memeriksanya; yang terlalu besar hanya tercatat namanya
    void Promise.all(files.map((x) => saveBukti(kind, x))).then((r) => {
      if (r.some((ok) => !ok)) setNote("Sebagian berkas terlalu besar atau bukan JPG, PNG, PDF kecil, jadi hanya namanya yang dicatat.");
    });
  };

  const fid = (k: string) => `${id}-${k}`;
  const sameAddr = f.alamatKirim === undefined;
  const ready = simple(kind) ? [] : readiness(f, kind);

  // Kelengkapan per bagian: dasar glyph mozaik, daftar isi, dan meteran di kepala halaman.
  const okv = (v?: string) => !!v?.trim();
  const count = (list: boolean[]) => ({ done: list.filter(Boolean).length, total: list.length });
  const cDiri = count([okv(f.person), simple(kind) || okv(f.business), phoneValid(f.phone), emailValid(f.email ?? ""), ...(kind === "umkm" || kind === "pengguna" ? [] : [okv(f.jabatan)])]);
  const cUsaha = count([okv(f.usaha?.jenis), okv(f.usaha?.produk), okv(f.usaha?.lamaTahun), okv(f.usaha?.pekerja), okv(f.usaha?.akun)]);
  const cPabrik = count([!!f.pabrik?.sektor, okv(f.pabrik?.jenisSisa), okv(f.pabrik?.picNama), okv(f.pabrik?.picTelepon), okv(f.pabrik?.jamAmbil), okv(f.pabrik?.eximNama), okv(f.pabrik?.eximJabatan)]);
  const cAlamat = count([okv(f.address), okv(f.kota), okv(f.provinsi), ...(kind === "pengguna" ? [/^\d{5}$/.test((f.kodePos ?? "").trim())] : []), ...(kind === "umkm" ? [sameAddr || okv(f.alamatKirim)] : [])]);
  const cPajak = count(
    isPabrik
      ? kb
        ? [npwpValid(f.npwp ?? ""), okv(f.pabrik?.nomorIzinKB), okv(f.pabrik?.kantorPabean)]
        : [npwpValid(f.npwp ?? "")]
      : [npwpValid(f.npwp ?? "")],
  );
  const cRek = count([okv(f.rekening?.bank), rekeningValid(f.rekening?.nomor ?? ""), okv(f.rekening?.atasNama)]);
  const cVerif = count(kind === "umkm" ? [proofOk, okv(f.needs?.fabric), /^\d+$/.test((f.needs?.monthlyKg ?? "").trim())] : [proofOk]);
  const navItems: NavItem[] = [
    { id: "diri", label: "Data diri", ...cDiri, seed: 3, icon: UserRound },
    ...(kind === "umkm" ? [{ id: "usaha", label: "Tentang usahamu", ...cUsaha, seed: 7, icon: Store }] : []),
    ...(isPabrik ? [{ id: "pabrik", label: "Tentang pabrikmu", ...cPabrik, seed: 11, icon: Building2 }] : []),
    ...(kind === "pengguna" ? [{ id: "alamat", label: "Alamat pengiriman", ...cAlamat, seed: 5, icon: MapPin }] : []),
    ...(!simple(kind) ? [{ id: "alamat", label: "Alamat", ...cAlamat, seed: 5, icon: MapPin }, { id: "pajak", label: isPabrik ? "Pajak dan izin" : "Identitas pajak", ...cPajak, seed: 9, icon: ReceiptText }] : []),
    ...(isPabrik ? [{ id: "rekening", label: "Rekening", ...cRek, seed: 13, icon: Landmark }] : []),
    ...(!simple(kind) ? [{ id: "verifikasi", label: "Verifikasi", ...cVerif, seed: 17, icon: ShieldCheck }] : []),
  ];
  const totDone = navItems.reduce((n, i) => n + i.done, 0);
  const totAll = navItems.reduce((n, i) => n + i.total, 0);
  const pct = totAll ? Math.round((totDone / totAll) * 100) : 0;
  const heroStatus =
    simple(kind)
      ? null
      : approved
        ? { tone: "ok" as const, text: "Terverifikasi" }
        : submitted
          ? { tone: "wait" as const, text: "Menunggu cek admin" }
          : { tone: "idle" as const, text: "Belum dikirim" };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save(false);
      }}
      className="flex flex-col gap-10"
    >
      <ProfilHero
        a={a}
        role={role}
        name={f.person}
        business={simple(kind) ? "" : f.business}
        pct={pct}
        done={totDone}
        total={totAll}
        status={heroStatus}
        onLogout={onLogout}
      />

      <div className="grid gap-8 lg:grid-cols-[272px_minmax(0,1fr)] lg:gap-12">
        <aside className="flex min-w-0 flex-col gap-8 lg:sticky lg:top-24 lg:self-start">
          <SectionNav items={navItems} />
          {notif}
        </aside>

        <div className="flex min-w-0 flex-col gap-6">
      {/* ---------- Data diri ---------- */}
      <Section
        id="diri"
        icon={UserRound}
        done={cDiri.done}
        total={cDiri.total}
        seed={3}
        title="Data diri"
        desc={
          simple(kind)
            ? "Nama dan jabatan tercetak di kolom tanda tangan dokumen."
            : "Penanggung jawab usaha. Nama dan jabatan tercetak di kolom tanda tangan dokumen."
        }
      >
        <Grid>
          <Field label="Nama lengkap" error={errs.person} htmlFor={fid("person")}>
            <input id={fid("person")} className={inputBox} autoComplete="name" value={f.person} onChange={(e) => set("person", e.target.value)} aria-invalid={!!errs.person} />
          </Field>
          <Field
            label={kind === "umkm" || kind === "pengguna" ? "Jabatan, opsional" : "Jabatan"}
            error={errs.jabatan}
            hint={kind === "umkm" ? "Contoh: pemilik." : kind === "pengguna" ? "Contoh: mahasiswa, penjahit lepas." : "Contoh: manajer produksi."}
            htmlFor={fid("jabatan")}
          >
            <input id={fid("jabatan")} className={inputBox} autoComplete="organization-title" value={f.jabatan ?? ""} onChange={(e) => set("jabatan", e.target.value)} aria-invalid={!!errs.jabatan} />
          </Field>
          {!simple(kind) && (
            <Field label={isPabrik ? "Nama pabrik" : "Nama usaha"} error={errs.business} htmlFor={fid("business")}>
              <input
                id={fid("business")}
                className={inputBox}
                autoComplete="organization"
                placeholder={isPabrik ? "Contoh: CV Tekstil Maju" : "Contoh: Sari Jahit Rumahan"}
                value={f.business}
               
                onChange={(e) => set("business", e.target.value)}
                aria-invalid={!!errs.business}
              />
            </Field>
          )}
          <Field label="Nomor telepon" error={errs.phone} hint="Nomor aktif untuk dihubungi pabrik atau admin." htmlFor={fid("phone")}>
            <input id={fid("phone")} className={inputBox} type="tel" inputMode="tel" autoComplete="tel" placeholder="0812 3456 7890" value={f.phone} onChange={(e) => set("phone", e.target.value)} aria-invalid={!!errs.phone} />
          </Field>
          <Field label="Email" error={errs.email} hint="Tampil di invoice sebagai kontak. Bawaannya email akun masuk." htmlFor={fid("email")}>
            <input id={fid("email")} className={inputBox} type="email" autoComplete="email" value={f.email ?? ""} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errs.email} />
          </Field>
        </Grid>
      </Section>

      {/* ---------- Detail usaha UMKM ---------- */}
      {kind === "umkm" && (
        <Section id="usaha" icon={Store} done={cUsaha.done} total={cUsaha.total} seed={7} title="Tentang usahamu" desc="Membantu pabrik memahami kebutuhanmu. Semua boleh dikosongkan.">
          <Grid>
            <Field label="Jenis usaha" htmlFor={fid("ujenis")}>
              <input id={fid("ujenis")} className={inputBox} placeholder="Contoh: konveksi, penjahit rumahan" value={f.usaha?.jenis ?? ""} onChange={(e) => setUsaha("jenis", e.target.value)} />
            </Field>
            <Field label="Produk utama" htmlFor={fid("uproduk")}>
              <input id={fid("uproduk")} className={inputBox} placeholder="Contoh: tas, seragam, aksesori" value={f.usaha?.produk ?? ""} onChange={(e) => setUsaha("produk", e.target.value)} />
            </Field>
            <Field label="Lama usaha (tahun)" htmlFor={fid("ulama")}>
              <input id={fid("ulama")} className={`${inputBox} tabular-nums`} inputMode="numeric" value={f.usaha?.lamaTahun ?? ""} onChange={(e) => setUsaha("lamaTahun", e.target.value.replace(/\D/g, ""))} />
            </Field>
            <Field label="Jumlah pekerja" htmlFor={fid("upekerja")}>
              <input id={fid("upekerja")} className={`${inputBox} tabular-nums`} inputMode="numeric" value={f.usaha?.pekerja ?? ""} onChange={(e) => setUsaha("pekerja", e.target.value.replace(/\D/g, ""))} />
            </Field>
            <Field label="Akun usaha" hint="Instagram, marketplace, atau situs." htmlFor={fid("uakun")} className="sm:col-span-2">
              <input id={fid("uakun")} className={inputBox} placeholder="Contoh: @sarijahit" value={f.usaha?.akun ?? ""} onChange={(e) => setUsaha("akun", e.target.value)} />
            </Field>
          </Grid>
        </Section>
      )}

      {/* ---------- Detail pabrik ---------- */}
      {isPabrik && (
        <Section id="pabrik" icon={Building2} done={cPabrik.done} total={cPabrik.total} seed={11} title="Tentang pabrikmu" desc="Menentukan jenis lot yang kamu jual dan siapa yang menyerahkan barang.">
          <Grid>
            <Field label="Kegiatan usaha" error={errs.sektor} htmlFor={fid("sektor")}>
              <Select id={fid("sektor")} value={f.pabrik?.sektor ?? ""} onChange={(v) => setPabrik("sektor", v, "sektor")} options={SEKTOR_OPTS} placeholder="Pilih kegiatan usaha" invalid={!!errs.sektor} />
            </Field>
            <Field label="Jenis sisa produksi utama" htmlFor={fid("jenisSisa")}>
              <input id={fid("jenisSisa")} className={inputBox} placeholder="Contoh: perca cutting denim" value={f.pabrik?.jenisSisa ?? ""} onChange={(e) => setPabrik("jenisSisa", e.target.value)} />
            </Field>
            <Field label="Petugas lapangan" hint="Yang menyerahkan atau mengantar barang ke pembeli." htmlFor={fid("picNama")}>
              <input id={fid("picNama")} className={inputBox} value={f.pabrik?.picNama ?? ""} onChange={(e) => setPabrik("picNama", e.target.value)} />
            </Field>
            <Field label="Telepon petugas lapangan" error={errs.picTelepon} htmlFor={fid("picTelepon")}>
              <input id={fid("picTelepon")} className={inputBox} type="tel" inputMode="tel" value={f.pabrik?.picTelepon ?? ""} onChange={(e) => setPabrik("picTelepon", e.target.value, "picTelepon")} aria-invalid={!!errs.picTelepon} />
            </Field>
            <Field label="Jam serah terima barang" hint="Contoh: Senin sampai Jumat, 08.00 sampai 15.00." htmlFor={fid("jamAmbil")} className="sm:col-span-2">
              <input id={fid("jamAmbil")} className={inputBox} value={f.pabrik?.jamAmbil ?? ""} onChange={(e) => setPabrik("jamAmbil", e.target.value)} />
            </Field>
            <Field label="Petugas EXIM" hint="Memeriksa pengeluaran barang. Tercetak sebagai pemeriksa di dokumen." htmlFor={fid("eximNama")}>
              <input id={fid("eximNama")} className={inputBox} value={f.pabrik?.eximNama ?? ""} onChange={(e) => setPabrik("eximNama", e.target.value)} />
            </Field>
            <Field label="Jabatan petugas EXIM" htmlFor={fid("eximJabatan")}>
              <input id={fid("eximJabatan")} className={inputBox} placeholder="Contoh: staf EXIM" value={f.pabrik?.eximJabatan ?? ""} onChange={(e) => setPabrik("eximJabatan", e.target.value)} />
            </Field>
          </Grid>
        </Section>
      )}

      {/* ---------- Alamat ---------- */}
      {(!simple(kind) || kind === "pengguna") && (
        <Section id="alamat" icon={MapPin} done={cAlamat.done} total={cAlamat.total} seed={5} title={isPabrik ? "Alamat pabrik" : kind === "pengguna" ? "Alamat pengiriman" : "Alamat usaha dan kirim"} {...(kind === "pengguna" ? { desc: "Jadi isian awal alamat tujuan saat kamu membeli produk. Tetap bisa diubah per pesanan." } : {})}>
          <Field
            label="Alamat lengkap"
            error={errs.address}
            hint={isPabrik ? "Jalan, kelurahan, kecamatan. Dipakai pembeli yang ambil sendiri dan di dokumen." : kind === "pengguna" ? "Jalan, nomor rumah, RT dan RW, kelurahan, kecamatan." : "Jalan, kelurahan, kecamatan. Tercetak sebagai alamat usaha di invoice."}
            htmlFor={fid("address")}
          >
            <textarea id={fid("address")} rows={3} className={`${inputBox} h-auto resize-y py-3 leading-5`} value={f.address} onChange={(e) => set("address", e.target.value)} aria-invalid={!!errs.address} />
          </Field>
          <Grid>
            <Field label="Kota atau kabupaten" error={errs.kota} htmlFor={fid("kota")}>
              <input id={fid("kota")} className={inputBox} autoComplete="address-level2" placeholder="Contoh: Bantul" value={f.kota ?? ""} onChange={(e) => set("kota", e.target.value)} aria-invalid={!!errs.kota} />
            </Field>
            <Field label="Provinsi" error={errs.provinsi} htmlFor={fid("provinsi")}>
              <Select id={fid("provinsi")} value={f.provinsi ?? ""} onChange={(v) => set("provinsi", v)} options={PROV_OPTS} placeholder="Pilih provinsi" invalid={!!errs.provinsi} />
            </Field>
            {kind === "pengguna" && (
              <Field label="Kode pos" error={errs.kodePos} htmlFor={fid("kodePos")}>
                <input id={fid("kodePos")} className={`${inputBox} tabular-nums sm:max-w-[180px]`} inputMode="numeric" autoComplete="postal-code" maxLength={5} placeholder="55711" value={f.kodePos ?? ""} onChange={(e) => set("kodePos", e.target.value.replace(/\D/g, ""))} aria-invalid={!!errs.kodePos} />
              </Field>
            )}
          </Grid>
          {kind === "umkm" && (
            <div className="flex flex-col gap-3">
              <label className="flex cursor-pointer items-center gap-2.5 text-[14px]">
                <input
                  type="checkbox"
                  checked={sameAddr}
                 
                  onChange={(e) => set("alamatKirim", e.target.checked ? undefined : "")}
                  className="size-4 accent-[var(--color-brand)]"
                />
                Alamat kirim sama dengan alamat usaha
              </label>
              {f.alamatKirim !== undefined && (
                <Field label="Alamat kirim" htmlFor={fid("alamatKirim")} hint="Dipakai sebagai tujuan di checkout dan dokumen pengiriman.">
                  <textarea id={fid("alamatKirim")} rows={2} className={`${inputBox} h-auto resize-y py-3 leading-5`} value={f.alamatKirim} onChange={(e) => set("alamatKirim", e.target.value)} />
                </Field>
              )}
            </div>
          )}
          {kind !== "pengguna" && (
          <p className="max-w-[520px] text-[12px] leading-[18px] text-text-muted">
            {isPabrik
              ? "Provinsi dan kota menentukan UMKM mana yang melihat lotmu di Katalog regional."
              : "Provinsi dan kota menentukan lot yang tampil di Katalog regional."}
          </p>
          )}
        </Section>
      )}

      {/* ---------- Perpajakan dan izin ---------- */}
      {!simple(kind) && (
        <Section
          id="pajak"
        icon={ReceiptText}
          done={cPajak.done}
          total={cPajak.total}
          seed={9}
          title={isPabrik ? "Perpajakan dan izin" : "Identitas perpajakan"}
          desc={
            isPabrik
              ? "NPWP dipakai di invoice. Izin Kawasan Berikat dan kantor pabean wajib diisi bila pabrik berstatus Kawasan Berikat, opsional untuk pabrik non-KB."
              : "Opsional. Hanya tercetak di invoice bila kamu mengisinya."
          }
        >
          {isPabrik && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-[14px] font-medium">Status Kawasan Berikat</legend>
              <div role="radiogroup" aria-label="Status Kawasan Berikat" className="grid gap-2.5 sm:grid-cols-2">
                {(
                  [
                    {
                      v: true,
                      t: "Pabrik Kawasan Berikat",
                      d: "Izin Kawasan Berikat dan kantor pabean wajib diisi.",
                    },
                    {
                      v: false,
                      t: "Bukan Kawasan Berikat",
                      d: "Izin Kawasan Berikat dan kantor pabean bersifat opsional.",
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={String(opt.v)}
                    type="button"
                    role="radio"
                    aria-checked={kb === opt.v}
                   
                    onClick={() => setKawasanBerikat(opt.v)}
                    className={`flex flex-col items-start gap-0.5 rounded-[2px] px-3.5 py-3 text-left transition-colors disabled:opacity-60 ${
                      kb === opt.v
                        ? "border-2 border-brand bg-brand-soft"
                        : "border border-border bg-card hover:bg-brand-soft/50"
                    }`}
                  >
                    <span className="text-[14px] font-medium text-text">{opt.t}</span>
                    <span className="text-[12px] leading-4 text-text-muted">{opt.d}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <Grid>
            <Field label={isPabrik ? "NPWP" : "NPWP, opsional"} error={errs.npwp} hint="15 atau 16 angka. Titik dan strip boleh." htmlFor={fid("npwp")}>
              <input id={fid("npwp")} className={`${inputBox} tabular-nums`} inputMode="numeric" value={f.npwp ?? ""} onChange={(e) => set("npwp", e.target.value)} aria-invalid={!!errs.npwp} />
            </Field>
            {isPabrik && (
              <Field
                label={kb ? "Nomor izin fasilitas Kawasan Berikat" : "Nomor izin fasilitas Kawasan Berikat, opsional"}
                error={errs.izin}
                hint={kb ? "Wajib untuk pabrik Kawasan Berikat." : "Opsional untuk pabrik di luar Kawasan Berikat. Boleh dikosongkan."}
                htmlFor={fid("izin")}
              >
                <input id={fid("izin")} className={inputBox} value={f.pabrik?.nomorIzinKB ?? ""} onChange={(e) => setPabrik("nomorIzinKB", e.target.value, "izin")} aria-invalid={!!errs.izin} />
              </Field>
            )}
            {isPabrik && (
              <Field
                label={kb ? "Kantor pabean pengawas" : "Kantor pabean pengawas, opsional"}
                error={errs.kantor}
                hint={kb ? "Kantor Bea Cukai yang mengawasi pabrik Kawasan Berikat." : "Opsional bila pabrik bukan Kawasan Berikat."}
                htmlFor={fid("kantor")}
                className="sm:col-span-2"
              >
                <input id={fid("kantor")} className={inputBox} value={f.pabrik?.kantorPabean ?? ""} onChange={(e) => setPabrik("kantorPabean", e.target.value, "kantor")} aria-invalid={!!errs.kantor} />
              </Field>
            )}
          </Grid>
        </Section>
      )}

      {/* ---------- Rekening pencairan (pabrik) ---------- */}
      {isPabrik && (
        <Section id="rekening" icon={Landmark} done={cRek.done} total={cRek.total} seed={13} title="Rekening pencairan dana" desc="Rekening tujuan pencairan dana penjualan. Pencairan dilakukan Kainara setelah barang diterima.">
          <Grid>
            <Field label="Bank" error={errs.bank} htmlFor={fid("bank")}>
              <input id={fid("bank")} className={inputBox} placeholder="Contoh: Bank Mandiri" value={f.rekening?.bank ?? ""} onChange={(e) => setRek("bank", e.target.value, "bank")} aria-invalid={!!errs.bank} />
            </Field>
            <Field label="Nomor rekening" error={errs.rekNo} htmlFor={fid("rekNo")}>
              <input id={fid("rekNo")} className={`${inputBox} tabular-nums`} inputMode="numeric" value={f.rekening?.nomor ?? ""} onChange={(e) => setRek("nomor", e.target.value, "rekNo")} aria-invalid={!!errs.rekNo} />
            </Field>
            <Field label="Atas nama" error={errs.rekNama} htmlFor={fid("rekNama")} className="sm:col-span-2">
              <input id={fid("rekNama")} className={inputBox} value={f.rekening?.atasNama ?? ""} onChange={(e) => setRek("atasNama", e.target.value, "rekNama")} aria-invalid={!!errs.rekNama} />
            </Field>
          </Grid>
        </Section>
      )}

      {/* ---------- Verifikasi ---------- */}
      {!simple(kind) && (
        <Section
          id="verifikasi"
        icon={ShieldCheck}
          done={cVerif.done}
          total={cVerif.total}
          seed={17}
          title="Verifikasi usaha"
          desc="Admin memeriksa bukti usahamu sebelum akun bisa bertransaksi."
          aside={
            <span className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium ${submitted && !approved ? "bg-warn-soft text-text" : "bg-brand-soft text-brand"}`}>
              {approved ? "Terverifikasi" : submitted ? "Menunggu cek admin" : "Belum dikirim"}
            </span>
          }
        >
          <ol aria-label="Jalur verifikasi" className={`grid gap-2 ${isPabrik ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"}`}>
            {STEPS.map((s, i) => {
              const st = state(i);
              return (
                <motion.li
                  key={s}
                  aria-current={st === "now" ? "step" : undefined}
                  className={`flex min-h-[72px] flex-col justify-end gap-0.5 rounded-[2px] px-3 py-2.5 transition-colors duration-500 ${
                    st === "done" ? "bg-brand text-on-dark" : st === "now" ? "bg-accent text-text" : "bg-brand-soft text-text-muted"
                  }`}
                  style={{ originX: 0 }}
                  initial={reduce ? false : { opacity: 0, scaleX: 0.5 }}
                  whileInView={{ opacity: 1, scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.55, ease: EASE, delay: reduce ? 0 : 0.1 + i * 0.1 }}
                >
                  <span className="text-[12px] leading-4 opacity-80">{st === "done" ? "Selesai" : st === "now" ? "Sekarang" : "Berikutnya"}</span>
                  <span className="text-[14px] font-medium leading-[17px]">{s}</span>
                </motion.li>
              );
            })}
          </ol>

          {kind === "umkm" && (
            <div className="flex flex-col gap-4">
              <p className="text-[14px] font-medium leading-[17px]">Kebutuhan material</p>
              {f.revisionNote && !submitted && (
                <p role="status" className="rounded-[2px] bg-warn-soft px-3.5 py-3 text-[13px] leading-5">
                  Catatan admin: {f.revisionNote}
                </p>
              )}
              <Grid>
                <Field label="Jenis kain yang dicari" error={errs.fabric} htmlFor={fid("fabric")}>
                  <input id={fid("fabric")} className={inputBox} placeholder="Contoh: denim, katun polos" value={f.needs?.fabric ?? ""} onChange={(e) => setNeed("fabric", e.target.value)} aria-invalid={!!errs.fabric} />
                </Field>
                <Field label="Ukuran minimum potongan" hint="Boleh kosong." htmlFor={fid("minsize")}>
                  <input id={fid("minsize")} className={inputBox} placeholder="Contoh: 20 cm" value={f.needs?.minSize ?? ""} onChange={(e) => setNeed("minSize", e.target.value)} />
                </Field>
                <Field label="Kapasitas beli per bulan (kg)" error={errs.monthlyKg} htmlFor={fid("monthlyKg")}>
                  <input id={fid("monthlyKg")} className={`${inputBox} tabular-nums`} inputMode="numeric" placeholder="Contoh: 40" value={f.needs?.monthlyKg ?? ""} onChange={(e) => setNeed("monthlyKg", e.target.value)} aria-invalid={!!errs.monthlyKg} />
                </Field>
                <Field label="Anggaran per bulan (Rp)" hint="Boleh kosong." htmlFor={fid("budget")}>
                  <input id={fid("budget")} className={`${inputBox} tabular-nums`} inputMode="numeric" placeholder="Contoh: 500000" value={f.needs?.budget ?? ""} onChange={(e) => setNeed("budget", e.target.value)} />
                </Field>
              </Grid>
            </div>
          )}

          {isPabrik && f.revisionNote && !submitted && (
            <p role="status" className="rounded-[2px] bg-warn-soft px-3.5 py-3 text-[13px] leading-5">
              Catatan admin: {f.revisionNote}
            </p>
          )}

          <Field
            label={isPabrik ? "Nomor Induk Berusaha (NIB)" : "Nomor Induk Berusaha (NIB), opsional"}
            error={errs.nib}
            hint={
              isPabrik
                ? "Wajib untuk verifikasi pabrik. 13 angka dari dokumen NIB (OSS)."
                : "13 angka, ada di dokumen NIB dari OSS. Belum punya? Cukup unggah bukti usaha lain di bawah."
            }
            htmlFor={fid("nib")}
          >
            <input id={fid("nib")} className={`${inputBox} tabular-nums sm:max-w-[320px]`} inputMode="numeric" autoComplete="off" placeholder="1234567890123" value={f.nib} onChange={(e) => set("nib", e.target.value)} aria-invalid={!!errs.nib} />
          </Field>

          <div className="flex flex-col gap-2">
            <p className="text-[14px] font-medium leading-[17px]">
              {isPabrik ? "Dokumen pendukung pabrik (opsional)" : "Bukti usaha"}
            </p>
            <ul className="flex flex-col gap-2">
              {f.docs.map((d) => (
                <li key={d} className="flex items-center justify-between gap-3 rounded-[2px] border border-line bg-card px-4 py-2.5 text-[14px]">
                  <span className="min-w-0 truncate">{d}</span>
                  {(
                    <button type="button" onClick={() => {
                      removeBukti(kind, d);
                      set("docs", f.docs.filter((x) => x !== d));
                    }} className="shrink-0 text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover" aria-label={`Hapus ${d}`}>
                      Hapus
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {(
              <label
                htmlFor={fid("docs")}
                className={`flex cursor-pointer flex-col items-center gap-1 rounded-[2px] border border-dashed px-4 py-6 text-center transition-colors hover:bg-brand-soft/50 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${errs.docs ? "border-text" : "border-brand"}`}
              >
                <Upload aria-hidden="true" className="size-5 text-brand" strokeWidth={1.8} />
                <span className="text-[14px] font-medium text-brand">
                  {isPabrik ? "Pilih dokumen pendukung pabrik" : "Pilih berkas bukti usaha"}
                </span>
                <span className="text-[12px] leading-[15px] text-text-muted">
                  {isPabrik
                    ? "Salinan NIB, NPWP, izin Kawasan Berikat (bila berlaku), atau foto gudang dan area sortir pabrik. JPG, PNG, atau PDF. Di demo ini berkas disimpan di browser ini agar Admin bisa memeriksanya."
                    : "Foto tempat produksi, hasil kerajinan, katalog produk, akun usaha, atau salinan NIB. JPG, PNG, atau PDF. Di demo ini berkas disimpan di browser ini agar Admin bisa memeriksanya."}
                </span>
                <input
                  id={fid("docs")}
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  className="sr-only"
                  onChange={(e) => {
                    addDocs(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
            {errs.docs && (
              <p role="alert" className="text-[13px] leading-4 text-text-soft">
                {errs.docs}
              </p>
            )}
          </div>

          <p className="max-w-[560px] text-[13px] leading-5 text-text-muted">
            {approved
              ? isPabrik
                ? "Terverifikasi: lotmu bisa tayang di Katalog."
                : "Terverifikasi: akunmu bisa membeli lot yang punya syarat verifikasi."
              : submitted
                ? "Admin Kainara memeriksa data dan bukti usahamu: menyetujui, menolak, atau meminta revisi. Selama itu, data tidak bisa diubah."
                : isPabrik
                  ? "Setelah admin menyetujui, lotmu bisa tayang di Katalog."
                  : "Setelah admin menyetujui, akunmu bisa membeli lot yang punya syarat verifikasi."}
          </p>
        </Section>
      )}

      {/* ---------- Kelengkapan data dokumen ---------- */}
      {!simple(kind) && (
        <Section
          id="dokumen"
        icon={FileText}
          title="Kelengkapan data untuk dokumen"
          desc={'Invoice komersial, laporan kepabeanan, dan lembar rekonsiliasi memakai data di atas. Data yang kosong tertulis "menunggu" di dokumen, bukan angka karangan.'}
        >
          <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {ready.map(([t, ok]) => (
              <li key={t} className="flex items-center gap-2.5 text-[14px]">
                {ok ? <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-brand" strokeWidth={1.9} /> : <Circle aria-hidden="true" className="size-4 shrink-0 text-border-strong" strokeWidth={1.9} />}
                <span className={ok ? "" : "text-text-muted"}>
                  {t}
                  <span className="sr-only">{ok ? ", terisi" : ", belum terisi"}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[2px] border border-line bg-panel px-4 py-3 sm:px-5">
        {isPabrik ? (
          <span className="mr-auto" />
        ) : (
          <p className="mr-auto flex items-baseline gap-2">
            <span className="font-display text-[24px] leading-none tabular-nums tracking-[-0.02em] text-brand">{pct}%</span>
            <span className="text-[13px] text-text-muted">lengkap</span>
          </p>
        )}
        <div role="status" className="min-h-4 max-w-[420px] text-[13px] leading-[17px] text-text-muted">
          <AnimatePresence mode="wait">
            {note && (
              <motion.span key={note} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
                {note}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        {!submitted && !simple(kind) && (
          <button type="button" onClick={() => save(true)} className={`${ghost} flex h-11 items-center gap-2 py-0`}>
            <Send aria-hidden="true" className="size-4" strokeWidth={1.9} />
            Kirim untuk verifikasi
          </button>
        )}
        <motion.button type="submit" whileTap={{ scale: 0.98 }} className="flex h-11 items-center gap-2 rounded-[2px] bg-brand px-6 text-[14px] font-medium text-surface transition-colors hover:bg-brand-hover">
          <Save aria-hidden="true" className="size-4" strokeWidth={1.9} />
          Simpan profil
        </motion.button>
      </div>
    </form>
  );
}

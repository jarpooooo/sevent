"use client";

import { ShieldCheck } from "lucide-react";
import { AnimatePresence, m as motion } from "motion/react";
import Link from "next/link";
import { useId, useState } from "react";
import { inputBox, panel } from "../../components/ui/styles";
import { Field } from "../akun/FormParts";
import { CLOUD } from "../../lib/cloud/config";
import { checkCredentials, markVerified, usePengguna } from "../auth/pengguna";
import { EASE, fmtStamp } from "./ui";
import { PageSkeleton } from "../../components/ui/Skeleton";

const code6 = () => String(Math.floor(100000 + Math.random() * 900000));

/**
 * Verifikasi akun Pengguna: 1) cocokkan email + kata sandi, 2) masukkan kode yang dikirim ke email.
 * shortcut: belum ada layanan email, jadi kode ditampilkan di layar (demo); ganti ke Firebase sendEmailVerification.
 */
/**
 * Mode Firebase: verifikasi lewat tautan yang dikirim Firebase Auth ke email akun (sendEmailVerification).
 * Setelah tautan diklik, tombol "Saya sudah verifikasi" memuat ulang status dan menyegarkan token akses.
 */
function VerifikasiCloud() {
  const me = usePengguna();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  if (me === undefined) return <PageSkeleton />;
  if (!me) return null; // dijaga RoleGuard

  const resend = async () => {
    setBusy(true);
    try {
      const m = await import("../auth/cloud-auth");
      await m.cloudResendVerification();
      setNote(`Email verifikasi dikirim ke ${me.email}. Periksa juga folder spam.`);
    } catch {
      setNote("Belum bisa mengirim email. Tunggu sebentar lalu coba lagi.");
    }
    setBusy(false);
  };
  const refresh = async () => {
    setBusy(true);
    try {
      const m = await import("../auth/cloud-auth");
      setNote((await m.cloudRefreshVerification()) ? "Email terverifikasi." : "Email belum terverifikasi. Klik tautan di emailmu dulu.");
    } catch {
      setNote("Belum bisa memeriksa status. Coba lagi.");
    }
    setBusy(false);
  };

  return (
    <section aria-label="Verifikasi akun" className="pt-[72px]">
      <div className="mx-auto grid max-w-[1440px] items-start gap-10 px-5 pb-16 pt-9 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-16 lg:px-16">
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-[clamp(34px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Verifikasi akun</h1>
          <p className="max-w-[460px] text-[16px] leading-6 text-text-muted">
            Satu kali saja. Setelah terverifikasi, kamu bisa membeli tiket workshop dan menerima receipt atas namamu.
          </p>
        </div>
        <div className={`${panel} flex flex-col gap-5 p-6 sm:p-8`}>
          {me.verifiedAt ? (
            <div role="status" className="flex flex-col items-start gap-4">
              <span aria-hidden="true" className="grid size-14 place-items-center rounded-[2px] bg-brand text-on-dark">
                <ShieldCheck className="size-7" strokeWidth={1.8} />
              </span>
              <h2 className="font-display text-[30px] leading-[1.1] tracking-[-0.03em]">Akun terverifikasi</h2>
              <p className="text-[15px] leading-6 text-text-muted">{me.email}. Kamu sudah bisa mendaftar workshop dan membeli produk UMKM.</p>
              <div className="mt-2 flex flex-wrap gap-3">
                <Link href="/workshop" className="rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-on-dark hover:bg-brand-hover">
                  Lihat workshop
                </Link>
                <Link href="/produk" className="rounded-[2px] border border-border-strong px-6 py-3.5 text-[14px] font-medium hover:bg-brand-soft">
                  Lihat produk
                </Link>
              </div>
            </div>
          ) : (
            <>
              <h2 className="font-display text-[24px] tracking-[-0.02em]">Cek emailmu</h2>
              <p className="text-[14px] leading-6 text-text-muted">
                Kami mengirim tautan verifikasi ke <strong className="text-text">{me.email}</strong>. Klik tautannya, lalu kembali ke sini dan tekan tombol di bawah.
              </p>
              <div className="flex flex-wrap gap-3">
                <button type="button" disabled={busy} onClick={refresh} className="h-12 rounded-[2px] bg-brand px-6 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-60">
                  {busy ? "Memeriksa..." : "Saya sudah verifikasi"}
                </button>
                <button type="button" disabled={busy} onClick={resend} className="h-12 rounded-[2px] border border-border-strong px-6 text-[14px] font-medium transition-colors hover:bg-brand-soft disabled:opacity-60">
                  Kirim ulang email
                </button>
              </div>
              <p role="status" aria-live="polite" className="min-h-5 text-[13px] leading-5 text-text-soft">
                {note}
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default function VerifikasiView() {
  return CLOUD ? <VerifikasiCloud /> : <VerifikasiLokal />;
}

function VerifikasiLokal() {
  const id = useId();
  const me = usePengguna();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [sent, setSent] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (me === undefined) return <PageSkeleton />;
  if (!me) return null; // dijaga RoleGuard

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const bad = await checkCredentials(me.id, email, pw);
    setBusy(false);
    if (bad) return setErr(bad);
    setErr("");
    setSent(code6());
    setStep(2);
  };

  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim() !== sent) return setErr("Kode tidak cocok. Periksa lagi 6 angka di emailmu.");
    setErr("");
    markVerified(me.id);
  };

  return (
    <section aria-label="Verifikasi akun" className="pt-[72px]">
      <div className="mx-auto grid max-w-[1440px] items-start gap-10 px-5 pb-16 pt-9 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-16 lg:px-16">
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-[clamp(34px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Verifikasi akun</h1>
          <p className="max-w-[460px] text-[16px] leading-6 text-text-muted">
            Satu kali saja. Setelah terverifikasi, kamu bisa membeli tiket workshop dan menerima receipt atas namamu.
          </p>
          <ol className="mt-4 flex max-w-[420px] flex-col gap-3">
            {[
              ["Cocokkan email dan kata sandi", "Sama dengan yang kamu pakai saat daftar."],
              ["Masukkan kode dari email", "6 angka, berlaku untuk sesi ini."],
            ].map(([t, d], i) => {
              const done = !!me.verifiedAt || step > i + 1;
              const now = !me.verifiedAt && step === i + 1;
              return (
                <li key={t} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className={`grid size-8 shrink-0 place-items-center rounded-[2px] text-[13px] font-medium ${done ? "bg-brand text-on-dark" : now ? "bg-accent text-text" : "bg-brand-soft text-brand"}`}
                  >
                    {i + 1}
                  </span>
                  <span className="flex flex-col">
                    <span className="text-[14px] font-medium">{t}</span>
                    <span className="text-[13px] text-text-muted">{d}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className={`${panel} p-6 sm:p-8`}>
          <AnimatePresence mode="wait" initial={false}>
            {me.verifiedAt ? (
              <motion.div key="ok" role="status" className="flex flex-col items-start gap-4" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
                <span aria-hidden="true" className="grid size-14 place-items-center rounded-[2px] bg-brand text-on-dark">
                  <ShieldCheck className="size-7" strokeWidth={1.8} />
                </span>
                <h2 className="font-display text-[30px] leading-[1.1] tracking-[-0.03em]">Akun terverifikasi</h2>
                <p className="text-[15px] leading-6 text-text-muted">
                  {me.email}, sejak {fmtStamp(me.verifiedAt)}. Kamu sudah bisa mendaftar workshop dan membeli produk UMKM.
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <Link href="/workshop" className="rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-on-dark hover:bg-brand-hover">
                    Lihat workshop
                  </Link>
                  <Link href="/produk" className="rounded-[2px] border border-border-strong px-6 py-3.5 text-[14px] font-medium hover:bg-brand-soft">
                    Lihat produk
                  </Link>
                </div>
              </motion.div>
            ) : step === 1 ? (
              <motion.form key="s1" noValidate onSubmit={check} className="flex flex-col gap-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <h2 className="font-display text-[24px] tracking-[-0.02em]">Email dan kata sandi</h2>
                <Field label="Email" htmlFor={`${id}-email`}>
                  <input id={`${id}-email`} type="email" autoComplete="email" className={inputBox} value={email} onChange={(e) => setEmail(e.target.value)} placeholder={me.email} />
                </Field>
                <Field label="Kata sandi" htmlFor={`${id}-pw`}>
                  <input id={`${id}-pw`} type="password" autoComplete="current-password" className={inputBox} value={pw} onChange={(e) => setPw(e.target.value)} />
                </Field>
                <p role="alert" className="min-h-4 text-[13px] leading-4 text-text-soft">
                  {err}
                </p>
                <button type="submit" disabled={busy} className="h-12 rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-70">
                  {busy ? "Memeriksa..." : "Kirim kode verifikasi"}
                </button>
              </motion.form>
            ) : (
              <motion.form key="s2" noValidate onSubmit={confirm} className="flex flex-col gap-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <h2 className="font-display text-[24px] tracking-[-0.02em]">Kode verifikasi</h2>
                <p className="text-[14px] leading-6 text-text-muted">Kode 6 angka dikirim ke {me.email}.</p>
                <p className="rounded-[2px] bg-warn-soft px-4 py-3 text-[13px] leading-5">
                  Demo: layanan email belum tersambung. Kodemu <strong className="tabular-nums">{sent}</strong>.
                </p>
                <Field label="Kode" htmlFor={`${id}-code`}>
                  <input
                    id={`${id}-code`}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    className={`${inputBox} tracking-[0.3em] tabular-nums`}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  />
                </Field>
                <p role="alert" className="min-h-4 text-[13px] leading-4 text-text-soft">
                  {err}
                </p>
                <div className="flex flex-wrap gap-3">
                  <button type="submit" className="h-12 flex-1 rounded-[2px] bg-brand px-6 text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover">
                    Verifikasi akun
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      setCode("");
                      setErr("");
                    }}
                    className="h-12 rounded-[2px] border border-border-strong px-5 text-[14px] font-medium hover:bg-brand-soft"
                  >
                    Ganti email
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

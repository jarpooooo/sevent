"use client";

import { useEffect, useId, useState } from "react";
import { inputBox } from "../../components/ui/styles";

/**
 * Formulir verifikasi email dengan kode 6 digit. Dipakai halaman /verifikasi dan jendela kunci (EmailGate).
 * Server (Edge Function verify-email) mencocokkan kode lalu menandai `users/{uid}.emailVerifiedAt`;
 * status sesi ikut berubah lewat snapshot akun, jadi pemanggil tidak perlu melakukan apa-apa setelah berhasil.
 */
export default function KodeEmailForm({ email, autoFocus = false, showTitle = true }: { email: string; autoFocus?: boolean; showTitle?: boolean }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  const send = async () => {
    setBusy(true);
    setErr("");
    setNote("");
    try {
      const m = await import("./cloud-auth");
      setWait(await m.requestEmailCode());
      setSent(true);
      setNote(`Kode dikirim ke ${email}. Periksa juga folder spam.`);
    } catch (e) {
      const w = (e as { wait?: number }).wait;
      if (w) {
        setWait(w);
        setSent(true);
      }
      setErr(e instanceof Error ? e.message : "Belum bisa mengirim kode. Coba lagi.");
    }
    setBusy(false);
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return setErr("Masukkan 6 angka kode.");
    setBusy(true);
    setErr("");
    try {
      const m = await import("./cloud-auth");
      await m.confirmEmailCode(code);
      setNote("Email terverifikasi.");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Kode belum bisa diperiksa. Coba lagi.");
    }
    setBusy(false);
  };

  return (
    <form noValidate onSubmit={confirm} className="flex flex-col gap-5">
      {showTitle && <h2 className="font-display text-[24px] tracking-[-0.02em]">{sent ? "Masukkan kode" : "Verifikasi lewat email"}</h2>}
      <p className="text-[14px] leading-6 text-text-muted">
        {sent ? (
          <>
            Kami mengirim kode 6 angka ke <strong className="text-text">{email}</strong>. Kode berlaku 10 menit.
          </>
        ) : (
          <>
            Kami akan mengirim kode 6 angka ke <strong className="text-text">{email}</strong>.
          </>
        )}
      </p>
      {sent && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-code`} className="text-[14px] font-medium">
            Kode verifikasi
          </label>
          <input
            id={`${id}-code`}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            disabled={busy}
            autoFocus={autoFocus}
            className={`${inputBox} tracking-[0.3em] tabular-nums`}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            aria-invalid={!!err}
          />
        </div>
      )}
      <p role="alert" aria-live="polite" className="min-h-5 text-[13px] leading-5 text-text-soft">
        {err || note}
      </p>
      <div className="flex flex-wrap gap-3">
        {sent && (
          <button type="submit" disabled={busy} className="h-12 rounded-[2px] bg-brand px-6 text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-60">
            {busy ? "Memeriksa..." : "Verifikasi akun"}
          </button>
        )}
        <button
          type="button"
          disabled={busy || wait > 0}
          onClick={send}
          className={`h-12 rounded-[2px] px-6 text-[14px] font-medium transition-colors disabled:opacity-60 ${sent ? "border border-border-strong hover:bg-brand-soft" : "bg-brand text-on-dark hover:bg-brand-hover"}`}
        >
          {wait > 0 ? `Kirim ulang dalam ${wait} detik` : sent ? "Kirim ulang kode" : busy ? "Mengirim..." : "Kirim kode ke email"}
        </button>
      </div>
    </form>
  );
}

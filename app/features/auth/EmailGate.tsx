"use client";

import { MailCheck } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useCloudUser, verifiedAtOf } from "./cloud-state";

const KodeEmailForm = dynamic(() => import("./KodeEmailForm"), { ssr: false });

/**
 * Jendela kunci: selama email akun (Pengguna, UMKM, Pabrik) belum terverifikasi, seluruh situs tertutup oleh dialog ini.
 * Tidak bisa ditutup dan fokus tetap di dalamnya, jadi membuka halaman lain lewat alamat langsung tidak menolong.
 * Ini lapisan tampilan; yang menjaga data tetap aturan Firestore (firestore.rules), yang juga mensyaratkan email terverifikasi.
 */
export default function EmailGate() {
  const user = useCloudUser();
  const needs = !!user?.doc && user.doc.role !== "admin" && !verifiedAtOf(user);
  // jeda singkat supaya jendela tidak berkedip tepat setelah masuk, saat status verifikasi akun demo masih ditulis server
  const [waited, setWaited] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const show = needs && waited;

  useEffect(() => {
    if (!needs) return;
    const t = window.setTimeout(() => setWaited(true), 700);
    return () => {
      window.clearTimeout(t);
      setWaited(false);
    };
  }, [needs]);

  useEffect(() => {
    if (!show) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const keep = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !box.current) return;
      const f = Array.from(box.current.querySelectorAll<HTMLElement>("button, input, a[href]")).filter((x) => !x.hasAttribute("disabled"));
      if (!f.length) return;
      const first = f[0]!;
      const last = f[f.length - 1]!;
      const goTo = (el: HTMLElement) => {
        e.preventDefault();
        el.focus();
      };
      if (e.shiftKey && document.activeElement === first) goTo(last);
      else if (!e.shiftKey && document.activeElement === last) goTo(first);
      else if (!box.current.contains(document.activeElement)) goTo(first);
    };
    document.addEventListener("keydown", keep);
    box.current?.querySelector<HTMLElement>("button, input")?.focus();
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", keep);
    };
  }, [show]);

  if (!show || !user?.doc) return null;
  const doc = user.doc;
  const signOut = async () => {
    const m = await import("./cloud-auth");
    await m.cloudSignOut();
  };

  return (
    <div className="fixed inset-0 z-[200] grid place-items-center overflow-y-auto bg-inverse/70 p-4 backdrop-blur-[2px]">
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="email-gate-title" className="w-full max-w-[480px] rounded-[2px] border border-border bg-card p-6 shadow-xl sm:p-8">
        <span aria-hidden="true" className="grid size-12 place-items-center rounded-[2px] bg-accent text-text">
          <MailCheck className="size-6" strokeWidth={1.8} />
        </span>
        <h1 id="email-gate-title" className="font-display mt-4 text-[28px] leading-[1.15] tracking-[-0.03em]">
          Verifikasi email dulu
        </h1>
        <p className="mt-2 text-[14px] leading-6 text-text-muted">Akunmu belum bisa dipakai sebelum email diverifikasi. Selesaikan langkah ini untuk melanjutkan.</p>
        <div className="mt-6">
          <KodeEmailForm email={doc.email} autoFocus showTitle={false} />
        </div>
        <div className="mt-5 border-t border-line pt-4">
          <button type="button" onClick={signOut} className="text-[13px] font-medium text-text-muted underline underline-offset-4 hover:text-text">
            Keluar dari akun ini
          </button>
        </div>
      </div>
    </div>
  );
}

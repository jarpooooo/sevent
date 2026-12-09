"use client";

import { AnimatePresence, m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { KainaraWordmark } from "../../components/brand/KainaraLogo";
import MosaicLoop from "../../components/mosaic/MosaicLoop";
import { Icon } from "../../components/ui/icons";
import { DEMO_AKUN, DEMO_PW } from "./demo-akun";
import { PENDING_ROLE_KEY } from "./google-auth-keys";
import { ensureGooglePengguna } from "./pengguna";
import { HOME_OF, login, type Role, ROLE_LABEL, useAccount } from "./session";

const EASE = [0.2, 0, 0, 1] as const;

const KEEPS = [
  { x0: 0, x1: 1, y0: 0, y1: 0.12 }, // logo
  { x0: 0, x1: 1, y0: 0.66, y1: 0.92 }, // tagline: satu baris tile di sekelilingnya ikut tertutup
];

const googleBtn =
  "flex h-14 w-full items-center justify-center gap-3 rounded-[2px] border border-border-strong bg-card text-[16px] font-medium transition-colors hover:bg-brand-soft disabled:opacity-60 md:h-[clamp(44px,6.2svh,54px)]";

type Tab = "masuk" | "daftar";

export default function MasukView() {
  const router = useRouter();
  const account = useAccount();
  const [tab, setTab] = useState<Tab>("masuk");
  const [role, setRole] = useState<Role>("umkm");
  const [email, setEmail] = useState("");
  const [nama, setNama] = useState("");
  const [pw, setPw] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Selesaikan alur login Google bila browser sebelumnya dialihkan lewat redirect (mis. pop-up diblokir).
  useEffect(() => {
    if (!window.sessionStorage.getItem(PENDING_ROLE_KEY)) return;
    let active = true;
    (async () => {
      try {
        const { completeGoogleRedirect } = await import("./google-auth");
        if (!active) return;
        setBusy(true);
        const r = await completeGoogleRedirect();
        if (!active) return;
        if (r) {
          if (r.role === "pengguna") {
            ensureGooglePengguna({ uid: r.uid, name: r.name, email: r.email });
          }
          login(r.role, {
            uid: r.uid,
            name: r.name,
            email: r.email,
            photoURL: r.photoURL,
            provider: "google",
          });
          router.push(HOME_OF[r.role]);
          return;
        }
        setBusy(false);
      } catch (e) {
        if (!active) return;
        const { authErrorMessage } = await import("./google-auth");
        setNote(authErrorMessage(e));
        setBusy(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const switchTab = (t: Tab) => {
    setTab(t);
    if (t === "daftar" && role === "admin") setRole("umkm");
    setNote("");
  };

  // Mode Firebase: daftar dan masuk dengan email + kata sandi untuk semua peran. Peran dibaca dari users/{uid};
  // peran Admin hanya bisa ditetapkan pemilik proyek di Firebase Console.
  const submitCloud = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote("");
    try {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw Object.assign(new Error(), { code: "auth/invalid-email" });
      const m = await import("./cloud-auth");
      let r;
      if (tab === "daftar") {
        if (nama.trim().length < 2) return void (setNote("Isi nama lengkapmu."), setBusy(false));
        if (pw.length < 8) return void (setNote("Kata sandi minimal 8 karakter."), setBusy(false));
        r = await m.cloudRegister(role as Exclude<Role, "admin">, nama, email, pw);
      } else {
        r = await m.cloudLogin(email, pw);
      }
      login(r.role, { uid: r.uid, name: r.name, email: r.email, photoURL: r.photoURL, provider: "firebase" });
      // Pengguna, UMKM, dan Pabrik wajib verifikasi email (kode 6 digit); Admin tidak
      router.push(r.role !== "admin" && !r.verified ? "/verifikasi" : HOME_OF[r.role]);
    } catch (err) {
      const { authErrorMessage } = await import("./google-auth");
      setNote(authErrorMessage(err));
      setBusy(false);
    }
  };
  // Akun demo (mode Firebase): masuk ke akun asli yang sudah disiapkan di Firebase, tanpa mengetik.
  const masukDemo = async (target: Role) => {
    const a = DEMO_AKUN.find((x) => x.role === target);
    if (!a) return;
    setBusy(true);
    setNote("");
    try {
      const m = await import("./cloud-auth");
      const r = await m.cloudLogin(a.email, DEMO_PW);
      if (r.role !== target) {
        await m.cloudSignOut();
        setNote(`Akun ${a.label} demo belum aktif di Firebase (peran akun: ${r.role}).`);
        setBusy(false);
        return;
      }
      // akun demo dikecualikan dari kode email; bila layanan verifikasi belum jalan, tetap boleh masuk dan menjelajah
      if (!r.verified && r.role !== "admin") await m.demoVerify().catch(() => undefined);
      login(r.role, { uid: r.uid, name: r.name, email: r.email, photoURL: r.photoURL, provider: "firebase" });
      router.push(HOME_OF[r.role]);
    } catch (err) {
      const { authErrorMessage } = await import("./google-auth");
      setNote(authErrorMessage(err));
      setBusy(false);
    }
  };
  const resetCloud = async () => {
    if (!email.trim()) return setNote("Isi emailmu dulu, lalu klik Lupa kata sandi.");
    setBusy(true);
    try {
      const m = await import("./cloud-auth");
      await m.cloudResetPassword(email);
      setNote("Tautan atur ulang kata sandi sudah dikirim ke emailmu.");
    } catch (err) {
      const { authErrorMessage } = await import("./google-auth");
      setNote(authErrorMessage(err));
    }
    setBusy(false);
  };

  // Login Google sungguhan (Firebase Auth + Firestore users/{uid}).
  const signInGoogle = async () => {
    setBusy(true);
    setNote("");
    try {
      const { signInWithGoogle } = await import("./google-auth");
      const r = await signInWithGoogle(role);
      if (!r) {
        setNote("Mengalihkan ke halaman masuk Google...");
        return;
      }
      if (r.role === "pengguna") {
        ensureGooglePengguna({ uid: r.uid, name: r.name, email: r.email });
      }
      login(r.role, {
        uid: r.uid,
        name: r.name,
        email: r.email,
        photoURL: r.photoURL,
        provider: "google",
      });
      router.push(HOME_OF[r.role]);
    } catch (e) {
      const { authErrorMessage } = await import("./google-auth");
      setNote(authErrorMessage(e));
      setBusy(false);
    }
  };

  const allRoles: { id: Role; t: string; d: string }[] = [
    { id: "umkm", t: "UMKM", d: "Cari bahan, buka workshop, jual produk" },
    { id: "pabrik", t: "Pabrik", d: "Kelola lot sisa, EXIM, pendapatan" },
    { id: "pengguna", t: "Pengguna", d: "Ikut workshop dan beli produk" },
    { id: "admin", t: "Admin", d: "Verifikasi akun dan pantau pesanan" },
  ];
  // Admin tidak dipilih di sini: peran dibaca dari akun dan ditetapkan di Firebase Console
  const roles = allRoles.filter((r) => r.id !== "admin");
  const field =
    "h-12 w-full rounded-[2px] border border-border bg-card px-3.5 text-[15px] outline-none placeholder:text-text-muted focus:border-brand md:h-[clamp(40px,5.4svh,46px)]";

  return (
    <main className="relative grid min-h-[calc(100svh-120px)] md:grid-cols-2">
      <Link
        href="/"
        className="fixed left-10 top-[30px] z-20 hidden items-center md:flex"
        aria-label="Kainara, ke beranda"
      >
        <KainaraWordmark className="h-[26px] w-auto" />
      </Link>

      {/* Foto + mosaik */}
      <div className="relative hidden bg-inverse md:block">
        <div className="sticky top-0 h-svh max-h-[900px] min-h-[560px] overflow-hidden">
          <Image src="/images/umkm.webp" alt="" fill sizes="(min-width: 768px) 50vw, 1px" className="object-cover" />
          <MosaicLoop cols={6} rows={8} seed={7} line={1} slow={1.2} keeps={KEEPS} className="absolute inset-0" />
          <p className="font-display absolute bottom-[14%] left-[60px] max-w-[480px] text-[clamp(26px,2.4vw,34px)] leading-[1.12] tracking-[-0.03em]">
            Dari sisa kain pabrik, jadi kelas dan karya UMKM.
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="relative flex flex-col px-5 sm:px-10 md:items-center">
        <Link
          href="/"
          className="fixed left-0 top-0 z-20 flex h-[72px] items-center bg-surface pl-5 pr-4 sm:pl-10 md:hidden"
          aria-label="Kainara, ke beranda"
        >
          <KainaraWordmark className="h-[24px] w-auto" />
        </Link>
        <Link
          href="/"
          className="fixed right-0 top-0 z-20 flex h-[72px] items-center gap-2 bg-surface pl-4 pr-5 text-[15px] font-medium text-text-muted transition-colors hover:text-text sm:pr-10"
        >
          <Icon name="arrow-left" size={16} />
          Kembali ke beranda
        </Link>

        {/* my-auto: konten berada di tengah tinggi layar, dan tetap aman bila layar sangat pendek */}
        <div className="my-auto flex w-full max-w-[440px] flex-col gap-5 pb-12 pt-28 md:gap-5 md:py-28">
          {account && (
            <div className="flex items-center justify-between gap-3 rounded-[2px] border border-border bg-brand-soft px-4 py-3 text-[13px]">
              <span className="min-w-0 truncate text-text">
                Sudah masuk sebagai <strong>{account.name}</strong> ({ROLE_LABEL[account.role]})
              </span>
              <Link href="/profil" className="shrink-0 font-medium text-brand underline underline-offset-4">
                Profil
              </Link>
            </div>
          )}

          <div
            role="tablist"
            aria-label="Masuk atau daftar"
            className="flex w-fit gap-1 rounded-[2px] bg-brand-soft p-1 max-md:order-[-2]"
          >
            {(["masuk", "daftar"] as Tab[]).map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={tab === t}
                onClick={() => switchTab(t)}
                className={`relative rounded-[2px] px-[26px] py-2.5 text-[15px] font-medium capitalize transition-colors duration-200 md:py-[clamp(7px,1.3svh,10px)] ${
                  tab === t ? "text-on-dark" : "text-text"
                }`}
              >
                {tab === t && (
                  <motion.span
                    layoutId="masuk-tab"
                    className="absolute inset-0 rounded-[2px] bg-brand"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative">{t}</span>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              className="flex flex-col gap-2 max-md:order-[-2]"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.14 } }}
            >
              <h1 className="font-display text-[clamp(32px,3vw,40px)] leading-[1.1] tracking-[-0.03em] md:text-[clamp(24px,min(3vw,4.4svh),40px)]">
                {tab === "masuk" ? "Masuk ke Kainara" : "Daftar ke Kainara"}
              </h1>
              <p className="text-[16px] leading-6 text-text-muted md:text-[clamp(14px,2svh,16px)]">
                {tab === "masuk"
                  ? "Masuk dengan akun Google atau email dan kata sandi. Admin masuk dengan email yang sama."
                  : "Pilih perannya dulu, lalu daftar dengan Google atau email dan kata sandi."}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Empat peran utama tampil setara: UMKM, Pabrik, Pengguna (masyarakat umum), dan Admin */}
          {tab === "daftar" && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[14px] font-medium">
              Daftar sebagai
            </legend>
            <div role="radiogroup" aria-label="Pilih peran" className="grid grid-cols-2 gap-2.5">
              {roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={role === r.id}
                  disabled={busy}
                  onClick={() => {
                    setRole(r.id);
                    setNote("");
                  }}
                  className={`flex min-w-0 flex-col items-start gap-0.5 rounded-[2px] px-3.5 py-3 text-left transition-colors md:py-[clamp(8px,1.5svh,12px)] ${
                    role === r.id
                      ? "border-2 border-brand bg-brand-soft"
                      : "border border-border bg-card hover:bg-brand-soft/50"
                  }`}
                >
                  <span className="font-display text-[17px] tracking-[-0.02em] sm:text-[18px]">{r.t}</span>
                  <span className="text-[12px] leading-4 text-text-muted">{r.d}</span>
                </button>
              ))}
            </div>
          </fieldset>
          )}

            <>
              <div className="flex flex-col gap-2">
                <motion.button type="button" whileTap={busy ? undefined : { scale: 0.96 }} className={googleBtn} disabled={busy} aria-busy={busy} onClick={signInGoogle}>
                  <Icon name="google" size={20} />
                  <span>{busy ? "Menghubungkan..." : tab === "masuk" ? "Lanjut dengan Google" : "Daftar dengan Google"}</span>
                </motion.button>
                <p className="text-[12px] leading-[1.45] text-text-muted">Akun Google baru memakai peran yang kamu pilih. Akun lama mengikuti peran yang sudah tersimpan.</p>
              </div>
              <div className="flex items-center gap-3.5 text-[13px] text-text-muted">
                <span className="h-px flex-1 bg-border-strong" />
                atau dengan email dan kata sandi
                <span className="h-px flex-1 bg-border-strong" />
              </div>
              <form className="flex flex-col gap-4 md:gap-[clamp(8px,1.7svh,16px)]" onSubmit={submitCloud}>
                {tab === "daftar" && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="c-nama" className="text-[14px] font-medium">
                      Nama lengkap
                    </label>
                    <input id="c-nama" autoComplete="name" disabled={busy} value={nama} onChange={(e) => setNama(e.target.value)} className={field} />
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="c-email" className="text-[14px] font-medium">
                    Email
                  </label>
                  <input id="c-email" type="email" autoComplete="email" disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" className={field} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="c-pw" className="text-[14px] font-medium">
                    Kata sandi
                  </label>
                  <input id="c-pw" type="password" autoComplete={tab === "masuk" ? "current-password" : "new-password"} disabled={busy} value={pw} onChange={(e) => setPw(e.target.value)} placeholder={tab === "daftar" ? "Minimal 8 karakter" : undefined} className={field} />
                </div>
                <motion.button type="submit" disabled={busy} whileTap={busy ? undefined : { scale: 0.96 }} className="h-[50px] rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-60 md:h-[clamp(42px,5.6svh,50px)]">
                  {busy ? "Memproses..." : tab === "masuk" ? "Masuk" : `Daftar sebagai ${ROLE_LABEL[role]}`}
                </motion.button>
                {tab === "masuk" && (
                  <button type="button" disabled={busy} onClick={resetCloud} className="w-fit text-left text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
                    Lupa kata sandi?
                  </button>
                )}
              </form>
              {tab === "masuk" && (
                <div className="flex flex-col gap-3 rounded-[2px] border border-border bg-panel p-4 max-md:order-[-1]">
                  <div>
                    <p className="text-[14px] font-medium">Belum punya akun? Coba akun demo</p>
                    <p className="mt-0.5 text-[12px] leading-[1.45] text-text-muted">Satu klik, langsung masuk dan lihat isi tiap peran.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {DEMO_AKUN.map((a) => (
                      <button key={a.role} type="button" disabled={busy} onClick={() => masukDemo(a.role)} className="h-11 rounded-[2px] border border-border-strong text-[14px] font-medium transition-colors hover:bg-brand-soft disabled:opacity-60">
                        Masuk sebagai {a.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[12px] leading-[1.45] text-text-muted">
                    Akun asli di Firebase untuk mencoba, dipakai bersama. Kata sandi semua akun demo: {DEMO_PW}
                  </p>
                </div>
              )}
            </>

          <p role="status" aria-live="polite" className="min-h-5 text-[14px] text-text-soft">
            <AnimatePresence mode="wait" initial={false}>
              {note && (
                <motion.span
                  key={note}
                  className="inline-block"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: EASE }}
                >
                  {note}
                </motion.span>
              )}
            </AnimatePresence>
          </p>

          <button
            type="button"
            disabled={busy}
            onClick={() => switchTab(tab === "masuk" ? "daftar" : "masuk")}
            className="w-fit text-[15px] font-medium text-brand hover:underline"
          >
            {tab === "masuk" ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}
          </button>
        </div>
      </div>
    </main>
  );
}

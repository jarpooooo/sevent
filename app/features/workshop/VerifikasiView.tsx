"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { panel } from "../../components/ui/styles";
import { PageSkeleton } from "../../components/ui/Skeleton";
import { useCloudUser, verifiedAtOf } from "../auth/cloud-state";
import KodeEmailForm from "../auth/KodeEmailForm";
import { HOME_OF } from "../auth/session";
import { fmtStamp } from "./ui";

/**
 * Kode 6 digit dikirim ke email akun lewat Edge Function (Supabase). Dipakai Pengguna dan UMKM.
 * Server mencocokkan kode lalu menandai `users/{uid}.emailVerifiedAt`; halaman ini ikut berubah lewat snapshot akun.
 */
function VerifikasiCloud() {
  const user = useCloudUser();
  if (user === undefined || (user && !user.doc)) return <PageSkeleton />;
  if (!user?.doc) return null; // dijaga RoleGuard
  const doc = user.doc;
  const verifiedAt = verifiedAtOf(user);
  const home = HOME_OF[doc.role];
  const perluAdmin = doc.role === "umkm" || doc.role === "pabrik";

  return (
    <section aria-label="Verifikasi akun" className="pt-[72px]">
      <div className="mx-auto grid max-w-[1440px] items-start gap-10 px-5 pb-16 pt-9 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-16 lg:px-16">
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-[clamp(34px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Verifikasi akun</h1>
          <p className="max-w-[460px] text-[16px] leading-6 text-text-muted">
            {perluAdmin
              ? "Ada dua langkah. Pertama verifikasi email dengan kode 6 angka. Kedua, admin memeriksa profil usahamu. Fitur transaksi terbuka setelah keduanya selesai."
              : "Satu kali saja. Setelah email terverifikasi, kamu bisa membeli tiket workshop dan produk UMKM."}
          </p>
        </div>
        <div className={`${panel} flex flex-col gap-5 p-6 sm:p-8`}>
          {verifiedAt ? (
            <div role="status" className="flex flex-col items-start gap-4">
              <span aria-hidden="true" className="grid size-14 place-items-center rounded-[2px] bg-brand text-on-dark">
                <ShieldCheck className="size-7" strokeWidth={1.8} />
              </span>
              <h2 className="font-display text-[30px] leading-[1.1] tracking-[-0.03em]">Email terverifikasi</h2>
              <p className="text-[15px] leading-6 text-text-muted">
                {doc.email}, sejak {fmtStamp(verifiedAt)}.
                {perluAdmin && " Langkah berikutnya: lengkapi profil usaha dan kirim supaya admin bisa memeriksanya."}
              </p>
              <div className="mt-2 flex flex-wrap gap-3">
                {perluAdmin && (
                  <Link href="/profil" className="rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-on-dark hover:bg-brand-hover">
                    Lengkapi profil usaha
                  </Link>
                )}
                <Link href={home} className={perluAdmin ? "rounded-[2px] border border-border-strong px-6 py-3.5 text-[14px] font-medium hover:bg-brand-soft" : "rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-on-dark hover:bg-brand-hover"}>
                  Ke beranda
                </Link>
              </div>
            </div>
          ) : (
            <KodeEmailForm email={doc.email} />
          )}
        </div>
      </div>
    </section>
  );
}

export default function VerifikasiView() {
  return <VerifikasiCloud />;
}

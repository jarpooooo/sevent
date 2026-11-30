"use client";

import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { panel } from "../../components/ui/styles";
import Link from "next/link";
import { logout, type Role, ROLE_LABEL, useAccount, useRole, useSession } from "../auth/session";
import { accountKey, markAllRead, useMyNotifs } from "../notif/store";
import ProfilForm from "./ProfilForm";
import { useProfil } from "./profil";
import { CLOUD } from "../../lib/cloud/config";

/** Isi contoh demo, mengikuti desain Figma "Profil UMKM"; versi pabrik menyesuaikan teksnya. */
const NOTIFS: Record<Role, { t: string; d: string; when: string; unread: boolean }[]> = {
  umkm: [
    { t: "Paket #KN-0192 dikirim", d: "Estimasi tiba 29 Nov.", when: "Baru", unread: true },
    { t: "Pembayaran #KN-0192 berhasil", d: "Pabrik menyiapkan lotmu.", when: "Kemarin", unread: true },
    { t: "Lot perca katun polos tersedia", d: "Stok 300 kg siap dipesan di katalog regional.", when: "2 hari lalu", unread: false },
  ],
  admin: [
    { t: "Verifikasi menunggu", d: "Ada akun yang menunggu pemeriksaan di Panel admin.", when: "Baru", unread: true },
    { t: "Konfirmasi penerimaan menunggu", d: "Pesanan yang diantar pabrik perlu kamu konfirmasi setelah tiba.", when: "Kemarin", unread: false },
  ],
  pengguna: [
    { t: "Workshop baru dibuka", d: "Lihat jadwal workshop offline dari UMKM di menu Workshop.", when: "Baru", unread: true },
  ],
  pabrik: [
    { t: "Pesanan #KN-0192 masuk", d: "Siapkan lot Offcut denim polos.", when: "Baru", unread: true },
    { t: "Lot Offcut denim polos tayang", d: "Terlihat oleh UMKM di provinsimu.", when: "Kemarin", unread: true },
    { t: "Pesanan menunggu pemeriksaan EXIM", d: "Buka menu Pemeriksaan EXIM untuk melanjutkan.", when: "Baru", unread: true },
    { t: "Pembayaran #KN-0187 masuk", d: "PJP mengabari, siapkan barang.", when: "2 hari lalu", unread: false },
  ],
};

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "Baru" : m < 60 ? `${m} menit lalu` : m < 1440 ? `${Math.round(m / 60)} jam lalu` : `${Math.round(m / 1440)} hari lalu`;
};

/** Notifikasi transaksi tersimpan (pembayaran berhasil, pesanan masuk) di atas, lalu contoh demo per peran. */
function Notifikasi({ role }: { role: Role }) {
  const mine = useMyNotifs();
  const session = useSession();
  const [demo, setDemo] = useState(NOTIFS[role]);
  const items = [
    ...mine.map((n) => ({ key: n.id, t: n.t, d: n.d, when: ago(n.at), unread: !n.read, href: n.href })),
    ...demo.map((n) => ({ key: n.t, ...n, href: undefined as string | undefined })),
  ];
  const readAll = () => {
    const k = accountKey(session);
    if (k) markAllRead(k);
    setDemo((l) => l.map((n) => ({ ...n, unread: false })));
  };
  return (
    <section id="notifikasi" aria-label="Notifikasi" className={`${panel} scroll-mt-28 overflow-hidden`}>
      <div className="flex items-center justify-between px-6 py-5">
        <h2 className="flex items-center gap-2.5 text-[18px] font-medium">
          <Bell aria-hidden="true" className="size-[18px] text-brand" strokeWidth={1.8} />
          Notifikasi
        </h2>
        <button
          type="button"
          onClick={readAll}
          className="text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover"
        >
          Tandai terbaca
        </button>
      </div>
      <ul role="region" aria-label="Daftar notifikasi" tabIndex={0} className="max-h-[320px] overflow-y-auto overscroll-contain">
        {items.map((n) => (
          <li key={n.key} className="flex items-start gap-3 border-t border-border px-6 py-4">
            <span
              aria-hidden="true"
              className={`mt-[7px] size-2 shrink-0 rounded-full ${n.unread ? "bg-brand" : "bg-border-strong"}`}
            />
            <div className="min-w-0 flex-1">
              <p className={`text-[14px] ${n.unread ? "font-medium" : ""}`}>
                {n.t}
                {n.unread && <span className="sr-only"> (belum dibaca)</span>}
              </p>
              <p className="mt-0.5 text-[13px] text-text-muted">{n.d}</p>
              {n.href && (
                <Link href={n.href} className="mt-1 inline-block text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
                  Buka
                </Link>
              )}
            </div>
            <span className="shrink-0 text-[12px] text-text-muted">{n.when}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ProfilView() {
  const role = useRole();
  const a = useAccount();
  const router = useRouter();
  const saved = useProfil(role ?? "umkm");
  if (!role || !a || saved === undefined) return null; // dijaga RoleGuard, tunggu hidrasi

  const onLogout = async () => {
    try {
      // Keluar dari Firebase juga bila sesi berasal dari login Google
      const { signOutFirebase } = await import("../auth/google-auth");
      await signOutFirebase();
    } catch {
      /* sesi dummy: tidak ada yang perlu ditutup di Firebase */
    }
    logout();
    router.push("/");
  };

  return (
    <section aria-label="Profil" className="pt-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-9 sm:px-10 lg:px-16">
        <ProfilForm key={role} role={role} a={a} saved={saved} notif={<Notifikasi key={role} role={role} />} onLogout={onLogout} />
        <p className="pt-10 text-[12px] text-text-muted">
          {CLOUD ? `Data profil tersimpan di akunmu (${ROLE_LABEL[role]}).` : `Data profil tersimpan di browser ini saja (${ROLE_LABEL[role]}). Notifikasi adalah contoh demo untuk mock up.`}
        </p>
      </div>
    </section>
  );
}

"use client";

import { m as motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { StatusPill } from "../../components/ui/table";
import { inputBox } from "../../components/ui/styles";
import { LOTS } from "../../lib/data/seed/lots";
import { ORDER_STATUS_LABEL } from "../../lib/domain/commerce";
import { PENGELUARAN_LABEL } from "../../lib/domain/types";
import { TICKET_STATUS_LABEL } from "../../lib/domain/workshop";
import { num, rupiah } from "../../lib/format";
import { isKawasanBerikat, saveProfil, SEKTOR_LABEL } from "../akun/profil";
import {
  adminRevokePengguna,
  adminSuspendPengguna,
  adminUnsuspendPengguna,
  adminVerifyPengguna,
} from "../auth/pengguna";
import DokumenMenu from "../dokumen/DokumenMenu";
import { LockTiles, LotThumb } from "../pabrik/tiles";
import { advanceOrder, ORDER_STEPS } from "../umkm/pesanan/orders";
import { useWorkshops } from "../workshop/store";
import { type Kind, PG_LABEL, PG_TONE, V_LABEL, V_TONE, kotaOf, tgl, useAkunById, usePenggunaById, usePesanan, vstatus } from "./data";
import { back, Card, Kv, PageHead } from "./ui";

const btn = "h-11 rounded-[2px] px-5 text-[14px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const NotFound = ({ href, label }: { href: string; label: string }) => (
  <div className="flex flex-col items-start gap-4">
    <PageHead title="Tidak ditemukan" desc="Data ini tidak ada di browser ini." />
    {back(href, label)}
  </div>
);

const mask = (n?: string) => (n && n.length > 4 ? `•••• ${n.slice(-4)}` : n || "");

/** Detail satu akun UMKM atau pabrik, dengan keputusan verifikasi untuk akun demo milik browser ini. */
export function DetailAkun({ kind }: { kind: Kind }) {
  const id = useSearchParams().get("id");
  const a = useAkunById(kind, id);
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const umkm = kind === "umkm";
  const list = `/admin/${kind}`;
  if (!a) return <NotFound href={list} label={`Kembali ke daftar ${umkm ? "UMKM" : "pabrik"}`} />;

  const p = a.p;
  const v = vstatus(p);
  const pending = !a.sample && v === "menunggu";
  const decide = (ok: boolean) => {
    saveProfil(kind, ok ? { ...p, approvedAt: new Date().toISOString(), revisionNote: undefined } : { ...p, submittedAt: undefined, approvedAt: undefined, revisionNote: note.trim() || "Lengkapi bukti usaha lalu kirim ulang." });
    setAsking(false);
    setNote("");
  };

  const steps = umkm ? ["Identitas", "Bukti usaha", "Kebutuhan material", "Cek admin"] : ["Identitas", "Izin dan bukti usaha", "Cek admin"];
  const done = v === "ok" ? steps.length : v === "menunggu" ? steps.length - 1 : p.docs.length || p.nib ? 2 : 1;

  return (
    <div className="flex flex-col gap-7">
      {back(list, `Kembali ke daftar ${umkm ? "UMKM" : "pabrik"}`)}
      <PageHead
        title={p.business}
        desc={`${p.person}${p.jabatan ? `, ${p.jabatan}` : ""}. ${kotaOf(p)}, ${p.provinsi ?? ""}.`}
        action={<StatusPill tone={V_TONE[v]}>{V_LABEL[v]}</StatusPill>}
      />
      {a.sample && <p className="rounded-[2px] bg-warn-soft px-4 py-3 text-[13px] leading-5">Baris contoh demo: data rekaan, tidak bisa diubah. Akun demo milik browser ini bisa diputuskan.</p>}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Penanggung jawab">
            <dl className="flex flex-col gap-3">
              <Kv k="Nama" v={p.person} />
              <Kv k="Jabatan" v={p.jabatan} />
              <Kv k="Telepon" v={p.phone} />
              <Kv k="Email" v={p.email} />
            </dl>
          </Card>
          <Card title={umkm ? "Usaha dan kebutuhan" : "Pabrik"}>
            <dl className="flex flex-col gap-3">
              {umkm ? (
                <>
                  <Kv k="Jenis usaha" v={p.usaha?.jenis} />
                  <Kv k="Produk utama" v={p.usaha?.produk} />
                  <Kv k="Kain dicari" v={p.needs?.fabric} />
                  <Kv k="Kebutuhan per bulan" v={p.needs?.monthlyKg ? `${p.needs.monthlyKg} kg` : ""} />
                  <Kv k="Anggaran per bulan" v={p.needs?.budget ? rupiah(Number(p.needs.budget) || 0) : ""} />
                </>
              ) : (
                <>
                  <Kv k="Kegiatan usaha" v={p.pabrik?.sektor ? SEKTOR_LABEL[p.pabrik.sektor] : ""} />
                  <Kv k="Jenis sisa utama" v={p.pabrik?.jenisSisa} />
                  <Kv
                    k="Status Kawasan Berikat"
                    v={isKawasanBerikat(p.pabrik) ? "Kawasan Berikat (izin KB wajib)" : "Bukan Kawasan Berikat (izin KB opsional)"}
                  />
                  <Kv
                    k="Izin Kawasan Berikat"
                    v={p.pabrik?.nomorIzinKB || (isKawasanBerikat(p.pabrik) ? "" : "Opsional (bukan Kawasan Berikat)")}
                  />
                  <Kv
                    k="Kantor pabean"
                    v={p.pabrik?.kantorPabean || (isKawasanBerikat(p.pabrik) ? "" : "Opsional (bukan Kawasan Berikat)")}
                  />
                  <Kv k="Petugas lapangan" v={[p.pabrik?.picNama, p.pabrik?.picTelepon].filter(Boolean).join(", ")} />
                  <Kv k="Jam serah terima" v={p.pabrik?.jamAmbil} />
                </>
              )}
            </dl>
          </Card>
          <Card title="Alamat dan pajak">
            <dl className="flex flex-col gap-3">
              <Kv k="Alamat" v={p.address} />
              <Kv k="Alamat kirim" v={p.alamatKirim || "Sama dengan alamat usaha"} />
              <Kv k="NPWP" v={p.npwp} />
              <Kv k={umkm ? "NIB (opsional)" : "NIB (wajib)"} v={p.nib} />
              {!umkm && <Kv k="Rekening pencairan" v={p.rekening?.nomor ? `${p.rekening.bank}, ${mask(p.rekening.nomor)}, a.n. ${p.rekening.atasNama}` : ""} />}
            </dl>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Verifikasi" aside={<StatusPill tone={V_TONE[v]}>{V_LABEL[v]}</StatusPill>}>
            <ol className="grid grid-cols-2 gap-2" aria-label="Jalur verifikasi">
              {steps.map((s, i) => {
                const st = i < done ? "done" : i === done ? "now" : "next";
                return (
                  <motion.li
                    key={s}
                    className={`flex h-[64px] flex-col justify-end rounded-[2px] px-3 py-2 text-[13px] font-medium ${st === "done" ? "bg-brand text-on-dark" : st === "now" ? "bg-accent text-text" : "bg-brand-soft text-text-muted"}`}
                    initial={{ opacity: 0, scaleX: 0.6 }}
                    animate={{ opacity: 1, scaleX: 1 }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: 0.1 + i * 0.08 }}
                    style={{ originX: 0 }}
                  >
                    {s}
                  </motion.li>
                );
              })}
            </ol>
            <div className="flex flex-col gap-2">
              <p className="text-[14px] font-medium">Bukti usaha</p>
              {p.docs.length ? (
                <ul className="flex flex-col gap-2">
                  {p.docs.map((d) => (
                    <li key={d} className="rounded-[2px] border border-line bg-card px-3.5 py-2 text-[13px]">
                      {d}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-text-muted">{p.nib ? "Hanya NIB, tanpa berkas lain." : "Belum ada berkas."}</p>
              )}
            </div>
            {p.revisionNote && v === "revisi" && <p className="rounded-[2px] bg-warn-soft px-3.5 py-3 text-[13px] leading-5">Catatan revisi: {p.revisionNote}</p>}
            {pending && !asking && (
              <div className="flex flex-wrap gap-2.5">
                <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={() => decide(true)} className={`${btn} bg-brand text-surface hover:bg-brand-hover`}>
                  Setujui
                </motion.button>
                <button type="button" onClick={() => setAsking(true)} className={`${btn} border border-border-strong hover:bg-card`}>
                  Minta revisi
                </button>
              </div>
            )}
            {pending && asking && (
              <div className="flex flex-col gap-2.5">
                <label htmlFor="rev" className="text-[14px] font-medium">
                  Catatan revisi
                </label>
                <textarea id="rev" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputBox} h-auto resize-y py-3 leading-5`} />
                <div className="flex gap-2.5">
                  <button type="button" onClick={() => decide(false)} className={`${btn} bg-brand text-surface hover:bg-brand-hover`}>
                    Kirim catatan
                  </button>
                  <button type="button" onClick={() => setAsking(false)} className={`${btn} border border-border-strong hover:bg-card`}>
                    Batal
                  </button>
                </div>
              </div>
            )}
            {!pending && !a.sample && v !== "ok" && <p className="text-[13px] text-text-muted">Menunggu pengguna mengirim data untuk diperiksa.</p>}
            <p className="text-[12px] text-text-muted">Bergabung {tgl(a.joined)}.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}

const SHORT = ["Dibuat", "Dibayar", "Disiapkan", "Dikirim", "Diterima", "Selesai"];

/** Detail satu pesanan: tahap, Compliance Lock, konfirmasi kurir, dan dokumen. */
export function DetailPesanan() {
  const id = useSearchParams().get("id");
  const r = usePesanan().find(({ o }) => o.id === id);
  if (!r) return <NotFound href="/admin/pesanan" label="Kembali ke daftar pesanan" />;
  const { o, sample } = r;
  const kirim = o.pickup === "kirim";
  const lot = LOTS.find((l) => l.slug === o.slug);
  const lock = o.statusPengeluaran ?? "draf";
  const steps = ORDER_STEPS(o.pickup);

  return (
    <div className="flex flex-col gap-7">
      {back("/admin/pesanan", "Kembali ke daftar pesanan")}
      <PageHead
        title={`Pesanan #${o.id}`}
        desc={`${o.title}, ${num(o.qty)} ${o.unit}, ${rupiah(o.qty * o.price)}. Dibuat ${tgl(o.createdAt)}.`}
        action={<StatusPill tone={o.status === 0 ? "wait" : o.status === 5 ? "idle" : "ok"}>{steps[o.status].t}</StatusPill>}
      />
      {sample && <p className="rounded-[2px] bg-warn-soft px-4 py-3 text-[13px] leading-5">Pesanan contoh demo: tidak bisa diubah.</p>}

      <Card title="Tahap pesanan">
        <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Tahap pesanan">
          {SHORT.map((s, i) => (
            <motion.li
              key={s}
              aria-current={i === o.status ? "step" : undefined}
              className={`flex h-[60px] flex-col justify-end rounded-[2px] px-3 py-2 text-[13px] font-medium ${i < o.status ? "bg-brand text-on-dark" : i === o.status ? "bg-accent text-text" : "bg-brand-soft text-text-muted"}`}
              initial={{ opacity: 0, scaleX: 0.6 }}
              animate={{ opacity: 1, scaleX: 1 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: 0.06 * i }}
              style={{ originX: 0 }}
            >
              {s}
            </motion.li>
          ))}
        </ol>
      </Card>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Ringkasan">
            <div className="flex gap-4">
              <LotThumb lot={lot} seed={9} />
              <p className="text-[13px] leading-5 text-text-muted">
                {lot?.title ?? o.title}. {lot?.category}, {lot?.lotType}. Kode lot {o.code}.
              </p>
            </div>
            <dl className="flex flex-col gap-3">
              <Kv k="Pembeli" v={<Link className="text-brand underline underline-offset-4" href="/admin/umkm/detail?id=umkm-demo">{o.buyer ? o.buyer.business || o.buyer.person : "Sari Jahit Rumahan"}</Link>} />
              <Kv k="Pabrik" v={<Link className="text-brand underline underline-offset-4" href="/admin/pabrik/detail?id=pabrik-demo">CV Contoh Tekstil</Link>} />
              <Kv k="Penerimaan" v={kirim ? `Diantar kurir ${o.courier === "J&T" ? "J&T Express" : (o.courier ?? "JNE")}` : "Ambil sendiri"} />
              {kirim && <Kv k="Tujuan" v={o.address} />}
              <Kv k="Resi atau kode pickup" v={o.resi} />
              <Kv k="Virtual account" v={o.va} />
            </dl>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Compliance Lock" aside={<StatusPill tone={lock === "terpenuhi" ? "ok" : lock === "draf" ? "idle" : "wait"}>{PENGELUARAN_LABEL[lock]}</StatusPill>}>
            <LockTiles status={lock} />
            <p className="text-[13px] leading-5 text-text-muted">Hanya EXIM yang menyatakan persyaratan terpenuhi. Barang tidak keluar hanya karena UMKM sudah membayar.</p>
          </Card>
          {kirim && o.status === 3 && !sample && (
            <Card title="Konfirmasi kurir" desc="Paket sudah dikirim. Teruskan setelah kurir mengonfirmasi barang sampai.">
              <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={() => advanceOrder(o.id)} className={`${btn} bg-brand text-surface hover:bg-brand-hover`}>
                Teruskan konfirmasi kurir
              </motion.button>
            </Card>
          )}
          <DokumenMenu order={o} role="admin" title="Dokumen" />
        </div>
      </div>
    </div>
  );
}

/** Detail satu akun Pengguna (masyarakat umum): identitas, riwayat workshop & produk, serta moderasi Admin. */
export function DetailPengguna() {
  const id = useSearchParams().get("id");
  const u = usePenggunaById(id);
  const workshops = useWorkshops();
  const [suspending, setSuspending] = useState(false);
  const [reason, setReason] = useState("");
  if (!u) return <NotFound href="/admin/pengguna" label="Kembali ke daftar Pengguna" />;

  const { akun, sample, status, metode, tickets, orders, paidTotal } = u;
  const wsName = (wsId: string) => workshops.find((w) => w.id === wsId)?.title ?? wsId;

  const confirmSuspend = () => {
    adminSuspendPengguna(akun.id, reason);
    setSuspending(false);
    setReason("");
  };

  return (
    <div className="flex flex-col gap-7">
      {back("/admin/pengguna", "Kembali ke daftar Pengguna")}
      <PageHead
        title={akun.name}
        desc={`${akun.email}. Masuk lewat ${metode}. Bergabung ${tgl(akun.createdAt)}.`}
        action={<StatusPill tone={PG_TONE[status]}>{PG_LABEL[status]}</StatusPill>}
      />
      {sample && (
        <p className="rounded-[2px] bg-warn-soft px-4 py-3 text-[13px] leading-5">
          Baris contoh demo: data rekaan yang terhubung dengan transaksi contoh. Masuk atau daftar sebagai Pengguna di browser ini untuk menguji tindakan verifikasi dan penangguhan.
        </p>
      )}
      {status === "ditangguhkan" && (
        <p role="status" className="rounded-[2px] border border-accent bg-warn-soft px-4 py-3 text-[13px] leading-5">
          Akun sedang ditangguhkan: {akun.suspendReason || "Ditinjau Admin Kainara."} Akun tidak dapat mendaftar workshop atau membeli produk sampai diaktifkan kembali.
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Identitas akun">
            <dl className="flex flex-col gap-3">
              <Kv k="Nama lengkap" v={akun.name} />
              <Kv k="Email" v={akun.email} />
              <Kv k="Metode masuk" v={metode === "Google" ? "Google OAuth (otomatis terverifikasi)" : metode === "Demo" ? "Akun demo lokal" : "Email dan kata sandi"} />
              <Kv k="Status akun" v={PG_LABEL[status]} />
              <Kv k="Bergabung" v={tgl(akun.createdAt)} />
              <Kv k="Terverifikasi pada" v={akun.verifiedAt ? tgl(akun.verifiedAt) : "Belum terverifikasi"} />
              <Kv k="ID akun" v={<span className="font-mono text-[12px]">{akun.id}</span>} />
            </dl>
          </Card>

          <Card title="Riwayat tiket workshop" desc={`${tickets.length} tiket tercatat.`}>
            {tickets.length === 0 ? (
              <p className="text-[13px] text-text-muted">Belum pernah mendaftar workshop.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {tickets.map((t) => (
                  <li key={t.code} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium">{wsName(t.workshopId)}</p>
                      <p className="text-[12px] text-text-muted">
                        Kode {t.code}, {tgl(t.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusPill tone={t.status === "dibatalkan" ? "idle" : t.status === "menunggu" ? "wait" : "ok"}>
                        {TICKET_STATUS_LABEL[t.status]}
                      </StatusPill>
                      <span className="text-[14px] font-medium tabular-nums">{t.amount > 0 ? rupiah(t.amount) : "Gratis"}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Riwayat pembelian produk UMKM" desc={`${orders.length} pesanan tercatat.`}>
            {orders.length === 0 ? (
              <p className="text-[13px] text-text-muted">Belum pernah membeli produk olahan UMKM.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {orders.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium">{o.title}</p>
                      <p className="text-[12px] text-text-muted">
                        #{o.id}, {num(o.qty)} {o.unit}, penjual {o.seller}, {tgl(o.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusPill tone={o.status === "dibatalkan" ? "idle" : o.status === "menunggu" ? "wait" : "ok"}>
                        {ORDER_STATUS_LABEL[o.status]}
                      </StatusPill>
                      <span className="text-[14px] font-medium tabular-nums">{rupiah(o.amount)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Ringkasan aktivitas">
            <dl className="flex flex-col gap-3">
              <Kv k="Tiket workshop aktif" v={`${num(u.ticketCount)} tiket`} />
              <Kv k="Pesanan produk aktif" v={`${num(u.orderCount)} pesanan`} />
              <Kv k="Total belanja terbayar" v={<span className="text-brand">{rupiah(paidTotal)}</span>} />
            </dl>
          </Card>

          <Card title="Tindakan admin" aside={<StatusPill tone={PG_TONE[status]}>{PG_LABEL[status]}</StatusPill>}>
            {sample ? (
              <p className="text-[13px] leading-5 text-text-muted">
                Tindakan aktif untuk akun Pengguna yang didaftarkan atau masuk di browser ini.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {status === "ditangguhkan" ? (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => adminUnsuspendPengguna(akun.id)}
                    className={`${btn} bg-brand text-surface hover:bg-brand-hover`}
                  >
                    Aktifkan kembali akun
                  </motion.button>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2.5">
                      {status === "belum" ? (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          onClick={() => adminVerifyPengguna(akun.id)}
                          className={`${btn} bg-brand text-surface hover:bg-brand-hover`}
                        >
                          Verifikasi akun
                        </motion.button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => adminRevokePengguna(akun.id)}
                          className={`${btn} border border-border-strong hover:bg-card`}
                        >
                          Cabut verifikasi
                        </button>
                      )}
                      {!suspending && (
                        <button
                          type="button"
                          onClick={() => setSuspending(true)}
                          className={`${btn} border border-border-strong hover:bg-warn-soft`}
                        >
                          Tangguhkan akun
                        </button>
                      )}
                    </div>
                    {suspending && (
                      <div className="flex flex-col gap-2.5 pt-1">
                        <label htmlFor="suspend-reason" className="text-[13px] font-medium">
                          Alasan penangguhan
                        </label>
                        <textarea
                          id="suspend-reason"
                          rows={3}
                          placeholder="Contoh: terindikasi pembatalan berulang atau data tidak valid"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          className={`${inputBox} h-auto resize-y py-3 leading-5`}
                        />
                        <div className="flex gap-2.5">
                          <button type="button" onClick={confirmSuspend} className={`${btn} bg-brand text-surface hover:bg-brand-hover`}>
                            Simpan penangguhan
                          </button>
                          <button type="button" onClick={() => setSuspending(false)} className={`${btn} border border-border-strong hover:bg-card`}>
                            Batal
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
                <p className="text-[12px] leading-5 text-text-muted">
                  Perubahan status langsung berpengaruh ke izin mendaftar workshop dan membeli produk UMKM, serta mengirim notifikasi ke akun Pengguna.
                </p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

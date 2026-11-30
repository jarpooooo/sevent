"use client";

import { m as motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { StatusPill } from "../../components/ui/table";
import { LOTS } from "../../lib/data/seed/lots";
import { ORDER_STATUS_LABEL } from "../../lib/domain/commerce";
import { PENGELUARAN_LABEL } from "../../lib/domain/types";
import { activeTickets, seatsLeft, TICKET_STATUS_LABEL, type Workshop } from "../../lib/domain/workshop";
import { umkmCommission } from "../../lib/domain/commerce";
import { num, rupiah } from "../../lib/format";
import { buktiKey, useBukti } from "../akun/bukti";
import { isKawasanBerikat, SEKTOR_LABEL } from "../akun/profil";
import DokumenMenu from "../dokumen/DokumenMenu";
import { dokUrl } from "../dokumen/links";
import { LockTiles, LotThumb } from "../pabrik/tiles";
import { advanceOrder, ORDER_STEPS } from "../umkm/pesanan/orders";
import { adminSetWorkshopStatus, useHydrated, useTickets, useWorkshops } from "../workshop/store";
import { fmtDate, fmtTime } from "../workshop/ui";
import {
  type Kind, PG_LABEL, PG_OPTIONS, PG_TONE, type PenggunaStatus, setAkunStatus, setPenggunaStatus, setPesananStatus,
  V_LABEL, V_OPTIONS, V_TONE, WS_OPTIONS, type VStatus, kotaOf, tgl, useAkunById, usePenggunaById, usePesanan, vstatus,
} from "./data";
import BerkasViewer, { type Berkas } from "./BerkasViewer";
import { LaporanPabrik, LaporanPengguna, LaporanUmkm } from "./LaporanAkun";
import { back, Card, Kv, PageHead, StatusEditor } from "./ui";

const btn = "h-11 rounded-[2px] px-5 text-[14px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const NotFound = ({ href, label }: { href: string; label: string }) => (
  <div className="flex flex-col items-start gap-4">
    <PageHead title="Tidak ditemukan" desc="Data ini tidak ada di browser ini." />
    {back(href, label)}
  </div>
);

const dlink = "font-medium text-brand underline underline-offset-4 hover:text-brand-hover";

const mask = (n?: string) => (n && n.length > 4 ? `•••• ${n.slice(-4)}` : n || "");

/** Detail satu akun UMKM atau pabrik, dengan keputusan verifikasi untuk akun demo milik browser ini. */
export function DetailAkun({ kind }: { kind: Kind }) {
  const id = useSearchParams().get("id");
  const a = useAkunById(kind, id);
  const bukti = useBukti();
  const [open, setOpen] = useState<Berkas | null>(null);
  const umkm = kind === "umkm";
  const list = `/admin/${kind}`;
  if (!a) return <NotFound href={list} label={`Kembali ke daftar ${umkm ? "UMKM" : "pabrik"}`} />;

  const p = a.p;
  const v = vstatus(p);

  const steps = umkm ? ["Identitas", "Bukti usaha", "Kebutuhan material", "Cek admin"] : ["Identitas", "Izin dan bukti usaha", "Cek admin"];
  const done = v === "ok" ? steps.length : v === "menunggu" ? steps.length - 1 : p.docs.length || p.nib ? 2 : 1;

  return (
    <div className="flex flex-col gap-7">
      {open && <BerkasViewer berkas={open} onClose={() => setOpen(null)} />}
      {back(list, `Kembali ke daftar ${umkm ? "UMKM" : "pabrik"}`)}
      <PageHead
        title={p.business}
        desc={`${p.person}${p.jabatan ? `, ${p.jabatan}` : ""}. ${kotaOf(p)}, ${p.provinsi ?? ""}.`}
        action={<StatusPill tone={V_TONE[v]}>{V_LABEL[v]}</StatusPill>}
      />
      {a.sample && <p className="rounded-[2px] bg-warn-soft px-4 py-3 text-[13px] leading-5">Baris contoh demo: data rekaan. Status verifikasinya tetap bisa diubah dan tersimpan di browser ini.</p>}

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
          <Card title={umkm ? "Laporan penghasilan" : "Laporan keuangan"} desc={umkm ? "Dibuat otomatis dari penjualan workshop dan produk usaha ini, dengan komisi platform 5%." : "Dibuat otomatis dari penjualan lot Grade A dan B pabrik ini, dengan komisi platform 2%."}>
            {umkm ? <LaporanUmkm akun={a} /> : <LaporanPabrik akun={a} />}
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
                  {p.docs.map((d) => {
                    const b = a.sample ? undefined : bukti.find((x) => x.key === buktiKey(kind, d));
                    return (
                      <li key={d} className="flex items-center justify-between gap-3 rounded-[2px] border border-line bg-card px-3.5 py-2 text-[13px]">
                        <span className="min-w-0 truncate">{d}</span>
                        <button
                          type="button"
                          onClick={() => setOpen({ name: d, sub: `${p.business}, ${umkm ? "UMKM" : "pabrik"}`, type: b?.type, data: b?.data })}
                          className="shrink-0 font-medium text-brand underline underline-offset-4 hover:text-brand-hover"
                          aria-label={`Pratinjau ${d}`}
                        >
                          Pratinjau
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[13px] text-text-muted">{p.nib ? "Hanya NIB, tanpa berkas lain." : "Belum ada berkas."}</p>
              )}
            </div>
            {p.revisionNote && v === "revisi" && <p className="rounded-[2px] bg-warn-soft px-3.5 py-3 text-[13px] leading-5">Catatan revisi: {p.revisionNote}</p>}
            <div className="flex flex-col gap-2 border-t border-line pt-4">
              <p className="text-[14px] font-medium">Ubah status manual</p>
              <StatusEditor
                options={V_OPTIONS}
                value={v}
                noteOn="revisi"
                noteLabel="Catatan revisi"
                noteHint="Contoh: tambahkan foto tempat produksi."
                onApply={(nv, note) => setAkunStatus(a, nv as VStatus, note)}
              />
              {!a.sample && <p className="text-[12px] leading-5 text-text-muted">Akun demo menerima notifikasi tiap kali status berubah.</p>}
            </div>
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
  const steps = ORDER_STEPS(o.pickup, o.price === 0);

  return (
    <div className="flex flex-col gap-7">
      {back("/admin/pesanan", "Kembali ke daftar pesanan")}
      <PageHead
        title={`Pesanan #${o.id}`}
        desc={`${o.title}, ${num(o.qty)} ${o.unit}, ${rupiah(o.qty * o.price)}. Dibuat ${tgl(o.createdAt)}.`}
        action={<StatusPill tone={o.status === 0 ? "wait" : o.status === 5 ? "idle" : "ok"}>{steps[o.status].t}</StatusPill>}
      />
      {sample && <p className="rounded-[2px] bg-warn-soft px-4 py-3 text-[13px] leading-5">Pesanan contoh demo. Tahapnya tetap bisa diubah dan tersimpan di browser ini.</p>}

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
          <Card title="Ubah tahap manual" desc="Pilih tahap pesanan yang benar, lalu terapkan. Compliance Lock tetap hanya dinyatakan EXIM.">
            <StatusEditor
              options={steps.map((st, i) => ({ v: String(i), t: st.t }))}
              value={String(o.status)}
              onApply={(v) => setPesananStatus(r, Number(v) as typeof o.status)}
            />
          </Card>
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
  if (!u) return <NotFound href="/admin/pengguna" label="Kembali ke daftar Pengguna" />;

  const { akun, sample, status, metode, tickets, orders, paidTotal } = u;
  const wsName = (wsId: string) => workshops.find((w) => w.id === wsId)?.title ?? wsId;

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
          Baris contoh demo: data rekaan yang terhubung dengan transaksi contoh. Status akunnya tetap bisa diubah dan tersimpan di browser ini.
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

          <Card title="Riwayat tiket workshop" desc={`${tickets.length} tiket tercatat. Tiket dan nota bisa dipratinjau dengan zoom.`}>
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
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      {t.status !== "menunggu" && t.status !== "dibatalkan" && (
                        <span className="flex gap-x-3 text-[13px]">
                          <Link href={dokUrl("tiket-workshop", t.code)} className={dlink} aria-label={`Pratinjau tiket ${t.code}`}>
                            Tiket
                          </Link>
                          {t.amount > 0 && (
                            <Link href={dokUrl("nota-workshop", t.code)} className={dlink} aria-label={`Pratinjau nota ${t.code}`}>
                              Nota
                            </Link>
                          )}
                        </span>
                      )}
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
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      {(o.status === "lunas" || o.status === "dikirim") && (
                        <Link href={dokUrl("nota-produk", o.id)} className={`${dlink} text-[13px]`} aria-label={`Pratinjau nota ${o.id}`}>
                          Nota
                        </Link>
                      )}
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

          <Card title="Laporan belanja" desc="Dibuat otomatis dari tiket workshop dan pesanan produk yang sudah dibayar akun ini. Pembeli tidak dikenai biaya platform.">
            <LaporanPengguna u={u} />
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

          <Card title="Ubah status manual" aside={<StatusPill tone={PG_TONE[status]}>{PG_LABEL[status]}</StatusPill>}>
            <StatusEditor
              options={PG_OPTIONS}
              value={status}
              noteOn="ditangguhkan"
              noteLabel="Alasan penangguhan"
              noteHint="Contoh: terindikasi pembatalan berulang atau data tidak valid"
              onApply={(v, note) => setPenggunaStatus(u, v as PenggunaStatus, note)}
            />
            <p className="text-[12px] leading-5 text-text-muted">
              Perubahan status langsung berpengaruh ke izin mendaftar workshop dan membeli produk UMKM{sample ? "" : ", serta mengirim notifikasi ke akun Pengguna"}.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/** Detail satu workshop: acara, peserta, pendapatan, daftar peserta yang bisa dipratinjau, dan ubah status pendaftaran. */
export function DetailWorkshop() {
  const id = useSearchParams().get("id");
  const hydrated = useHydrated();
  const w = useWorkshops().find((x) => x.id === id);
  const tickets = useTickets();
  if (!hydrated) return null;
  if (!w) return <NotFound href="/admin/workshop" label="Kembali ke daftar workshop" />;

  const all = tickets.filter((t) => t.workshopId === w.id);
  const active = activeTickets(tickets, w.id);
  const hadir = active.filter((t) => t.status === "dikonfirmasi").length;
  const omzet = active.filter((t) => t.status === "lunas" || t.status === "dikonfirmasi").reduce((n, t) => n + t.amount, 0);
  const komisi = umkmCommission(omzet);

  return (
    <div className="flex flex-col gap-7">
      {back("/admin/workshop", "Kembali ke daftar workshop")}
      <PageHead
        title={w.title}
        desc={`${w.organizer}. ${fmtDate(w.date)}, ${fmtTime(w)}. ${w.venue}.`}
        action={<StatusPill tone={w.status === "buka" ? "ok" : "idle"}>{w.status === "buka" ? "Pendaftaran buka" : "Pendaftaran tutup"}</StatusPill>}
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Acara">
            <dl className="flex flex-col gap-3">
              <Kv k="Penyelenggara" v={w.organizer} />
              <Kv k="Tanggal" v={fmtDate(w.date)} />
              <Kv k="Jam" v={fmtTime(w)} />
              <Kv k="Lokasi" v={w.venue} />
              <Kv k="Alamat" v={w.address} />
              <Kv k="Harga tiket" v={w.price > 0 ? rupiah(w.price) : "Gratis"} />
              <Kv k="Dibuat" v={tgl(w.createdAt)} />
            </dl>
            {w.description && <p className="text-[13px] leading-5 text-text-muted">{w.description}</p>}
          </Card>

          <Card title="Peserta" desc={`${active.length} dari ${w.quota} kursi terisi, ${all.length - active.length} dibatalkan.`}>
            {all.length === 0 ? (
              <p className="text-[13px] text-text-muted">Belum ada peserta.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {all.map((t) => (
                  <li key={t.code} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium">{t.name}</p>
                      <p className="truncate text-[12px] text-text-muted">
                        Kode {t.code}, {t.email}, daftar {tgl(t.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      {t.status !== "menunggu" && t.status !== "dibatalkan" && (
                        <Link href={dokUrl("tiket-workshop", t.code)} className={`${dlink} text-[13px]`} aria-label={`Pratinjau tiket ${t.code}`}>
                          Tiket
                        </Link>
                      )}
                      <StatusPill tone={t.status === "dibatalkan" ? "idle" : t.status === "menunggu" ? "wait" : "ok"}>{TICKET_STATUS_LABEL[t.status]}</StatusPill>
                      <span className="text-[14px] font-medium tabular-nums">{t.amount > 0 ? rupiah(t.amount) : "Gratis"}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Ringkasan">
            <dl className="flex flex-col gap-3">
              <Kv k="Kursi terisi" v={`${num(active.length)} dari ${num(w.quota)}`} />
              <Kv k="Sisa kuota" v={num(seatsLeft(w, tickets as Parameters<typeof seatsLeft>[1]))} />
              <Kv k="Sudah hadir" v={num(hadir)} />
              <Kv k="Omzet terbayar" v={<span className="text-brand">{rupiah(omzet)}</span>} />
              <Kv k="Komisi platform 5%" v={`-${rupiah(komisi)}`} />
              <Kv k="Pendapatan bersih" v={rupiah(omzet - komisi)} />
            </dl>
          </Card>

          <Card title="Daftar peserta" desc="Lembar absensi yang bisa dicetak penyelenggara.">
            <Link href={dokUrl("daftar-peserta", w.id)} className="inline-flex h-11 items-center self-start rounded-[2px] bg-brand px-5 text-[14px] font-medium text-surface transition-colors hover:bg-brand-hover">
              Pratinjau daftar peserta
            </Link>
          </Card>

          <Card title="Ubah status manual" desc="Tutup pendaftaran bila ada masalah, atau buka lagi. Penyelenggara menerima notifikasi.">
            <StatusEditor options={WS_OPTIONS} value={w.status} onApply={(v) => adminSetWorkshopStatus(w.id, v as Workshop["status"])} />
          </Card>
        </div>
      </div>
    </div>
  );
}

"use client";

import { bukaKalender } from "../../components/ui/kalender";
import { m as motion } from "motion/react";
import { ClipboardList, ListChecks, Package, ShieldCheck } from "lucide-react";
import Title from "./Title";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { inputBox, panel } from "../../components/ui/styles";
import { StatusPill } from "../../components/ui/table";
import { useLotBySlug } from "../umkm/katalog/lots-cloud";
import { lockOf } from "../../lib/domain/lock";
import { type Order, PENGELUARAN_LABEL, type PengeluaranStatus } from "../../lib/domain/types";
import { num, rupiah, waktu } from "../../lib/format";
import { Field, Grid } from "../akun/FormParts";
import DokumenMenu from "../dokumen/DokumenMenu";
import { advanceOrder, cancelLotOrder, COMPLAINT_HOURS, expireLotOrders, isCancelled, patchOrder, useOrder } from "../umkm/pesanan/orders";
import { nomorKirim } from "../../lib/documents/suratjalan";
import { STATUS_LABEL } from "./incoming";
import LotCustomsForm from "./LotCustomsForm";
import { customsComplete, customsOf, useLotCustomsStore } from "./lotdoc";
import PabrikPage from "./PabrikPage";
import { useNow } from "../bayar/PayCountdown";
import { LockTiles, LotThumb } from "./tiles";

const LOCK_TONE: Record<PengeluaranStatus, "ok" | "wait" | "idle"> = {
  draf: "idle",
  verifikasi: "wait",
  dokumen: "wait",
  ditahan: "wait",
  terpenuhi: "ok",
};

const LOCK_TEXT: Record<PengeluaranStatus, string> = {
  draf: "Pesanan belum dikirim ke EXIM. Isi stock opname, pastikan data kepabeanan lot lengkap, lalu tandai disiapkan.",
  verifikasi: "EXIM sedang memeriksa asal barang, klasifikasi, dan dokumen pengeluaran.",
  dokumen: "EXIM meminta dokumen tambahan. Lengkapi lalu kabari EXIM.",
  ditahan: "Pengeluaran ditahan. Barang belum boleh keluar sampai EXIM memutuskan lain.",
  terpenuhi: "Lot ini sudah lolos pemeriksaan EXIM, jadi pesanan tidak menunggu pemeriksaan lagi. Barang boleh dikirim atau diambil.",
};

const btnPrimary =
  "h-11 rounded-[2px] bg-brand px-5 text-[14px] font-medium text-surface transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50";

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 text-[14px] leading-[17px]">
      <dt className="shrink-0 text-text-muted">{k}</dt>
      <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{v}</dd>
    </div>
  );
}

function Detail({ o }: { o: Order }) {
  const id = useId();
  const kirim = o.pickup === "kirim";
  const store = useLotCustomsStore();
  const customs = customsOf(store, o.slug);
  const lot = useLotBySlug(o.slug);
  const lock = lockOf(o);
  const now = useNow();
  // pesanan lama tanpa cap waktu terima tidak ditahan
  const komplainSampai = (o.receivedMs ?? (Date.parse(o.receivedAt ?? "") || 0)) + COMPLAINT_HOURS * 3600_000;
  const batal = isCancelled(o);
  const [cancelErr, setCancelErr] = useState("");
  useEffect(() => {
    void expireLotOrders();
  }, [o]);

  const [tgl, setTgl] = useState(o.tglOpname ?? "");
  // stok fisik terisi sesuai jumlah pesanan; ubah bila hasil timbang berbeda
  const [fisik, setFisik] = useState(o.stokFisik ?? String(o.qty));
  const [inv, setInv] = useState(o.refItInventory ?? "");
  // nomor surat jalan (atau kode pickup) dibuat otomatis dari kode lot dan nomor pesanan, tidak diketik
  const resi = o.resi || nomorKirim(o);
  const [note, setNote] = useState("");

  const fisikOk = fisik.trim() !== "" && Number.isFinite(Number(fisik)) && Number(fisik) >= 0;
  const opnameOk = !!tgl && fisikOk;
  // Stock opname terkunci hanya bila pesanan dibatalkan, atau barang sudah keluar dan datanya sudah terisi.
  // Pesanan yang tahapnya sudah lewat tapi opname-nya masih kosong tetap bisa diisi, supaya EXIM punya datanya.
  const kunciOpname = batal || (o.status >= 3 && !!o.tglOpname);
  const kunciHint = batal ? "Pesanan dibatalkan, data tidak bisa diubah." : "Terkunci karena barang sudah keluar.";
  const lotOk = customsComplete(customs);
  // "Tandai disiapkan" baru terbuka setelah stock opname dan kode pickup/surat jalan tersimpan, dan isian tidak berbeda dari yang tersimpan
  const tersimpan = !!o.tglOpname && !!o.stokFisik && !!o.resi;
  const belumSimpan = !tersimpan || tgl !== (o.tglOpname ?? "") || fisik.trim() !== (o.stokFisik ?? "") || inv.trim() !== (o.refItInventory ?? "");

  const saveData = (quiet = false) => {
    patchOrder(o.id, { tglOpname: tgl || undefined, stokFisik: fisik.trim() || undefined, refItInventory: inv.trim() || undefined, resi });
    if (!quiet) setNote("Data pesanan tersimpan.");
  };

  const prepare = () => {
    if (belumSimpan) return;
    advanceOrder(o.id);
  };
  const dispatch = () => {
    patchOrder(o.id, { resi });
    advanceOrder(o.id);
  };

  const whyNotPrepare = [!opnameOk && "isi tanggal stock opname dan stok fisik", opnameOk && belumSimpan && `klik Simpan data pesanan dulu (stock opname dan ${kirim ? "nomor surat jalan" : "kode pickup"} belum tersimpan)`, !lotOk && "data kepabeanan lot belum lengkap (HS Code, negara asal, asal bahan), minta EXIM melengkapinya di Pemeriksaan EXIM"].filter(Boolean) as string[];
  const whyNotSend = [lock !== "terpenuhi" && "tunggu EXIM menyatakan persyaratan terpenuhi"].filter(Boolean) as string[];

  return (
    <PabrikPage
      label={`Pesanan ${o.id}`}
      title={`Pesanan #${o.id}`}
      desc="Siapkan barang, isi data yang diminta dokumen, lalu tunggu EXIM sebelum barang keluar."
      note="Dokumen adalah rancangan internal dan perlu divalidasi EXIM pabrik."
      action={<StatusPill tone={batal || o.status === 5 ? "idle" : o.status === 0 ? "wait" : "ok"}>{STATUS_LABEL(o.status, o.pickup, o.price === 0, batal)}</StatusPill>}
    >
      <Link href="/pesanan-masuk" className="-mt-4 text-[13px] font-medium text-brand underline underline-offset-4">
        Kembali ke pesanan masuk
      </Link>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_444px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-label="Ringkasan pesanan" className={`${panel} flex flex-col gap-3 p-[25px]`}>
            <Title icon={Package}>Ringkasan</Title>
            <div className="flex gap-4">
              <LotThumb lot={lot} seed={11} />
              <p className="text-[13px] leading-5 text-text-muted">
                {lot?.title ?? o.title}. {lot?.category}.
              </p>
            </div>
            <dl className="flex flex-col gap-3">
              <Row k="Dipesan" v={waktu(o.createdAt)} />
              {o.paidAt && <Row k="Dibayar" v={waktu(o.paidAt)} />}
              <Row k="Lot" v={`${lot?.title ?? o.title}, ${o.code}`} />
              <Row k="Jumlah" v={`${num(o.qty)} ${o.unit}, ${o.price === 0 ? "gratis (Perca gratis)" : rupiah(o.qty * o.price)}`} />
              <Row k="Pembeli" v={o.buyer ? `${o.buyer.business || o.buyer.person}, ${o.buyer.phone}` : "-"} />
              <Row k="Penerimaan" v={kirim ? "Diantar pabrik, gratis (tanpa kurir)" : "Ambil sendiri, gratis"} />
              {kirim && <Row k="Tujuan" v={o.address ?? "-"} />}
            </dl>
          </section>

          <section aria-label="Stock opname dan pengiriman" className={`${panel} flex flex-col gap-5 p-[25px]`}>
            <div className="flex flex-col gap-1">
              <Title icon={ClipboardList}>Stock opname dan {kirim ? "surat jalan" : "kode pickup"}</Title>
              <p className="max-w-[640px] text-[13px] leading-5 text-text-muted">
                Reservasi dan pembayaran bukan pengeluaran fisik. Stok fisik dicocokkan dengan catatan sistem sebelum barang keluar.
              </p>
            </div>
            <Grid>
              <Field label="Tanggal stock opname" hint={kunciOpname ? kunciHint : undefined} htmlFor={`${id}-tgl`}>
                <input id={`${id}-tgl`} type="date" onClick={bukaKalender} className={inputBox} value={tgl} onChange={(e) => setTgl(e.target.value)} disabled={kunciOpname} />
              </Field>
              <Field label={`Stok fisik (${o.unit})`} hint={kunciOpname ? kunciHint : lot ? `Catatan sistem: ${num(lot.stock)} ${o.unit}.` : undefined} htmlFor={`${id}-fisik`}>
                <input id={`${id}-fisik`} inputMode="decimal" className={`${inputBox} tabular-nums`} value={fisik} onChange={(e) => setFisik(e.target.value)} disabled={kunciOpname} />
              </Field>
              <Field label="Referensi IT Inventory" hint="Boleh kosong." htmlFor={`${id}-inv`}>
                <input id={`${id}-inv`} className={inputBox} value={inv} onChange={(e) => setInv(e.target.value)} disabled={batal} />
              </Field>
              <Field
                label={kirim ? "Nomor surat jalan" : "Kode pickup"}
                hint={`Dibuat otomatis dari kode lot ${o.code}. ${kirim ? "Dokumen surat jalan bisa dilihat di kotak Dokumen di sebelah kanan." : "Kode ini ditunjukkan pembeli saat mengambil."}`}
                htmlFor={`${id}-resi`}
              >
                <input id={`${id}-resi`} className={`${inputBox} cursor-not-allowed select-none bg-line/50 tabular-nums text-text-muted`} value={resi} disabled />
              </Field>
            </Grid>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" onClick={() => saveData()} className="h-11 rounded-[2px] border border-brand px-5 text-[14px] font-medium text-brand transition-colors hover:bg-brand-soft">
                Simpan data pesanan
              </button>
              <p role="status" className="min-h-4 text-[13px] text-text-muted">
                {note}
              </p>
            </div>
          </section>

          <LotCustomsForm slug={o.slug} title={lot?.title ?? o.title} by="pabrik" readOnly />
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
          <section aria-label="Compliance Lock" className={`${panel} flex flex-col gap-3 p-[25px]`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Title icon={ShieldCheck}>Compliance Lock</Title>
              <StatusPill tone={LOCK_TONE[lock]}>{PENGELUARAN_LABEL[lock]}</StatusPill>
            </div>
            <LockTiles status={lock} />
            <p className="text-[13px] leading-5 text-text-muted">{LOCK_TEXT[lock]}</p>
            {o.catatanExim && (lock === "dokumen" || lock === "ditahan") && (
              <p className="rounded-[2px] bg-warn-soft px-3.5 py-3 text-[13px] leading-5">Catatan EXIM: {o.catatanExim}</p>
            )}
            <p className="text-[12px] leading-[15px] text-text-muted">Barang tidak dikeluarkan hanya karena UMKM sudah membayar.</p>
            {lock !== "draf" && (
              <Link href={`/pemeriksaan-exim/periksa?id=${encodeURIComponent(o.id)}`} className="w-fit text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
                Buka pemeriksaan EXIM
              </Link>
            )}
          </section>

          <section aria-label="Tindakan" className={`${panel} flex flex-col gap-3 p-[25px]`}>
            <Title icon={ListChecks}>Tindakan</Title>
            {batal && (
              <p className="text-[13px] leading-5 text-text-muted">
                Pesanan dibatalkan {o.cancelledBy === "pabrik" ? "olehmu" : o.cancelledBy === "otomatis" ? "otomatis karena batas bayar terlewat" : "oleh UMKM"}. Stok lot sudah kembali.
              </p>
            )}
            {o.status === 0 && !batal && (
              <>
                <p className="text-[13px] leading-5 text-text-muted">Menunggu pembayaran. Pesanan baru bisa disiapkan setelah pembayaran masuk.</p>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`Batalkan pesanan ${o.title}? UMKM diberi tahu dan stok dikembalikan.`)) return;
                    const r = await cancelLotOrder(o.id, "pabrik");
                    setCancelErr(r.ok ? "" : (r.error ?? "Gagal membatalkan."));
                  }}
                  className="h-11 rounded-[2px] border border-border-strong px-5 text-[14px] font-medium transition-colors hover:bg-card"
                >
                  Batalkan pesanan
                </button>
                {cancelErr && <p role="alert" className="text-[13px]">{cancelErr}</p>}
              </>
            )}
            {o.status === 1 && (
              <>
                <motion.button type="button" whileTap={{ scale: 0.98 }} disabled={whyNotPrepare.length > 0} onClick={prepare} className={btnPrimary}>
                  Tandai disiapkan
                </motion.button>
                {whyNotPrepare.length > 0 && <p className="text-[12px] leading-[15px] text-text-muted">Sebelum itu: {whyNotPrepare.join("; ")}.</p>}
              </>
            )}
            {o.status === 2 && (
              <>
                <motion.button type="button" whileTap={{ scale: 0.98 }} disabled={whyNotSend.length > 0} onClick={dispatch} className={btnPrimary}>
                  {kirim ? "Tandai dikirim" : "Tandai siap diambil"}
                </motion.button>
                {whyNotSend.length > 0 && <p className="text-[12px] leading-[15px] text-text-muted">Sebelum itu: {whyNotSend.join("; ")}.</p>}
              </>
            )}
            {o.status >= 3 && o.status !== 4 && <p className="text-[13px] leading-5 text-text-muted">{o.status === 5 ? "Transaksi selesai." : `Barang sudah ${kirim ? "dikirim" : "siap diambil"}. Pantau konfirmasi penerimaan di Pesanan masuk.`}</p>}
            {o.status === 4 && (
              <>
                <p className="text-[13px] leading-5 text-text-muted">
                  {komplainSampai > now
                    ? `UMKM sudah menerima barang. Masa komplain berakhir ${waktu(komplainSampai)}, setelah itu transaksi bisa diselesaikan.`
                    : "UMKM sudah menerima barang dan masa komplain sudah berakhir."}
                </p>
                <motion.button type="button" whileTap={{ scale: 0.98 }} disabled={komplainSampai > now} onClick={() => advanceOrder(o.id)} className={`${btnPrimary} disabled:opacity-50`}>
                  Selesaikan transaksi
                </motion.button>
              </>
            )}
          </section>

          <DokumenMenu order={o} role="pabrik" />
        </aside>
      </div>
    </PabrikPage>
  );
}

export default function PabrikPesananDetailView() {
  const id = useSearchParams().get("id");
  const o = useOrder(id);
  if (!o) {
    return (
      <PabrikPage label="Pesanan tidak ditemukan" title="Pesanan tidak ditemukan" desc="Nomor pesanan salah, atau pesanan ini bukan untuk akunmu." note="Demo.">
        <Link href="/pesanan-masuk" className="text-[14px] font-medium text-brand underline underline-offset-4">
          Kembali ke pesanan masuk
        </Link>
      </PabrikPage>
    );
  }
  return <Detail key={o.id} o={o} />;
}

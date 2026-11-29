"use client";

import { m as motion } from "motion/react";
import Link from "next/link";
import { useId, useState } from "react";
import { Icon } from "../../../../components/ui/icons";
import Counter from "../../../../components/ui/Counter";
import { inputBox, panel } from "../../../../components/ui/styles";
import { defaultQty, stepOf, unitPriceOf } from "../../../../lib/domain/pricing";
import { BUY_MODEL_LABEL, isMaterialConnect, type Lot } from "../../../../lib/domain/types";
import { num, rupiah } from "../../../../lib/format";
import { useAccount } from "../../../auth/session";
import { addConnectRequest, cancelConnectRequest, useConnectRequests } from "../../connect/requests";
import { useAvailable } from "../../pesanan/orders";
import { GradeNote, GradeTile } from "../LotCard";
import { rule } from "./shared";

/* ───────── Panel beli / ajukan Material Connect ───────── */
export default function BuyPanel({ lot }: { lot: Lot }) {
  const id = useId();
  const account = useAccount();
  const connect = isMaterialConnect(lot);
  const price = unitPriceOf(lot);

  const step = stepOf(lot);
  const stock = useAvailable(lot.slug, lot.stock);
  const min = Math.min(lot.moq, stock);
  const max = stock;
  const [qty, setQty] = useState(defaultQty(lot));
  const [text, setText] = useState(String(defaultQty(lot)));
  const [note, setNote] = useState("");
  const requests = useConnectRequests();
  const existingReq = connect ? requests.find((r) => r.slug === lot.slug) : undefined;

  const apply = (n: number) => {
    const v = Math.max(min, Math.min(max, Math.round(n)));
    setQty(v);
    setText(String(v));
  };
  const pct = Math.max(0, Math.min(100, (stock / lot.capacity) * 100));

  const submitConnect = () => {
    addConnectRequest({
      slug: lot.slug,
      code: lot.code,
      title: lot.title,
      qty,
      unit: lot.unit,
      origin: lot.origin,
      province: lot.province,
      note: note.trim() || undefined,
      requesterName: account?.name || "Sari Jahit",
      requesterBusiness: account?.business || "Sari Jahit Rumahan",
    });
    setNote("");
  };

  return (
    <aside
      aria-label={connect ? "Ajukan penerimaan Material Connect" : "Beli lot ini"}
      className={`${panel} p-6 sm:p-7 lg:sticky lg:top-[96px]`}
    >
      <p className="text-[12px] font-medium text-brand">
        {connect ? "Material Connect" : "Harga tetap regional"}, {lot.category}
      </p>
      <h1 className="font-display mt-2 text-[clamp(30px,3vw,38px)] leading-[1.1] tracking-[-0.02em]">
        {lot.title}
      </h1>
      <p className="mt-3 flex items-center gap-2 text-[14px] text-text-muted">
        <Icon name="map-pin" size={16} />
        Lot {lot.code}, Pabrik di {lot.origin}
      </p>
      <div className="mt-4 flex items-center gap-3">
        <GradeTile lot={lot} />
        <GradeNote lot={lot} className="text-[13px]" />
      </div>

      <div className={`${rule} my-5`} />

      {connect ? (
        <>
          <p className="flex items-baseline gap-2">
            <span className="font-display text-[clamp(32px,3vw,38px)] leading-none text-brand">Gratis</span>
            <span className="text-[15px] text-text-muted">Rp0 / {lot.unit}</span>
          </p>
          <p className="mt-2 text-[13px] leading-5 text-text-muted">
            Material Connect (Grade C, D, dan E). Tanpa checkout, tanpa komisi, dan ongkir ditanggung pabrik.
          </p>
        </>
      ) : (
        <>
          <p className="flex items-end gap-2">
            <span className="font-display text-[clamp(32px,3vw,38px)] leading-none tabular-nums text-brand">
              <Counter value={price} format={rupiah} />
            </span>
            <span className="pb-1 text-[15px] text-text-muted">/ {lot.unit}</span>
          </p>
          <p className="mt-2 text-[13px] text-text-muted">{BUY_MODEL_LABEL[lot.model]}</p>
        </>
      )}

      <div className="mt-5 flex items-baseline justify-between text-[14px] font-medium">
        <span>Stok tersedia</span>
        <span className="text-brand tabular-nums">
          {num(stock)} / {num(lot.capacity)} {lot.unit}
        </span>
      </div>
      <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-full bg-brand-soft">
        <span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
      </span>
      <p className="mt-3 text-[13px] text-text-muted">
        {connect ? `Min. ambil ${num(lot.moq)} ${lot.unit}, contoh demo` : `Min. ${num(lot.moq)} ${lot.unit}, contoh demo`}
      </p>

      <div className={`${rule} my-5`} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <label htmlFor={`${id}-qty`} className="text-[14px] font-medium">
            {connect ? "Jumlah yang ingin diterima" : "Jumlah pembelian"}
          </label>
          <div className="mt-2.5 flex h-11 w-[238px] max-w-full items-center rounded-[2px] border border-line bg-card">
            <button
              type="button"
              aria-label="Kurangi jumlah"
              disabled={qty <= min}
              onClick={() => apply(qty - step)}
              className="flex h-full w-11 items-center justify-center rounded-l-[2px] text-[18px] transition-colors hover:bg-brand-soft disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <Icon name="minus" size={16} />
            </button>
            <div className="flex flex-1 items-center justify-center gap-1.5">
              <input
                id={`${id}-qty`}
                inputMode="numeric"
                value={text}
                onChange={(e) => setText(e.target.value.replace(/\D/g, ""))}
                onBlur={() => apply(Number(text) || min)}
                onKeyDown={(e) => e.key === "Enter" && apply(Number(text) || min)}
                className="w-12 bg-transparent text-right text-[15px] font-medium tabular-nums outline-none"
              />
              <span className="text-[15px] font-medium">{lot.unit}</span>
            </div>
            <button
              type="button"
              aria-label="Tambah jumlah"
              disabled={qty >= max}
              onClick={() => apply(qty + step)}
              className="flex h-full w-11 items-center justify-center rounded-r-[2px] transition-colors hover:bg-brand-soft disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <Icon name="plus" size={16} />
            </button>
          </div>
        </div>
        <div className="flex shrink-0 items-baseline justify-between gap-4 sm:block sm:text-right">
          <p className="text-[12px] text-text-muted">{connect ? "Biaya bahan" : "Subtotal"}</p>
          <p className="text-[22px] font-semibold tabular-nums sm:mt-2.5 sm:leading-[44px]">
            {connect ? "Rp0" : <Counter value={qty * price} format={rupiah} />}
          </p>
        </div>
      </div>

      {connect ? (
        <>
          <dl className="mt-4 flex flex-col gap-1.5 rounded-[2px] border border-line bg-card/70 px-3.5 py-3 text-[13px]">
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Biaya material & komisi</dt>
              <dd className="font-medium text-brand">Rp0 (Gratis)</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Pengiriman (ongkir)</dt>
              <dd className="font-medium text-text">Ditanggung pabrik</dd>
            </div>
          </dl>

          {existingReq ? (
            <div role="status" className="mt-5 rounded-[2px] border border-brand/30 bg-brand-soft p-4">
              <p className="text-[14px] font-semibold text-brand">Permintaan Material Connect terkirim</p>
              <p className="mt-1 text-[13px] leading-5 text-text-soft">
                Kode <span className="font-medium text-text">{existingReq.id}</span> untuk{" "}
                <span className="font-medium tabular-nums text-text">
                  {num(existingReq.qty)} {existingReq.unit}
                </span>
                . Status: Menunggu konfirmasi jadwal kirim dari pabrik (Rp0, tanpa checkout).
              </p>
              <button
                type="button"
                onClick={() => cancelConnectRequest(existingReq.id)}
                className="mt-3 text-[12px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover"
              >
                Batalkan permintaan
              </button>
            </div>
          ) : (
            <>
              <div className="mt-4 flex flex-col gap-1.5">
                <label htmlFor={`${id}-note`} className="text-[13px] font-medium">
                  Catatan rencana pengolahan, opsional
                </label>
                <input
                  id={`${id}-note`}
                  className={inputBox}
                  placeholder="Contoh: untuk kelas patchwork atau produk kerajinan"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.99 }}
                onClick={submitConnect}
                className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[2px] bg-brand text-[15px] font-semibold text-on-dark transition-colors hover:bg-brand-hover"
              >
                Ajukan penerimaan gratis (Rp0)
                <Icon name="arrow-up-right" size={16} />
              </motion.button>
            </>
          )}

          <p className="mt-3.5 text-[12px] leading-[1.45] text-text-muted">
            Khusus UMKM terverifikasi. Penyaluran Material Connect tidak melewati checkout, tanpa komisi platform, dan
            tidak dicatat sebagai omzet pabrik.
          </p>
        </>
      ) : (
        <>
          <p className="mt-3 text-[13px] text-text-muted">Pengiriman atau pickup dipilih saat checkout.</p>

          <motion.div whileTap={{ scale: 0.99 }} className="mt-5">
            <Link
              href={`/checkout?lot=${lot.slug}&qty=${qty}`}
              className="flex h-12 items-center justify-center gap-2 rounded-[2px] bg-brand text-[15px] font-semibold text-on-dark transition-colors hover:bg-brand-hover"
            >
              Lanjut checkout
              <Icon name="arrow-up-right" size={16} />
            </Link>
          </motion.div>
          <p className="mt-3.5 text-[12px] leading-[1.45] text-text-muted">
            Khusus UMKM terverifikasi. Ongkir belum termasuk.
          </p>
        </>
      )}
    </aside>
  );
}

"use client";

import { Check } from "lucide-react";
import { isCourier, ORDER_TRACK, type ProductOrder, SHIPPING_LABEL } from "../../lib/domain/commerce";
import { fmtStamp } from "../workshop/ui";

const URUT = ["lunas", "dikemas", "dikirim", "diterima"] as const;

/**
 * Garis pelacakan pesanan produk untuk pembeli, sama gayanya dengan pelacakan pesanan lot: Dibayar, Dikemas,
 * Dikirim (kurir dan resi) atau Siap diambil, lalu Diterima. Tahap sekarang diberi keterangan di bawahnya.
 */
export default function ProductTrack({ o }: { o: ProductOrder }) {
  const steps = ORDER_TRACK(o.shipping);
  const at = URUT.indexOf(o.status as (typeof URUT)[number]);
  const now = steps[Math.max(0, at)]!;
  const stamp: Record<string, string | undefined> = { lunas: o.paidAt, dikemas: o.packedAt, dikirim: o.shippedAt, diterima: o.receivedAt };
  return (
    <div className="flex flex-col gap-3">
      <ol aria-label="Tahap pesanan" className="grid grid-cols-4 gap-2">
        {steps.map((st, i) => {
          const done = i < at || (i === at && o.status === "diterima");
          const current = i === at && !done;
          return (
            <li key={st.t} aria-current={current ? "step" : undefined} className="flex min-w-0 flex-col gap-2">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`grid size-6 shrink-0 place-items-center rounded-full border text-[11px] ${done ? "border-brand bg-brand text-on-dark" : current ? "border-brand bg-surface ring-2 ring-brand/25" : "border-border-strong bg-surface"}`}
                >
                  {done ? <Check className="size-3.5" strokeWidth={2.4} /> : null}
                </span>
                {i < steps.length - 1 && <span aria-hidden="true" className={`h-0.5 flex-1 rounded-full ${i < at ? "bg-brand" : "bg-border"}`} />}
              </div>
              <p className={`truncate text-[12px] leading-4 ${done || current ? "font-medium text-text" : "text-text-muted"}`}>
                {st.t}
                <span className="sr-only">{done ? ", selesai" : current ? ", tahap sekarang" : ", belum"}</span>
              </p>
              {stamp[st.s] && (done || current) && <p className="hidden truncate text-[11px] leading-4 text-text-muted sm:block">{fmtStamp(stamp[st.s]!)}</p>}
            </li>
          );
        })}
      </ol>
      <p className="text-[13px] leading-5 text-text-muted">
        {o.status === "diterima"
          ? "Pesanan sudah kamu terima. Terima kasih."
          : o.status === "dikirim" && isCourier(o.shipping)
            ? `Pesanan dalam perjalanan lewat ${SHIPPING_LABEL[o.shipping!]}${o.resi ? `, nomor resi ${o.resi}` : ""}.`
            : o.status === "dikirim" && o.pickup
              ? `${now.d} ${o.pickup}.`
              : now.d}
      </p>
    </div>
  );
}

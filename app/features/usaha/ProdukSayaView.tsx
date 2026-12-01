"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { panel } from "../../components/ui/styles";
import { MiniBar, Row, StatusPill, Table } from "../../components/ui/table";
import { isCourier, orderStatusLabel, SHIPPING_LABEL, stockLeft } from "../../lib/domain/commerce";
import { num, rupiah } from "../../lib/format";
import PabrikPage from "../pabrik/PabrikPage";
import { deleteProduct, packOrder, setProductStatus, shipOrder, useProductOrders, useProducts } from "../produk/store";
import PayCountdown from "../bayar/PayCountdown";
import { ReviewCard } from "../produk/ProdukUlasan";
import { useAllReplies, useAllReviews } from "../produk/reviews";
import { useSearchParams } from "next/navigation";
import { useHydrated } from "../workshop/store";
import { fmtStamp } from "../workshop/ui";
import { useOwnerId } from "./useUsaha";
import { TableSkeleton } from "../../components/ui/Skeleton";

const W = "minmax(0,1fr) 120px 170px 100px 100px 240px";
const HEAD = ["Produk", "Harga", "Stok", "Terjual", "Status", ""];
const OW = "130px minmax(0,1fr) minmax(0,1.1fr) 110px 150px 260px";
const OHEAD = ["Pesanan", "Produk", "Pembeli dan alamat", "Total", "Status", ""];
const btn = "rounded-[2px] px-3 py-2 text-[13px] font-medium transition-colors";

/** Produk milik UMKM dan pesanan masuk: tambah, ubah, aktif atau nonaktif, hapus, dan tandai dikirim. */
export default function ProdukSayaView() {
  const owner = useOwnerId();
  const hydrated = useHydrated();
  const orders = useProductOrders();
  const mine = useProducts().filter((p) => p.ownerId === owner);
  const incoming = orders.filter((o) => o.sellerId === owner && o.status !== "dibatalkan");
  const tabParam = useSearchParams().get("tab");
  const [tab, setTab] = useState<"produk" | "pesanan" | "ulasan">(tabParam === "ulasan" || tabParam === "pesanan" ? tabParam : "produk");
  const allReviews = useAllReviews();
  const allReplies = useAllReplies();
  const ulasan = allReviews.filter((r) => r.sellerId === owner).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const perluKirim = incoming.filter((o) => o.status === "lunas" || o.status === "dikemas").length;
  const [asking, setAsking] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [resi, setResi] = useState<Record<string, string>>({});
  const run = (r: { ok: boolean; error?: string }) => setErr(r.ok ? "" : (r.error ?? ""));

  return (
    <PabrikPage
      label="Produk"
      title="Produk"
      desc="Jual produk olahan sisa kain ke Pengguna Kainara. Pembeli membayar ke virtual account; invoice dan pendapatan tercatat otomatis."
      note="Produk dan pesanan tersimpan di browser ini (demo). Pembayaran adalah simulasi."
      action={
        <Link
          href="/produk-saya/form"
          className="self-start rounded-[2px] bg-brand px-[22px] py-[14px] text-[14px] font-medium leading-[17px] text-surface transition-colors hover:bg-brand-hover sm:self-auto"
        >
          + Tambah produk
        </Link>
      }
    >
      {!hydrated ? (
        <TableSkeleton label="Memuat produk" />
      ) : (
        <>
          <div role="tablist" aria-label="Produk dan pesanan" className="flex flex-wrap gap-2">
            {(
              [
                { k: "produk", t: "Produk dijual", n: mine.length },
                { k: "pesanan", t: "Pesanan masuk", n: incoming.length },
                { k: "ulasan", t: "Ulasan", n: ulasan.length },
              ] as const
            ).map((t) => (
              <button
                key={t.k}
                type="button"
                role="tab"
                aria-selected={tab === t.k}
                onClick={() => setTab(t.k)}
                className={`rounded-[2px] px-4 py-2.5 text-[14px] font-medium transition-colors ${tab === t.k ? "bg-brand text-on-dark" : "border border-border-strong hover:bg-brand-soft"}`}
              >
                {t.t} <span className="tabular-nums opacity-70">{t.n}</span>
                {t.k === "pesanan" && perluKirim > 0 && (
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${tab === t.k ? "bg-on-dark text-brand" : "bg-accent text-text"}`}>{perluKirim} perlu diproses</span>
                )}
              </button>
            ))}
          </div>

          {tab === "produk" && (mine.length === 0 ? (
            <div className={`${panel} flex flex-col items-start gap-3 p-7`}>
              <h2 className="font-display text-[26px] tracking-[-0.02em]">Belum ada produk.</h2>
              <p className="max-w-[460px] text-[15px] leading-6 text-text-muted">Tayangkan tas, pouch, atau kerajinan dari perca. Isi foto, harga, dan stok.</p>
              <Link href="/produk-saya/form" className="mt-2 rounded-[2px] bg-brand px-5 py-3 text-[14px] font-medium text-on-dark hover:bg-brand-hover">
                Tambah produk
              </Link>
            </div>
          ) : (
            <Table head={HEAD} widths={W} label="Daftar produk">
              {mine.map((p) => {
                const left = stockLeft(p, orders);
                const sold = orders.filter((o) => o.productId === p.id && (o.status !== "menunggu" && o.status !== "dibatalkan")).reduce((n, o) => n + o.qty, 0);
                return (
                  <Row key={p.id} widths={W}>
                    <span className="flex min-w-0 items-center gap-4">
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-[2px] bg-thumb-empty">
                        <Image src={p.image} alt="" fill sizes="44px" className="object-cover" />
                      </span>
                      <span className="truncate font-medium">{p.name}</span>
                    </span>
                    <span className="tabular-nums">{rupiah(p.price)}</span>
                    <span className="flex flex-col gap-[7px]">
                      <span className="text-[13px] leading-4 text-text-muted">
                        {num(left)} dari {num(p.stock)} {p.unit}
                      </span>
                      <MiniBar pct={p.stock ? Math.min(100, (left / p.stock) * 100) : 0} />
                    </span>
                    <span className="tabular-nums">
                      {num(sold)} {p.unit}
                    </span>
                    <span>
                      <StatusPill tone={p.status === "aktif" ? "ok" : "idle"}>{p.status === "aktif" ? "Dijual" : "Nonaktif"}</StatusPill>
                    </span>
                    <span className="flex flex-wrap justify-end gap-1.5">
                      {asking === p.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              run(deleteProduct(p.id));
                              setAsking(null);
                            }}
                            className={`${btn} bg-inverse text-on-dark`}
                          >
                            Ya, hapus
                          </button>
                          <button type="button" onClick={() => setAsking(null)} className={`${btn} text-text-muted hover:text-text`}>
                            Batal
                          </button>
                        </>
                      ) : (
                        <>
                          <Link href={`/produk-saya/form?id=${p.id}`} className={`${btn} bg-brand-soft text-brand hover:bg-[#cfe6e2]`}>
                            Ubah
                          </Link>
                          <button
                            type="button"
                            onClick={() => run(setProductStatus(p.id, p.status === "aktif" ? "nonaktif" : "aktif"))}
                            className={`${btn} border border-border-strong hover:bg-brand-soft`}
                          >
                            {p.status === "aktif" ? "Nonaktifkan" : "Jual lagi"}
                          </button>
                          <button type="button" onClick={() => setAsking(p.id)} aria-label={`Hapus ${p.name}`} className={`${btn} text-text-muted hover:text-text`}>
                            Hapus
                          </button>
                        </>
                      )}
                    </span>
                  </Row>
                );
              })}
            </Table>
          ))}

          {tab === "pesanan" && (
          <div className="flex flex-col gap-3">
            {incoming.length === 0 ? (
              <p className={`${panel} p-6 text-[15px] text-text-muted`}>Belum ada pesanan produk.</p>
            ) : (
              <Table head={OHEAD} widths={OW} label="Pesanan produk masuk">
                {incoming.map((o) => (
                  <Row key={o.id} widths={OW}>
                    <span className="flex flex-col">
                      <span className="font-medium tabular-nums">{o.id}</span>
                      <span className="text-[12px] text-text-muted">{fmtStamp(o.createdAt)}</span>
                    </span>
                    <span className="truncate">
                      {o.title}, {num(o.qty)} {o.unit}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{o.name}</span>
                      <span className="truncate text-[12px] text-text-muted" title={o.shipping === "ambil" ? "Ambil sendiri" : o.address}>
                        {o.shipping === "ambil" ? "Ambil sendiri di tempatmu" : `${o.shipping ? SHIPPING_LABEL[o.shipping] : "Kirim"}: ${o.address}`}
                      </span>
                    </span>
                    <span className="font-medium tabular-nums">{rupiah(o.amount)}</span>
                    <span>
                      <span className="flex flex-col gap-1.5">
                        <StatusPill tone={o.status === "menunggu" ? "wait" : "ok"}>{orderStatusLabel(o)}</StatusPill>
                        {o.status === "menunggu" && o.expiresMs && <PayCountdown expiresMs={o.expiresMs} kecil />}
                      </span>
                    </span>
                    <span className="flex flex-wrap justify-end gap-1.5">
                      {o.status === "lunas" && (
                        <button type="button" onClick={() => run(packOrder(o.id))} className={`${btn} bg-brand text-on-dark hover:bg-brand-hover`}>
                          Kemas pesanan
                        </button>
                      )}
                      {o.status === "dikemas" && isCourier(o.shipping) && (
                        <span className="flex items-center gap-1.5">
                          <input
                            aria-label={`Nomor resi ${o.id}`}
                            value={resi[o.id] ?? ""}
                            onChange={(e) => setResi((r) => ({ ...r, [o.id]: e.target.value }))}
                            placeholder="Nomor resi"
                            className="h-9 w-[120px] rounded-[2px] border border-border bg-card px-2.5 text-[13px] outline-none focus:border-brand"
                          />
                          <button type="button" onClick={() => run(shipOrder(o.id, resi[o.id] ?? ""))} className={`${btn} bg-brand text-on-dark hover:bg-brand-hover`}>
                            Kirim
                          </button>
                        </span>
                      )}
                      {o.status === "dikemas" && !isCourier(o.shipping) && (
                        <button type="button" onClick={() => run(shipOrder(o.id))} className={`${btn} bg-brand text-on-dark hover:bg-brand-hover`}>
                          Siap diambil
                        </button>
                      )}
                      {o.status !== "menunggu" && (
                        <Link href={`/pendapatan/detail?jenis=produk&id=${o.id}`} className={`${btn} bg-brand-soft text-brand hover:bg-[#cfe6e2]`}>
                          Invoice
                        </Link>
                      )}
                    </span>
                  </Row>
                ))}
              </Table>
            )}
          </div>
          )}
          {tab === "ulasan" && (
            <div className="flex flex-col">
              {ulasan.length === 0 ? (
                <p className={`${panel} p-6 text-[15px] text-text-muted`}>Belum ada ulasan. Pembeli bisa menulis ulasan setelah pesanannya dikirim.</p>
              ) : (
                <ul className={`${panel} px-6`}>
                  {ulasan.map((r) => (
                    <ReviewCard key={r.id} r={r} replies={allReplies.filter((x) => x.reviewId === r.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))} caption={mine.find((p) => p.id === r.productId)?.name ?? "Produk"} />
                  ))}
                </ul>
              )}
            </div>
          )}
          <p role="alert" className="min-h-4 text-[13px] text-text-soft">
            {err}
          </p>
        </>
      )}
    </PabrikPage>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { panel } from "../../components/ui/styles";
import { MiniBar, Row, StatusPill, Table } from "../../components/ui/table";
import { ORDER_STATUS_LABEL, stockLeft } from "../../lib/domain/commerce";
import { num, rupiah } from "../../lib/format";
import PabrikPage from "../pabrik/PabrikPage";
import { deleteProduct, setProductStatus, shipOrder, useProductOrders, useProducts } from "../produk/store";
import { useHydrated } from "../workshop/store";
import { fmtStamp } from "../workshop/ui";
import UsahaNav from "./UsahaNav";
import { useOwnerId } from "./useUsaha";
import { TableSkeleton } from "../../components/ui/Skeleton";

const W = "minmax(0,1fr) 120px 170px 100px 100px 240px";
const HEAD = ["Produk", "Harga", "Stok", "Terjual", "Status", ""];
const OW = "130px minmax(0,1fr) minmax(0,1fr) 120px 170px 120px";
const OHEAD = ["Pesanan", "Produk", "Pembeli dan alamat", "Total", "Status", ""];
const btn = "rounded-[2px] px-3 py-2 text-[13px] font-medium transition-colors";

/** Produk milik UMKM dan pesanan masuk: tambah, ubah, aktif atau nonaktif, hapus, dan tandai dikirim. */
export default function ProdukSayaView() {
  const owner = useOwnerId();
  const hydrated = useHydrated();
  const orders = useProductOrders();
  const mine = useProducts().filter((p) => p.ownerId === owner);
  const incoming = orders.filter((o) => o.sellerId === owner && o.status !== "dibatalkan");
  const [asking, setAsking] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const run = (r: { ok: boolean; error?: string }) => setErr(r.ok ? "" : (r.error ?? ""));

  return (
    <PabrikPage
      nav={<UsahaNav />}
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
          {mine.length === 0 ? (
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
                const sold = orders.filter((o) => o.productId === p.id && (o.status === "lunas" || o.status === "dikirim")).reduce((n, o) => n + o.qty, 0);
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
          )}

          <div className="flex flex-col gap-3">
            <h2 className="text-[18px] font-medium">Pesanan masuk</h2>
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
                      <span className="truncate text-[12px] text-text-muted" title={o.address}>
                        {o.address}
                      </span>
                    </span>
                    <span className="font-medium tabular-nums">{rupiah(o.amount)}</span>
                    <span>
                      <StatusPill tone={o.status === "menunggu" ? "wait" : "ok"}>{ORDER_STATUS_LABEL[o.status]}</StatusPill>
                    </span>
                    <span className="flex flex-wrap justify-end gap-1.5">
                      {o.status === "lunas" && (
                        <button type="button" onClick={() => run(shipOrder(o.id))} className={`${btn} bg-brand text-on-dark hover:bg-brand-hover`}>
                          Tandai dikirim
                        </button>
                      )}
                      {(o.status === "lunas" || o.status === "dikirim") && (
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
          <p role="alert" className="min-h-4 text-[13px] text-text-soft">
            {err}
          </p>
        </>
      )}
    </PabrikPage>
  );
}

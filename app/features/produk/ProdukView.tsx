"use client";

import { AnimatePresence, m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useDebounced } from "../../lib/useDebounced";
import MosaicCover from "../../components/mosaic/MosaicCover";
import { Icon } from "../../components/ui/icons";
import { LoadMore, Pager, ROWS, useGridColumns, usePaged } from "../../components/ui/paging";
import { cropStyle, type Product, type ProductOrder, stockLeft } from "../../lib/domain/commerce";
import { num, rupiah } from "../../lib/format";
import { isUnoptimizedImg, safeImg } from "../../lib/media";
import { usePengguna } from "../auth/pengguna";
import { EASE, VerifyBanner } from "../workshop/ui";
import { Star } from "lucide-react";
import { useRatingOf } from "./reviews";
import { NO_ORDERS, useProducts, useProductsMore, useProductsReady } from "./store";
import { TableSkeleton } from "../../components/ui/Skeleton";
import { PAY_NOTE } from "../../lib/pay-note";

/** Bar stok produk, sama seperti bar stok lot dan kursi workshop. */
export function ProductStock({ p, orders, className = "" }: { p: Product; orders: ProductOrder[]; className?: string }) {
  const left = stockLeft(p, orders);
  const pct = p.stock ? Math.min(100, (left / p.stock) * 100) : 0;
  return (
    <div className={className}>
      <p className="text-[12px] font-medium">{left > 0 ? `Stok ${num(left)} ${p.unit}` : "Stok habis"}</p>
      <span aria-hidden="true" className="mt-1.5 block h-[5px] overflow-hidden rounded-full bg-brand-soft">
        <span className={`block h-full rounded-full ${left > 0 ? "bg-brand" : "bg-accent"}`} style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

/** Kartu produk, sepola dengan kartu lot dan workshop. */
export function ProductCard({ p, orders, index = 0, aboveFold = false }: { p: Product; orders: ProductOrder[]; index?: number; aboveFold?: boolean }) {
  const rating = useRatingOf(p.id);
  const src = safeImg(p.image);
  return (
    <Link href={`/produk/detail?id=${p.id}`} className="group relative flex h-full flex-col overflow-hidden rounded-[2px] border border-border bg-panel">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-[2px] border-2 border-transparent transition-colors duration-300 group-hover:border-brand group-focus-visible:border-brand"
      />
      <div className="relative h-[200px] overflow-hidden rounded-[2px] bg-inverse">
        <div className="absolute inset-0" style={cropStyle(p.crop)}>
          <Image
            src={src}
            alt={p.name}
            fill
            loading={aboveFold ? "eager" : "lazy"}
            fetchPriority={aboveFold && index === 0 ? "high" : "auto"}
            sizes="(min-width: 1280px) 22vw, (min-width: 1024px) 30vw, (min-width: 640px) 46vw, 92vw"
            unoptimized={isUnoptimizedImg(src)}
            className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
            style={{ objectPosition: `${p.crop?.x ?? 50}% ${p.crop?.y ?? 50}%` }}
          />
        </div>
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 ring-1 ring-inset ring-black/10" />
        <MosaicCover cols={4} rows={3} hidden seed={index + 21} trigger="inView" startDelay={0.05 + (index % 4) * 0.08} origin={{ x: 0.5, y: 0.5 }} className="absolute inset-0" />
        {p.video && (
          <span className="absolute bottom-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-[2px] bg-inverse/85 px-2 py-1 text-[11px] font-medium text-on-dark">
            <Icon name="play-circle" size={13} />
            Video
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute right-0 top-0 z-10 flex size-14 items-center justify-center bg-surface text-brand transition-colors duration-300 group-hover:bg-brand group-hover:text-surface group-focus-visible:bg-brand group-focus-visible:text-surface"
        >
          <Icon name="plus" size={20} />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-4 pb-[18px] pt-3.5">
        <p className="flex items-end gap-1 whitespace-nowrap">
          <span className="font-display text-[18px] tracking-[-0.01em] tabular-nums text-brand">{rupiah(p.price)}</span>
          <span className="text-[12px] text-text-muted">/ {p.unit}</span>
        </p>
        <h2 className="text-[15px] font-semibold leading-snug">{p.name}</h2>
        <p className="flex items-center gap-2 text-[12px] text-text-muted">
          <span>Oleh {p.seller}</span>
          {rating.total > 0 && (
            <span className="flex items-center gap-1 font-medium text-text">
              <Star aria-hidden="true" width={12} height={12} strokeWidth={1.6} className="fill-current text-brand" />
              {rating.average.toFixed(1).replace(".", ",")}
              <span className="font-normal text-text-muted">({rating.total})</span>
            </span>
          )}
        </p>
        <ProductStock p={p} orders={orders} className="mt-auto pt-1" />
      </div>
    </Link>
  );
}

const box = "border border-border bg-card/60";

/** Katalog produk olahan UMKM untuk Pengguna dan tamu. */
export default function ProdukView() {
  const products = useProducts();
  const ready = useProductsReady();
  const { more, hasMore } = useProductsMore();
  const orders = NO_ORDERS; // stok sudah ada di produk.held, jadi riwayat pesanan tidak perlu dibaca
  const me = usePengguna();
  const [q, setQ] = useState("");
  const dq = useDebounced(q);

  const list = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return products.filter((p) => p.status === "aktif").filter((p) => !s || `${p.name} ${p.seller} ${p.description}`.toLowerCase().includes(s));
  }, [products, dq]);

  const cols = useGridColumns({ sm: 2, lg: 3, xl: 4 });
  const [anchor, paged] = usePaged(list, cols * ROWS, dq);

  return (
    <section aria-label="Produk" className="pt-[72px]">
      <div className="mx-auto max-w-page px-5 pb-16 sm:px-10 lg:px-16">
        <div className="flex flex-col gap-8 pb-2 pt-8 lg:flex-row lg:items-end lg:justify-between lg:pt-11">
          <div className="flex flex-col gap-3.5">
            <h1 className="font-display text-[clamp(36px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Produk</h1>
            <p className="max-w-[620px] text-[16px] leading-6 text-text-muted">
              Tas, pouch, dan kerajinan dari sisa kain, dibuat UMKM penjahit di Kainara. Bayar lewat Midtrans, nota terbit begitu pembayaran diterima.
            </p>
          </div>
          <label className={`${box} flex h-11 min-w-0 items-center gap-2.5 rounded-[2px] px-4 focus-within:border-brand lg:min-w-[420px]`}>
            <Icon name="search" size={14} className="shrink-0 text-text-muted" />
            <span className="sr-only">Cari produk</span>
            <input
              type="search"
              autoComplete="off"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari produk atau UMKM"
              className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-text-placeholder"
            />
          </label>
        </div>

        {me && !me.verifiedAt && <VerifyBanner className="mt-6" />}

        <p role="status" className="pt-6 text-[12px] tabular-nums text-text-muted">
          {list.length} produk
        </p>
        <div ref={anchor} className="scroll-mt-24 pt-4">
          {!ready && !list.length ? (
            // setinggi layar selama memuat: tanpa ini pesan "belum ada" muncul sesaat dan footer naik lalu terdorong (CLS)
            <div className="min-h-[70svh]"><TableSkeleton rows={6} label="Memuat produk" /></div>
          ) : list.length > 0 ? (
            <motion.ul layout className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              <AnimatePresence mode="popLayout" initial={false}>
                {paged.slice.map((p, i) => (
                  <motion.li key={p.id} layout="position" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                    <ProductCard p={p} orders={orders} index={i} aboveFold={i < 4} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          ) : (
            <div className="max-w-[460px] py-10">
              <h2 className="font-display text-[28px] tracking-[-0.02em]">Belum ada produk yang cocok.</h2>
              <p className="mt-3 text-[16px] leading-6 text-text-muted">Hapus kata pencarianmu atau lihat workshop dari UMKM yang sama.</p>
              <Link href="/workshop" className="mt-6 inline-block rounded-[2px] bg-brand px-5 py-3 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover">
                Lihat workshop
              </Link>
            </div>
          )}
          <Pager {...paged} noun="produk" />
          <LoadMore hasMore={hasMore} onMore={more} noun="produk" />
        </div>
        <p className="pt-12 text-[12px] text-text-muted">{PAY_NOTE}</p>
      </div>
    </section>
  );
}

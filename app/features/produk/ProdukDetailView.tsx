"use client";

import { m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import MosaicCover from "../../components/mosaic/MosaicCover";
import { Icon } from "../../components/ui/icons";
import { inputBox, panel } from "../../components/ui/styles";
import { PRODUCT_BLOCK_LABEL, productBlock, stockLeft } from "../../lib/domain/commerce";
import { rupiah } from "../../lib/format";
import { usePengguna } from "../auth/pengguna";
import { useSession } from "../auth/session";
import { useHydrated } from "../workshop/store";
import { Missing, VerifyBanner } from "../workshop/ui";
import { ProductStock } from "./ProdukView";
import { createOrder, useProductOrders, useProducts } from "./store";
import { PageSkeleton } from "../../components/ui/Skeleton";

const step = "grid size-11 place-items-center rounded-[2px] border border-border-strong transition-colors hover:bg-brand-soft disabled:opacity-40";

/** Detail produk dan panel beli. Alur sama dengan tiket: pesan, bayar ke virtual account, nota terbit. */
export default function ProdukDetailView() {
  const id = useSearchParams().get("id");
  const fid = useId();
  const router = useRouter();
  const session = useSession();
  const me = usePengguna();
  const hydrated = useHydrated();
  const orders = useProductOrders();
  const p = useProducts().find((x) => x.id === id);
  const [qty, setQty] = useState(1);
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [err, setErr] = useState("");

  if (!hydrated) return <PageSkeleton />;
  if (!p || p.status !== "aktif") return <Missing title="Produk tidak ditemukan" text="Produk ini sudah tidak dijual." href="/produk" cta="Lihat produk lain" />;

  const left = stockLeft(p, orders);
  const user = session ? { role: session.role, verified: !!me?.verifiedAt } : null;
  const block = productBlock(p, orders, user, qty, address);
  // kesalahan isian (alamat, jumlah) baru ditampilkan setelah mencoba; tombol tetap bisa ditekan
  const fieldBlock = block === "alamat" || block === "jumlah";

  const buy = () => {
    setTried(true);
    if (block) return;
    const r = createOrder(p.id, qty, address, note);
    if (!r.ok) return setErr(r.error);
    router.push(`/pembayaran?jenis=produk&id=${r.value.id}`);
  };

  return (
    <div className="pt-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-6 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between gap-4 text-[13px]">
          <nav aria-label="Jalur halaman" className="min-w-0 truncate text-text-muted">
            <Link href="/produk" className="hover:text-text">
              Produk
            </Link>
            {"  /  "}
            <span aria-current="page">{p.name}</span>
          </nav>
          <Link href="/produk" className="flex shrink-0 items-center gap-1.5 font-medium text-brand hover:text-brand-hover">
            <Icon name="arrow-left" size={14} />
            Kembali ke produk
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-x-[60px] gap-y-10 lg:grid-cols-[minmax(0,1fr)_480px]">
          <div className="flex min-w-0 flex-col gap-10">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2px] bg-inverse">
              <Image src={p.image} alt={`Foto produk ${p.name}`} fill loading="eager" sizes="(min-width: 1024px) 60vw, 100vw" unoptimized={p.image.startsWith("data:")} className="object-cover" />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 ring-1 ring-inset ring-black/10" />
              <MosaicCover cols={8} rows={6} hidden seed={23} trigger="mount" startDelay={0.1} origin={{ x: 0.3, y: 0.3 }} className="absolute inset-0" />
            </div>
            <div>
              <h2 className="font-display text-[clamp(24px,2.4vw,30px)] tracking-[-0.02em]">Tentang produk</h2>
              <p className="mt-4 max-w-[680px] whitespace-pre-line text-[16px] leading-7 text-text-soft">{p.description}</p>
            </div>
          </div>

          <aside aria-label="Beli produk" className={`${panel} p-6 sm:p-7 lg:sticky lg:top-[96px]`}>
            <p className="text-[12px] font-medium text-brand">Produk UMKM, oleh {p.seller}</p>
            <h1 className="font-display mt-2 text-[clamp(28px,2.8vw,36px)] leading-[1.1] tracking-[-0.02em]">{p.name}</h1>
            <div className="my-5 h-px bg-line" />
            <p className="flex items-end gap-2">
              <span className="font-display text-[40px] leading-none tracking-[-0.02em] tabular-nums text-brand">{rupiah(p.price)}</span>
              <span className="pb-1 text-[14px] text-text-muted">/ {p.unit}</span>
            </p>
            <ProductStock p={p} orders={orders} className="mt-5" />

            {block === "verifikasi" && <VerifyBanner className="mt-5" />}

            {block === "masuk" || block === "verifikasi" || block === "peran" ? (
              <div className="mt-6 flex flex-col gap-3">
                <Link
                  href={block === "masuk" ? "/masuk" : block === "verifikasi" ? "/verifikasi" : "/profil"}
                  className="flex h-12 items-center justify-center rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
                >
                  {block === "masuk" ? "Masuk untuk membeli" : block === "verifikasi" ? "Verifikasi akun untuk membeli" : PRODUCT_BLOCK_LABEL.peran}
                </Link>
                {block === "peran" && <p className="text-[13px] leading-5 text-text-muted">Produk dibeli dengan akun Pengguna. Keluar lalu masuk sebagai Pengguna.</p>}
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-4">
                <div className="flex items-end justify-between gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={`${fid}-qty`} className="text-[14px] font-medium">
                      Jumlah
                    </label>
                    <div className="flex items-center gap-2">
                      <button type="button" aria-label="Kurangi" className={step} disabled={qty <= 1} onClick={() => setQty((v) => Math.max(1, v - 1))}>
                        <Icon name="minus" size={16} />
                      </button>
                      <input
                        id={`${fid}-qty`}
                        inputMode="numeric"
                        className={`${inputBox} w-16 text-center tabular-nums`}
                        value={String(qty)}
                        onChange={(e) => setQty(Number(e.target.value.replace(/\D/g, "")) || 0)}
                        aria-invalid={tried && block === "jumlah"}
                      />
                      <button type="button" aria-label="Tambah" className={step} disabled={qty >= left} onClick={() => setQty((v) => Math.min(left, v + 1))}>
                        <Icon name="plus" size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] text-text-muted">Subtotal</p>
                    <p className="font-display text-[26px] tabular-nums tracking-[-0.02em]">{rupiah(qty * p.price)}</p>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={`${fid}-addr`} className="text-[14px] font-medium">
                    Alamat pengiriman
                  </label>
                  <textarea
                    id={`${fid}-addr`}
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Jalan, nomor, kota"
                    aria-invalid={tried && block === "alamat"}
                    className={`${inputBox} h-auto resize-y py-3 leading-6`}
                  />
                  <p className="text-[12px] text-text-muted">Ongkir dihitung penjual setelah pembayaran dan dibayar terpisah ke kurir.</p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={`${fid}-note`} className="text-[14px] font-medium">
                    Catatan untuk penjual, opsional
                  </label>
                  <input id={`${fid}-note`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={inputBox} placeholder="Contoh: warna dominan biru" />
                </div>
                <motion.button
                  type="button"
                  whileTap={block && !fieldBlock ? undefined : { scale: 0.98 }}
                  disabled={!!block && !fieldBlock}
                  onClick={buy}
                  className="h-12 rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-thumb-empty disabled:text-text-soft"
                >
                  {block && !fieldBlock ? PRODUCT_BLOCK_LABEL[block] : "Beli, lanjut bayar"}
                </motion.button>
                <p role="alert" className="min-h-4 text-[13px] leading-4 text-text-soft">
                  {(tried && fieldBlock ? PRODUCT_BLOCK_LABEL[block!] + "." : "") || err}
                </p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

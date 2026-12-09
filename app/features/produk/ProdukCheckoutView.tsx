"use client";

import { m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "../../components/ui/icons";
import { PageSkeleton } from "../../components/ui/Skeleton";
import { inputBox, panel } from "../../components/ui/styles";
import { isCourier, PRODUCT_BLOCK_LABEL, productBlock, SHIPPING_FEE, SHIPPING_LABEL, type ShippingKind } from "../../lib/domain/commerce";
import { rupiah } from "../../lib/format";
import { isUnoptimizedImg, safeImg } from "../../lib/media";
import { useProfil } from "../akun/profil";
import { usePengguna } from "../auth/pengguna";
import { useSession } from "../auth/session";
import { useHydrated } from "../workshop/store";
import { Missing, VerifyBanner } from "../workshop/ui";
import { createOrder, NO_ORDERS, useProductById } from "./store";

const card = `${panel} p-6 sm:p-7`;
const h2 = "font-display text-[22px] leading-tight tracking-[-0.02em]";

/** Checkout produk: terpisah dari halaman detail, sama seperti checkout lot UMKM ke pabrik. */
export default function ProdukCheckoutView() {
  const params = useSearchParams();
  const id = params.get("id");
  const qty = Number(params.get("qty")) || 1;
  const fid = useId();
  const router = useRouter();
  const session = useSession();
  const me = usePengguna();
  const hydrated = useHydrated();
  const orders = NO_ORDERS; // stok sudah ada di produk.held
  const { product: p, pending } = useProductById(id);
  const profil = useProfil();
  const [shipping, setShipping] = useState<ShippingKind>("jne");
  const alamatProfil = profil ? [profil.address, profil.kota, profil.provinsi, profil.kodePos].map((x) => (x ?? "").trim()).filter(Boolean).join(", ") : "";
  const [alamatUbah, setAlamatUbah] = useState<string | null>(null);
  const address = alamatUbah ?? alamatProfil;
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);

  if (!hydrated || pending) return <PageSkeleton />;
  if (!p || p.status !== "aktif") return <Missing title="Produk tidak ditemukan" text="Pilih produk dulu, lalu lanjut ke checkout dari halaman detail." href="/produk" cta="Lihat produk" />;

  const user = session ? { role: session.role, verified: !!me?.verifiedAt } : null;
  const block = productBlock(p, orders, user, qty, address, shipping);
  const fieldBlock = block === "alamat";
  const total = qty * p.price + SHIPPING_FEE[shipping];
  const back = `/produk/detail?id=${encodeURIComponent(p.id)}`;

  const buy = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (sending) return;
    if (block) {
      if (fieldBlock) document.getElementById(`${fid}-addr`)?.focus();
      return;
    }
    setSending(true);
    const r = await createOrder(p.id, qty, address, note, shipping, p);
    if (!r.ok) {
      setSending(false);
      return setErr(r.error);
    }
    router.push(`/pembayaran?jenis=produk&id=${r.value.id}`);
  };

  return (
    <section aria-label="Checkout produk" className="pt-[72px]">
      <div className="mx-auto max-w-page px-5 pb-16 pt-6 sm:px-10 lg:px-16">
        <Link href={back} className="inline-flex items-center gap-1.5 py-2 text-[13px] font-medium text-brand hover:text-brand-hover">
          <Icon name="arrow-left" size={14} />
          Kembali ke produk
        </Link>
        <h1 className="font-display mt-3 text-[clamp(32px,3.6vw,44px)] leading-[1.1] tracking-[-0.03em]">Checkout</h1>

        <form onSubmit={buy} noValidate className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-x-[60px] gap-y-8 lg:grid-cols-[minmax(0,1fr)_460px]">
          <div className="flex flex-col gap-6">
            <section aria-label="Produk yang dibeli" className={card}>
              <h2 className={h2}>Produk yang dibeli</h2>
              <div className="mt-5 flex gap-4">
                <div className="relative h-[84px] w-[112px] shrink-0 overflow-hidden rounded-[2px] bg-inverse">
                  <Image src={safeImg(p.image)} alt={`Foto produk ${p.name}`} fill sizes="112px" unoptimized={isUnoptimizedImg(safeImg(p.image))} className="object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] text-text-muted">Oleh {p.seller}</p>
                  <p className="text-[16px] font-semibold leading-snug">{p.name}</p>
                  <p className="mt-2 text-[14px] tabular-nums">
                    {qty} {p.unit} × {rupiah(p.price)}
                  </p>
                </div>
              </div>
              <Link href={back} className="mt-4 inline-block text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
                Ubah jumlah di halaman produk
              </Link>
            </section>

            <fieldset className={card}>
              <legend className="sr-only">Cara terima</legend>
              <h2 className={h2} aria-hidden="true">
                Cara terima
              </h2>
              <div className="mt-5 grid gap-2.5">
                {(["ambil", "jne", "jnt"] as const).map((k) => (
                  <label
                    key={k}
                    className={`flex cursor-pointer items-start gap-3 rounded-[2px] border px-4 py-3.5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${shipping === k ? "border-brand bg-brand-soft/60" : "border-line bg-card hover:bg-brand-soft/30"}`}
                  >
                    <input type="radio" name={`${fid}-ship`} value={k} checked={shipping === k} onChange={() => setShipping(k)} className="mt-1 size-4 accent-[var(--color-brand)]" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-baseline justify-between gap-3 text-[15px] font-medium">
                        {SHIPPING_LABEL[k]}
                        <span className="text-[14px] tabular-nums">{SHIPPING_FEE[k] === 0 ? "Gratis ongkir" : rupiah(SHIPPING_FEE[k])}</span>
                      </span>
                      <span className="text-[13px] leading-5 text-text-muted">
                        {k === "ambil" ? (p.pickup ? `Ambil di ${p.pickup}` : "Ambil di tempat penjual, alamat diberi tahu setelah dibayar") : `Dikirim penjual lewat ${SHIPPING_LABEL[k]}, nomor resi muncul di Pembelian saya`}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {isCourier(shipping) && (
                <div className="mt-5 flex flex-col gap-1.5">
                  <label htmlFor={`${fid}-addr`} className="text-[14px] font-medium">
                    Alamat pengiriman
                  </label>
                  <textarea
                    id={`${fid}-addr`}
                    rows={3}
                    value={address}
                    onChange={(e) => setAlamatUbah(e.target.value)}
                    placeholder="Jalan, nomor, kota"
                    aria-invalid={tried && fieldBlock}
                    className={`${inputBox} h-auto resize-y py-3 leading-6`}
                  />
                  <p className="text-[12px] text-text-muted">Terisi dari alamat di profilmu. Bisa diubah untuk pesanan ini.</p>
                </div>
              )}
            </fieldset>

            <section aria-label="Catatan" className={card}>
              <h2 className={h2}>Catatan untuk penjual</h2>
              <label htmlFor={`${fid}-note`} className="mt-4 block text-[14px] font-medium">
                Opsional
              </label>
              <input id={`${fid}-note`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputBox} mt-1.5`} placeholder="Contoh: warna dominan biru" />
            </section>
          </div>

          <aside aria-label="Rincian pembayaran" className={`${card} lg:sticky lg:top-[96px]`}>
            <h2 className={h2}>Rincian pembayaran</h2>
            <dl className="mt-5 border-y border-line [&>div]:flex [&>div]:items-baseline [&>div]:justify-between [&>div]:gap-4 [&>div]:py-3 [&>div+div]:border-t [&>div+div]:border-line">
              <div>
                <dt className="text-[14px] text-text-muted">
                  {qty} {p.unit} × {rupiah(p.price)}
                </dt>
                <dd className="text-[15px] tabular-nums">{rupiah(qty * p.price)}</dd>
              </div>
              <div>
                <dt className="text-[14px] text-text-muted">{SHIPPING_LABEL[shipping]}</dt>
                <dd className="text-[15px] tabular-nums">{SHIPPING_FEE[shipping] === 0 ? "Gratis" : rupiah(SHIPPING_FEE[shipping])}</dd>
              </div>
              <div>
                <dt className="text-[14px] font-medium">Total</dt>
                <dd className="font-display text-[26px] tabular-nums tracking-[-0.02em] text-brand">{rupiah(total)}</dd>
              </div>
            </dl>

            {block === "verifikasi" && <VerifyBanner className="mt-5" />}
            {block && !fieldBlock ? (
              <Link
                href={block === "masuk" ? "/masuk" : block === "verifikasi" ? "/verifikasi" : block === "peran" ? "/profil" : back}
                className="mt-6 flex h-12 items-center justify-center rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
              >
                {block === "masuk" ? "Masuk untuk membeli" : block === "verifikasi" ? "Verifikasi akun untuk membeli" : PRODUCT_BLOCK_LABEL[block]}
              </Link>
            ) : (
              <motion.button type="submit" disabled={sending} aria-busy={sending} whileTap={{ scale: 0.99 }} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-[2px] bg-brand text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-60">
                {sending ? "Membuat pesanan..." : "Buat pesanan, lanjut bayar"}
              </motion.button>
            )}
            <p role="alert" className="mt-3 min-h-4 text-[13px] leading-4 text-text-soft">
              {(tried && fieldBlock ? PRODUCT_BLOCK_LABEL.alamat + "." : "") || err}
            </p>
            <p className="mt-3 text-[13px] leading-[1.45] text-text-soft">Kamu membayar lewat Midtrans di langkah berikutnya (virtual account, QRIS, atau e-wallet). Batas bayar 15 menit sejak pesanan dibuat.</p>
          </aside>
        </form>
      </div>
    </section>
  );
}

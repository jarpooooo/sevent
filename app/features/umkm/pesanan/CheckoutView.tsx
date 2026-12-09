"use client";

import { AnimatePresence, m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "../../../components/ui/icons";
import { inputBox, panel } from "../../../components/ui/styles";
import Counter from "../../../components/ui/Counter";
import { quote, unitPriceOf } from "../../../lib/domain/pricing";
import { isMaterialConnect, type Lot } from "../../../lib/domain/types";
import { num, rupiah } from "../../../lib/format";
import { isUnoptimizedImg, safeImg } from "../../../lib/media";
import { useProfil, phoneValid, type Profil } from "../../akun/profil";
import { useAccount } from "../../auth/session";
import { etaOf } from "./eta";
import { lotHref, useLotBySlug, useLotsReady } from "../katalog/lots-cloud";
import { addOrder, type Pickup, useAvailable } from "./orders";
import { useAkses } from "../../auth/akses";
import { AksesBanner } from "../../workshop/ui";
import { PAY_NOTE } from "../../../lib/pay-note";

const EASE = [0.16, 1, 0.3, 1] as const;
const card = `${panel} p-6 sm:p-7`;
const h2 = "font-display text-[22px] leading-tight tracking-[-0.02em]";

function Checkout({ lot, initialQty, saved }: { lot: Lot; initialQty: number; saved: Profil | null }) {
  const id = useId();
  const router = useRouter();
  const account = useAccount();
  const gratis = isMaterialConnect(lot);
  const price = unitPriceOf(lot);

  const stock = useAvailable(lot);
  const min = Math.min(lot.moq, stock);
  const qty = Math.max(min, Math.min(stock, initialQty));
  const [pickup, setPickup] = useState<Pickup>("ambil");
  // Data penerima terisi dari profil (tanpa NIB). Boleh diubah di sini; perubahan hanya berlaku untuk pesanan ini.
  const [person, setPerson] = useState(saved?.person || account?.name || "");
  const [business, setBusiness] = useState(saved?.business || account?.business || "");
  const [phone, setPhone] = useState(saved?.phone || account?.whatsapp || "");
  const [address, setAddress] = useState(saved?.alamatKirim || saved?.address || account?.address || "");
  const [tried, setTried] = useState(false);
  const [blocked, setBlocked] = useState("");

  const subtotal = qty * price;
  const needAddress = pickup === "kirim" && address.trim().length < 10;
  const needPerson = !person.trim();
  const needBusiness = !business.trim();
  const needPhone = !phoneValid(phone);
  const eta = etaOf(new Date(), pickup);

  const akses = useAkses();
  const belumVerifikasi = akses.ok === false;
  const [sending, setSending] = useState(false);
  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (belumVerifikasi) return setBlocked(akses.tahan === "admin" ? "Profil usahamu belum disetujui admin, jadi pesanan lot belum bisa dibuat." : "Verifikasi email dulu sebelum membuat pesanan lot.");
    setTried(true);
    // Isian yang salah: fokus ke yang pertama supaya kelihatan, lalu tampilkan ringkasan di dekat tombol.
    const bad = [
      needPerson && `${id}-person`,
      needBusiness && `${id}-biz`,
      needPhone && `${id}-phone`,
      needAddress && `${id}-alamat`,
    ].filter(Boolean) as string[];
    if (bad.length) {
      const el = document.getElementById(bad[0]);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
      return;
    }
    // jumlah dari URL bisa apa saja: periksa terhadap stok tersedia sebelum pesanan dibuat
    const q = quote({ ...lot, stock }, qty);
    if (!q.ok) return setBlocked(q.errors.join(" "));
    setBlocked("");
    setSending(true);
    const r = await addOrder({
      slug: lot.slug,
      code: lot.code,
      title: lot.title,
      unit: lot.unit,
      qty,
      price,
      pickup,
      address: pickup === "kirim" ? address.trim() : undefined,
      sellerId: lot.ownerId ?? "pabrik",
      // NIB tidak tampil di checkout; ikut tersimpan hanya agar invoice bisa mencetaknya bila ada
      buyer: {
        person: person.trim(),
        business: business.trim(),
        phone: phone.trim(),
        email: saved?.email || account?.email || undefined,
        npwp: saved?.npwp || undefined,
        nib: saved?.nib || account?.nib || undefined,
        alamatUsaha:
          [saved?.address || account?.address, saved?.kota, saved?.provinsi].filter(Boolean).join(", ") || undefined,
      },
      model: lot.model,
      category: lot.category,
      grade: lot.grade,
      origin: lot.origin,
      province: lot.province,
      photo: lot.photo,
      focus: lot.focus,
      alt: lot.alt,
    });
    if (!r.ok) {
      setSending(false);
      return setBlocked(r.error);
    }
    // lot gratis (Grade C sampai E) sudah dikonfirmasi tanpa pembayaran, jadi langsung ke halaman berhasil
    router.push(`/pesanan-saya/${gratis ? "berhasil" : "bayar"}?id=${encodeURIComponent(r.order.id)}`);
  };

  return (
    <form onSubmit={pay} className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-[60px] gap-y-8 lg:grid-cols-[minmax(0,1fr)_460px]" noValidate>
      {belumVerifikasi && <AksesBanner tahan={akses.tahan} className="lg:col-span-2" />}
      <div className="flex flex-col gap-6">
        {/* Lot */}
        <section aria-label="Lot yang dibeli" className={card}>
          <h2 className={h2}>Lot yang dibeli</h2>
          <div className="mt-5 flex gap-4">
            <div className="relative h-[84px] w-[112px] shrink-0 overflow-hidden rounded-[2px] bg-inverse">
              <Image
                src={safeImg(lot.photo)}
                alt={lot.alt}
                fill
                sizes="112px"
                unoptimized={isUnoptimizedImg(safeImg(lot.photo))}
                className="object-cover"
                style={{ objectPosition: lot.focus }}
              />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] text-text-muted">Lot {lot.code}</p>
              <p className="text-[16px] font-semibold leading-snug">{lot.title}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] text-text-muted">
                <Icon name="map-pin" size={13} />
                Pabrik di {lot.origin}
              </p>
              <p className="mt-2 text-[14px] tabular-nums">
                {num(qty)} {lot.unit} × {rupiah(price)}
              </p>
            </div>
          </div>
          <Link
            href={lotHref(lot.slug)}
            className="mt-4 inline-block text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover"
          >
            Ubah jumlah di halaman lot
          </Link>
        </section>

        {/* Data penerima, dari profil */}
        <section aria-label="Data penerima" className={card}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className={h2}>Data penerima</h2>
            <Link href="/profil" className="text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
              Atur di profil
            </Link>
          </div>
          <p className="mt-2 text-[13px] text-text-muted">Terisi dari profilmu. Ubah di sini bila perlu; hanya berlaku untuk pesanan ini.</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-person`} className="text-[14px] font-medium">Nama lengkap</label>
              <input id={`${id}-person`} className={inputBox} autoComplete="name" value={person} onChange={(e) => setPerson(e.target.value)} aria-invalid={tried && needPerson} />
              <p role="alert" className="min-h-4 text-[13px] text-text-soft">{tried && needPerson ? "Isi nama lengkap." : ""}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-biz`} className="text-[14px] font-medium">Nama usaha</label>
              <input id={`${id}-biz`} className={inputBox} autoComplete="organization" value={business} onChange={(e) => setBusiness(e.target.value)} aria-invalid={tried && needBusiness} />
              <p role="alert" className="min-h-4 text-[13px] text-text-soft">{tried && needBusiness ? "Isi nama usaha." : ""}</p>
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2 sm:max-w-[320px]">
              <label htmlFor={`${id}-phone`} className="text-[14px] font-medium">Nomor telepon</label>
              <input id={`${id}-phone`} className={inputBox} type="tel" inputMode="tel" autoComplete="tel" placeholder="0812 3456 7890" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={tried && needPhone} />
              <p role="alert" className="min-h-4 text-[13px] text-text-soft">{tried && needPhone ? "Nomor tidak valid. Contoh: 0812 3456 7890." : ""}</p>
            </div>
          </div>
        </section>

        {/* Cara terima */}
        <fieldset className={card}>
          <legend className="sr-only">Cara terima</legend>
          <h2 className={h2} aria-hidden="true">
            Cara terima
          </h2>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {(
              [
                { v: "ambil", t: "Ambil sendiri", s: "Gratis. Ambil di lokasi pabrik." },
                { v: "kirim", t: "Diantar pabrik", s: "Gratis. Pabrik mengantar ke alamatmu." },
              ] as const
            ).map((o) => {
              const on = pickup === o.v;
              return (
                <label
                  key={o.v}
                  className={`relative cursor-pointer rounded-[2px] border px-4 py-3.5 transition-colors duration-300 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${
                    on ? "border-brand text-on-dark" : "border-line bg-card hover:bg-card/70"
                  }`}
                >
                  <input
                    type="radio"
                    name={`${id}-pickup`}
                    value={o.v}
                    checked={on}
                    onChange={() => setPickup(o.v)}
                    className="sr-only"
                  />
                  {on && (
                    <motion.span
                      layoutId="co-pickup"
                      className="absolute inset-0 rounded-[2px] bg-brand"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative block text-[15px] font-medium">{o.t}</span>
                  <span className={`relative mt-0.5 block text-[13px] ${on ? "text-on-dark-muted" : "text-text-muted"}`}>
                    {o.s}
                  </span>
                </label>
              );
            })}
          </div>

          <AnimatePresence initial={false}>
            {pickup === "kirim" && (
              <motion.div
                key="alamat"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.35, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="pt-5">
                  <p className="rounded-[2px] bg-brand-soft px-3.5 py-3 text-[13px] leading-5">
                    Pabrik yang mengantar pesananmu, gratis dan tanpa pilihan kurir. Kamu mengonfirmasi sendiri setelah barang tiba.
                  </p>
                  <label htmlFor={`${id}-alamat`} className="mt-5 block text-[14px] font-medium">
                    Alamat pengiriman
                  </label>
                  <textarea
                    id={`${id}-alamat`}
                    rows={3}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    aria-invalid={tried && needAddress}
                    aria-describedby={`${id}-alamat-err`}
                    placeholder="Jalan, kelurahan, kecamatan, kota"
                    className="mt-2 w-full resize-none rounded-[2px] border border-line bg-card p-3.5 text-[15px] outline-none placeholder:text-text-placeholder focus:border-brand"
                  />
                  <p id={`${id}-alamat-err`} role="alert" className="mt-1.5 min-h-5 text-[13px] text-text-soft">
                    {tried && needAddress ? "Isi alamat lengkap supaya pabrik bisa mengantar pesananmu." : ""}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </fieldset>
      </div>

      {/* Rincian */}
      <aside aria-label="Rincian pembayaran" className={`${card} lg:sticky lg:top-[96px]`}>
        <h2 className={h2}>{gratis ? "Rincian pesanan" : "Rincian pembayaran"}</h2>
        <p className="mt-2 text-[13px] text-text-muted">
          Atas nama {person.trim() || account?.name || "Sari Jahit"}, {account?.role === "pabrik" ? "Pabrik" : "UMKM"}
          {account?.provider === "google" ? " (Google)" : " (akun demo)"}
        </p>

        <dl className="mt-5 border-y border-line [&>div]:flex [&>div]:items-baseline [&>div]:justify-between [&>div]:gap-4 [&>div]:py-3 [&>div+div]:border-t [&>div+div]:border-line">
          <div>
            <dt className="text-[14px] text-text-muted">
              {num(qty)} {lot.unit} × {gratis ? "Gratis" : rupiah(price)}
            </dt>
            <dd className="text-[15px] tabular-nums">
              <Counter value={subtotal} format={rupiah} />
            </dd>
          </div>
          <div>
            <dt className="text-[14px] text-text-muted">Biaya platform untukmu</dt>
            <dd className="text-[15px]">Rp0</dd>
          </div>
          <div>
            <dt className="text-[14px] text-text-muted">{pickup === "ambil" ? "Ambil sendiri" : "Diantar pabrik"}</dt>
            <dd className="text-[15px]">Gratis</dd>
          </div>
          <div>
            <dt className="text-[14px] text-text-muted">{eta.label}</dt>
            <dd className="text-right text-[15px] font-medium">{eta.range}</dd>
          </div>
          <div>
            <dt className="text-[14px] font-medium">Perkiraan total</dt>
            <dd className="font-display text-[26px] tabular-nums">
              <Counter value={subtotal} format={rupiah} />
            </dd>
          </div>
        </dl>

        {tried && (needPerson || needBusiness || needPhone || needAddress) && (
          <p role="alert" className="mt-6 rounded-[2px] bg-warn-soft px-3.5 py-3 text-[13px] leading-[1.45] text-text">
            Pesanan belum bisa dibuat. Lengkapi isian yang ditandai: {[needPerson && "nama lengkap", needBusiness && "nama usaha", needPhone && "nomor telepon", needAddress && "alamat pengiriman"].filter(Boolean).join(", ")}.
          </p>
        )}
        {blocked && (
          <p role="alert" className="mt-6 rounded-[2px] bg-warn-soft px-3.5 py-3 text-[13px] leading-[1.45] text-text">
            Pesanan belum bisa dibuat. {blocked}
          </p>
        )}
        <motion.button
          type="submit"
          disabled={sending}
          aria-busy={sending}
          whileTap={{ scale: 0.99 }}
          className={`${tried && (needPerson || needBusiness || needPhone || needAddress) ? "mt-3" : "mt-6"} flex h-12 w-full items-center justify-center gap-2 rounded-[2px] bg-brand text-[15px] font-semibold text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-60`}
        >
          {sending ? "Membuat pesanan..." : gratis ? "Buat pesanan gratis" : "Buat pesanan"}
          <Icon name="arrow-up-right" size={16} />
        </motion.button>

        <p className="mt-4 text-[12px] leading-[1.45] text-text-muted">{eta.note} Angka hari adalah perkiraan.</p>
        <p className="mt-3 text-[13px] leading-[1.45] text-text-soft">
          {gratis
            ? "Perca gratis (Grade C sampai E) tidak perlu dibayar. Pesananmu langsung dikonfirmasi dan pabrik menyiapkannya."
            : "Kamu membayar lewat Midtrans di langkah berikutnya: virtual account bank, QRIS, atau e-wallet."}
        </p>
        <p className="mt-3 text-[12px] leading-[1.45] text-text-muted">
          {gratis ? "Tanpa potongan marketplace." : `Potongan marketplace 5% diambil dari penjualan pabrik, bukan darimu. ${PAY_NOTE}`}
        </p>
      </aside>
    </form>
  );
}

/** Lot dan jumlah dibaca dari query string di klien supaya halaman checkout bisa di-export secara statis. */
export default function CheckoutView() {
  const params = useSearchParams();
  const saved = useProfil();
  const slug = params.get("lot");
  const qty = Number(params.get("qty")) || 0;
  const ready = useLotsReady();
  const lotLive = useLotBySlug(slug);
  const lot = slug ? lotLive : undefined;
  if (slug && !lot && !ready) return <section aria-label="Checkout" className="min-h-svh pt-[72px]" />;
  return (
    <section aria-label="Checkout" className="pt-[72px]">
      <div className="mx-auto max-w-page px-5 pb-16 pt-6 sm:px-10 lg:px-16">
        <Link
          href={lot ? lotHref(lot.slug) : "/katalog"}
          className="inline-flex items-center gap-1.5 py-2 text-[13px] font-medium text-brand hover:text-brand-hover"
        >
          <Icon name="arrow-left" size={14} />
          {lot ? "Kembali ke lot" : "Kembali ke katalog"}
        </Link>
        <h1 className="font-display mt-3 text-[clamp(32px,3.6vw,44px)] leading-[1.1] tracking-[-0.03em]">Checkout</h1>

        <div className="mt-8">
          {lot ? (
            saved === undefined ? null : <Checkout key={lot.slug + qty} lot={lot} initialQty={qty} saved={saved} />
          ) : (
            <div className="max-w-[460px] py-6">
              <h2 className="font-display text-[26px] tracking-[-0.02em]">Belum ada lot yang dipilih.</h2>
              <p className="mt-3 text-[16px] leading-6 text-text-muted">
                Pilih lot dan jumlahnya di katalog, lalu lanjut ke checkout dari halaman lot.
              </p>
              <Link
                href="/katalog"
                className="mt-6 inline-block rounded-[2px] bg-brand px-5 py-3 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
              >
                Buka katalog
              </Link>
            </div>
          )}
        </div>
        <p className="mt-12 text-[12px] text-text-muted">
          Data, harga, dan pesanan di halaman ini adalah demo; bukan transaksi sebenarnya.
        </p>
      </div>
    </section>
  );
}

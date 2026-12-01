"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { panel } from "../../components/ui/styles";
import { buildContext, buildPembelianContext, daftarPesertaContext, fileNameOf, isPembelianKind, type PembelianKind } from "../../lib/documents/context";
import { renderDocx } from "../../lib/documents/render";
import { DOC_SPECS, type DocKind, docsFor } from "../../lib/documents/specs";
import type { Order, Role } from "../../lib/domain/types";
import { PageSkeleton } from "../../components/ui/Skeleton";
import { usePengguna } from "../auth/pengguna";
import { useRole, useSession } from "../auth/session";
import { DEMO_OWNER, useHydrated, useTickets, useWorkshops } from "../workshop/store";
import { dokUrl } from "./links";
import { usePembelianDok } from "./pembelian";
import { useOrder } from "../umkm/pesanan/orders";
import { SAMPLES } from "../umkm/pesanan/samples";
import { pendingCount, useDocInput } from "./DokumenMenu";
import DocxPreview from "./DocxPreview";

/** Halaman asal sesuai peran, supaya tombol kembali selalu ke konteks yang benar. */
function backOf(role: Role, id: string): { href: string; label: string } {
  const q = encodeURIComponent(id);
  if (role === "umkm") return { href: `/pesanan-saya/detail?id=${q}`, label: "Kembali ke detail pesanan" };
  if (role === "pabrik") return { href: `/pesanan-masuk/detail?id=${q}`, label: "Kembali ke detail pesanan" };
  return { href: "/admin", label: "Kembali ke panel admin" };
}

function Preview({ order, role, kind }: { order: Order; role: Role; kind: DocKind }) {
  const input = useDocInput(order);
  const spec = DOC_SPECS[kind];
  const waiting = useMemo(() => (input ? pendingCount(buildContext(kind, input)) : 0), [input, kind]);
  const kinds = docsFor(role);
  const back = backOf(role, order.id);

  return (
    <section aria-label={`Pratinjau ${spec.title}`} className="pt-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-9 sm:px-10 lg:px-16">
        <Link href={back.href} className="text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
          {back.label}
        </Link>
        <DocxPreview
          build={input ? () => renderDocx(kind, buildContext(kind, { ...input, now: new Date() })) : null}
          buildKey={`${kind}-${JSON.stringify(input ? buildContext(kind, input) : null)}`}
          fileBase={fileNameOf(spec.prefix, order).replace(/\.docx$/, "")}
          header={(actions) => (
            <header className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-col gap-2.5">
                <h1 className="font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">{spec.title}</h1>
                <p className="max-w-[640px] text-[15px] leading-[22px] text-text-muted">
                  Pesanan #{order.id}. {spec.desc}
                </p>
              </div>
              {actions}
            </header>
          )}
        >
          {kinds.length > 1 && (
            <nav aria-label="Pilih dokumen" className="mt-6 flex flex-wrap gap-x-6 gap-y-1 border-b border-line">
              {kinds.map((k) => (
                <Link
                  key={k}
                  href={`/dokumen?id=${encodeURIComponent(order.id)}&jenis=${k}`}
                  aria-current={k === kind ? "page" : undefined}
                  className={`-mb-px border-b-2 py-3 text-[14px] transition-colors ${
                    k === kind ? "border-brand font-medium text-text" : "border-transparent text-text-muted hover:text-text"
                  }`}
                >
                  {DOC_SPECS[k].title}
                </Link>
              ))}
            </nav>
          )}
          <p className={`${panel} mt-6 px-4 py-3 text-[13px] leading-5 ${waiting > 0 ? "bg-warn-soft" : ""}`}>
            {waiting > 0
              ? `${waiting} isian masih "Menunggu" pihak yang mengisinya. Dokumen ini berubah otomatis setelah datanya dilengkapi.`
              : "Semua isian terisi."}{" "}
            Format dan perlakuan kepabeanan dan fiskal perlu divalidasi EXIM pabrik sebelum dipakai di transaksi nyata.
          </p>
        </DocxPreview>
      </div>
    </section>
  );
}

const Kosong = ({ t, d, href, cta }: { t: string; d: string; href: string; cta: string }) => (
  <section className="pt-[72px]">
    <div className="mx-auto flex max-w-[1440px] flex-col items-start gap-4 px-5 pb-24 pt-12 sm:px-10 lg:px-16">
      <h1 className="font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">{t}</h1>
      <p className="max-w-[520px] text-[15px] leading-[22px] text-text-muted">{d}</p>
      <Link href={href} className="rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-surface hover:bg-brand-hover">
        {cta}
      </Link>
    </div>
  </section>
);

/**
 * Tinjauan nota dan tiket untuk Pengguna. Dibuka langsung dari Pembelian saya (Tiket, Nota) dan dari halaman berhasil:
 * tampil sebagai dokumen dengan zoom, Unduh DOCX, dan Unduh PDF, sama seperti dokumen pesanan.
 */
function PratinjauPembelian({ id, jenis }: { id: string; jenis: PembelianKind }) {
  const me = usePengguna();
  const role = useRole();
  const hydrated = useHydrated();
  const sale = jenis === "nota-produk" || jenis === "invoice-pembelian-produk" ? "produk" : "workshop";
  const dok = usePembelianDok(sale, id);
  const sesi = useSession();
  // Boleh dibuka: pembelinya, Admin (dari detail Pengguna), dan UMKM penyelenggara (dari daftar peserta workshopnya)
  const admin = role === "admin";
  const penjual = role === "umkm" && !!dok && dok.sellerId === (sesi?.uid ?? DEMO_OWNER);
  const back = admin && dok
    ? { href: `/admin/pengguna/detail?id=${encodeURIComponent(dok.buyerId)}`, label: "Kembali ke detail Pengguna" }
    : penjual && dok?.workshopId
      ? { href: `/kelola-workshop/peserta?id=${encodeURIComponent(dok.workshopId)}`, label: "Kembali ke peserta workshop" }
      : { href: "/pembelian", label: "Kembali ke Pembelian saya" };

  if (!hydrated || me === undefined || role === undefined || sesi === undefined) return <PageSkeleton />;
  if (!dok || (!admin && !penjual && (!me || dok.buyerId !== me.id))) {
    return <Kosong t="Dokumen tidak ditemukan" d="Nota dan tiket hanya bisa dibuka oleh pembelinya atau penyelenggara workshop, di browser tempat pembelian dibuat." href="/pembelian" cta="Ke Pembelian saya" />;
  }
  if (dok.waiting) {
    return <Kosong t="Dokumen belum terbit" d="Nota dan tiket terbit setelah pembayaran ke virtual account diterima." href={`/pembayaran?jenis=${sale === "workshop" ? "tiket" : "produk"}&id=${id}`} cta="Bayar sekarang" />;
  }
  if (dok.cancelled) {
    return <Kosong t="Pembelian dibatalkan" d="Pembelian yang dibatalkan tidak punya nota atau tiket." href="/pembelian" cta="Ke Pembelian saya" />;
  }

  // workshop gratis tidak punya nota (tidak ada pembayaran), hanya tiket
  const gratis = sale === "workshop" && (dok.input.acara?.harga ?? dok.input.total) <= 0;
  const tabs: PembelianKind[] = sale === "produk" ? ["nota-produk", "invoice-pembelian-produk"] : gratis ? ["tiket-workshop"] : ["tiket-workshop", "nota-workshop", "invoice-pembelian-workshop"];
  const kind = tabs.includes(jenis) ? jenis : tabs[0];
  const spec = DOC_SPECS[kind];
  const make = () => buildPembelianContext(kind, { ...dok.input, now: new Date() });

  return (
    <section aria-label={`Tinjauan ${spec.title}`} className="pt-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-9 sm:px-10 lg:px-16">
        <Link href={back.href} className="text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
          {back.label}
        </Link>
        <DocxPreview
          build={() => renderDocx(kind, make())}
          buildKey={`${kind}-${JSON.stringify(dok.input)}`}
          fileBase={`${spec.prefix}-${id}`}
          header={(actions) => (
            <header className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-col gap-2.5">
                <h1 className="font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">{spec.title}</h1>
                <p className="max-w-[640px] text-[15px] leading-[22px] text-text-muted">
                  {dok.input.items[0]?.uraian ?? id}. {spec.desc}
                </p>
              </div>
              {actions}
            </header>
          )}
        >
          {tabs.length > 1 && (
            <nav aria-label="Pilih dokumen" className="mt-6 flex flex-wrap gap-x-6 gap-y-1 border-b border-line">
              {tabs.map((k) => (
                <Link
                  key={k}
                  href={dokUrl(k, id)}
                  aria-current={k === kind ? "page" : undefined}
                  className={`-mb-px border-b-2 py-3 text-[14px] transition-colors ${k === kind ? "border-brand font-medium text-text" : "border-transparent text-text-muted hover:text-text"}`}
                >
                  {DOC_SPECS[k].title}
                </Link>
              ))}
            </nav>
          )}
          <p className={`${panel} mt-6 px-4 py-3 text-[13px] leading-5`}>
            {kind === "tiket-workshop"
              ? "Tunjukkan tiket ini di lokasi. Penyelenggara mencocokkan nomor tiket dengan daftar peserta."
              : kind === "invoice-pembelian-produk" || kind === "invoice-pembelian-workshop"
                ? "Invoice ini rincian pembelianmu dari UMKM lewat Kainara. Kamu tidak membayar biaya platform; komisinya ditanggung UMKM."
                : "Nota ini bukti pembayaranmu kepada UMKM lewat Kainara. Komisi platform dipotong dari pendapatan UMKM, bukan dibebankan ke pembeli."}{" "}
            Pembayaran adalah simulasi.
          </p>
        </DocxPreview>
      </div>
    </section>
  );
}

/** Tinjauan daftar peserta workshop untuk UMKM pemiliknya, dibuka dari halaman Peserta. */
function PratinjauPeserta({ id }: { id: string }) {
  const s = useSession();
  const role = useRole();
  const hydrated = useHydrated();
  const w = useWorkshops().find((x) => x.id === id);
  const tickets = useTickets();
  // Admin memeriksa dari detail workshop; selain itu hanya UMKM pemiliknya
  const admin = role === "admin";
  const back = admin ? `/admin/workshop/detail?id=${encodeURIComponent(id)}` : `/kelola-workshop/peserta?id=${encodeURIComponent(id)}`;
  if (!hydrated || s === undefined || role === undefined) return <PageSkeleton />;
  if (!w || (!admin && w.ownerId !== (s?.uid ?? DEMO_OWNER))) {
    return <Kosong t="Dokumen tidak ditemukan" d="Daftar peserta hanya bisa dibuka UMKM pemilik workshop, di browser tempat workshop dibuat." href="/kelola-workshop" cta="Ke daftar workshop" />;
  }
  const spec = DOC_SPECS["daftar-peserta"];
  const mine = tickets.filter((t) => t.workshopId === w.id);
  return (
    <section aria-label={`Tinjauan ${spec.title}`} className="pt-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-9 sm:px-10 lg:px-16">
        <Link href={back} className="text-[13px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
          {admin ? "Kembali ke detail workshop" : "Kembali ke peserta workshop"}
        </Link>
        <DocxPreview
          build={() => renderDocx("daftar-peserta", daftarPesertaContext({ workshop: w, tickets: mine, now: new Date() }))}
          buildKey={JSON.stringify([w, mine])}
          fileBase={`${spec.prefix}-${w.id}`}
          header={(actions) => (
            <header className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-col gap-2.5">
                <h1 className="font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">{spec.title}</h1>
                <p className="max-w-[640px] text-[15px] leading-[22px] text-text-muted">
                  {w.title}. {spec.desc}
                </p>
              </div>
              {actions}
            </header>
          )}
        >
          <p className={`${panel} mt-6 px-4 py-3 text-[13px] leading-5`}>
            Daftar ini memuat peserta yang memakai kuota. Peserta yang membatalkan tidak ikut dicetak. Data tersimpan di browser ini (demo).
          </p>
        </DocxPreview>
      </div>
    </section>
  );
}

function PratinjauOrder() {
  const params = useSearchParams();
  const id = params.get("id");
  const jenis = params.get("jenis");
  const role = useRole();
  // pesanan contoh (tampil saat belum ada pesanan) tidak tersimpan; cari juga di sana seperti detail pesanan UMKM
  const order = useOrder(id) ?? SAMPLES.find((r) => r.o.id === id)?.o;

  if (role === undefined) return null;
  if (!role) return null; // dijaga RoleGuard
  const kinds = docsFor(role);
  const kind = (kinds.find((k) => k === jenis) ?? kinds[0]) as DocKind | undefined;
  const msg = !order
    ? { t: "Pesanan tidak ditemukan", d: "Pesanan demo hanya tersimpan di browser tempat UMKM membuatnya." }
    : !kind
      ? { t: "Tidak ada dokumen untuk perananmu", d: "Peranmu tidak punya akses ke dokumen pesanan." }
      : null;

  if (msg || !order || !kind) {
    return (
      <section className="pt-[72px]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start gap-4 px-5 pb-24 pt-12 sm:px-10 lg:px-16">
          <h1 className="font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">{msg?.t}</h1>
          <p className="max-w-[520px] text-[15px] leading-[22px] text-text-muted">{msg?.d}</p>
          <Link href="/" className="rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-surface hover:bg-brand-hover">
            Ke beranda
          </Link>
        </div>
      </section>
    );
  }
  return <Preview key={`${order.id}-${kind}`} order={order} role={role as Exclude<typeof role, "pengguna">} /* kind ada = peran punya dokumen, jadi bukan Pengguna */ kind={kind} />;
}

/** Satu pintu: nota dan tiket Pengguna ke tinjauan pembelian, dokumen pesanan lot ke tinjauan pesanan. */
export default function PratinjauView() {
  const params = useSearchParams();
  const jenis = params.get("jenis");
  const id = params.get("id");
  if (jenis === "daftar-peserta" && id) return <PratinjauPeserta key={id} id={id} />;
  if (isPembelianKind(jenis) && id) return <PratinjauPembelian key={`${id}-${jenis}`} id={id} jenis={jenis} />;
  return <PratinjauOrder />;
}

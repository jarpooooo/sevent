"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { panel } from "../../components/ui/styles";
import { buildContext, fileNameOf } from "../../lib/documents/context";
import { renderDocx } from "../../lib/documents/render";
import { DOC_SPECS, type DocKind, docsFor } from "../../lib/documents/specs";
import type { Order, Role } from "../../lib/domain/types";
import { useRole } from "../auth/session";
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

export default function PratinjauView() {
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

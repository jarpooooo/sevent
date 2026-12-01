"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "../../components/ui/icons";
import { inputBox, panel } from "../../components/ui/styles";
import { Row, StatusPill, Table } from "../../components/ui/table";
import { activeTickets, seatsLeft, TICKET_STATUS_LABEL, type WorkshopTicket } from "../../lib/domain/workshop";
import { rupiah } from "../../lib/format";
import { useSession } from "../auth/session";
import PabrikPage from "../pabrik/PabrikPage";
import Counter from "../../components/ui/Counter";
import { umkmCommission } from "../../lib/domain/commerce";
import { dokUrl } from "../dokumen/links";
import { useMessages } from "../publik/kontak/messages";
import { confirmAttendance, DEMO_OWNER, useHydrated, useTickets, useWorkshops } from "./store";
import { fmtDate, fmtStamp, fmtTime, Missing } from "./ui";
import { PageSkeleton } from "../../components/ui/Skeleton";

const W = "190px minmax(0,1fr) minmax(0,1fr) 170px 170px 280px";
const HEAD = ["Kode receipt", "Nama", "Email", "Waktu daftar", "Status", ""];

/** Daftar peserta satu workshop dan pencocokan kode receipt di lokasi (hanya UMKM pemilik). */
export default function PesertaView() {
  const id = useSearchParams().get("id");
  const fid = useId();
  const s = useSession();
  const hydrated = useHydrated();
  const w = useWorkshops().find((x) => x.id === id);
  const tickets = useTickets();
  const messages = useMessages().filter((m) => m.workshopId === id);
  const [kode, setKode] = useState("");
  const [found, setFound] = useState<WorkshopTicket | null | "none">(null);
  const [err, setErr] = useState("");

  if (!hydrated || s === undefined) return <PageSkeleton />;
  if (!w || w.ownerId !== (s?.uid ?? DEMO_OWNER)) {
    return <Missing title="Workshop tidak ditemukan" text="Workshop ini sudah dihapus atau bukan milikmu." href="/kelola-workshop" cta="Ke daftar workshop" />;
  }

  const all = tickets.filter((t) => t.workshopId === w.id);
  const active = activeTickets(tickets, w.id);
  const hadir = active.filter((t) => t.status === "dikonfirmasi").length;
  const left = seatsLeft(w, tickets);

  const cek = (e: React.FormEvent) => {
    e.preventDefault();
    const t = all.find((x) => x.code === kode.trim().toUpperCase());
    setFound(t ?? "none");
    setErr("");
  };
  const konfirmasi = (code: string) => {
    const r = confirmAttendance(code);
    if (!r.ok) return setErr(r.error);
    setErr("");
    if (found && found !== "none" && found.code === code) setFound(r.value);
  };

  // omzet hanya dari tiket yang sudah dibayar; naik begitu peserta baru membayar
  const omzet = active.filter((t) => t.status === "lunas" || t.status === "dikonfirmasi").reduce((n, t) => n + t.amount, 0);
  const waiting = active.filter((t) => t.status === "menunggu").length;
  const stats: [string, React.ReactNode, string?][] = [
    ["Kursi terisi", `${active.length} dari ${w.quota}`, waiting ? `${waiting} menunggu pembayaran` : undefined],
    ["Sisa kuota", String(left)],
    ["Sudah hadir", String(hadir)],
    ["Omzet workshop", <Counter key="o" value={omzet} format={rupiah} />, `Bersih ${rupiah(omzet - umkmCommission(omzet))} setelah komisi 5%`],
  ];

  return (
    <PabrikPage
      label="Peserta workshop"
      title={w.title}
      desc={`${fmtDate(w.date)}, ${fmtTime(w)}. ${w.venue}, ${w.address}`}
      note="Peserta dan tiket tersimpan di browser ini (demo). Pemasukan dari pembayaran simulasi."
      action={
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 self-start sm:self-auto">
          <Link href="/kelola-workshop" className="flex items-center gap-1.5 text-[14px] font-medium text-brand hover:text-brand-hover">
            <Icon name="arrow-left" size={14} />
            Daftar workshop
          </Link>
          <Link href={dokUrl("daftar-peserta", w.id)} className="rounded-[2px] bg-brand px-5 py-3 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover">
            Pratinjau daftar peserta
          </Link>
        </div>
      }
    >
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([k, v, hint]) => (
          <div key={k} className={`${panel} flex flex-col gap-1.5 p-4`}>
            <dt className="text-[13px] text-text-muted">{k}</dt>
            <dd className="font-display text-[26px] leading-none tracking-[-0.02em] tabular-nums">{v}</dd>
            {hint && <p className="text-[12px] text-text-muted">{hint}</p>}
          </div>
        ))}
      </dl>

      <section aria-label="Cek kode receipt" className={`${panel} flex flex-col gap-4 p-[25px]`}>
        <div className="flex flex-col gap-1">
          <h2 className="text-[18px] font-medium">Cek kode receipt</h2>
          <p className="text-[13px] text-text-muted">Ketik nomor receipt yang ditunjukkan peserta di lokasi, lalu konfirmasi kehadirannya.</p>
        </div>
        <form onSubmit={cek} className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor={`${fid}-kode`} className="sr-only">
            Nomor receipt
          </label>
          <input
            id={`${fid}-kode`}
            className={`${inputBox} uppercase tabular-nums sm:max-w-[320px]`}
            placeholder="WS-20261129-XXXX"
            value={kode}
            onChange={(e) => setKode(e.target.value)}
          />
          <button type="submit" className="h-11 rounded-[2px] bg-brand px-6 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover">
            Cek
          </button>
        </form>
        <div role="status" aria-live="polite">
          {found === "none" && <p className="rounded-[2px] bg-warn-soft px-4 py-3 text-[14px]">Kode tidak ada di workshop ini. Periksa lagi hurufnya.</p>}
          {found && found !== "none" && (
            <div className="flex flex-col gap-3 rounded-[2px] border border-line bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-0.5">
                <p className="font-display text-[22px] tabular-nums tracking-[-0.01em]">{found.code}</p>
                <p className="text-[14px]">
                  {found.name}, {found.email}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <StatusPill tone={found.status === "dibatalkan" ? "idle" : "ok"}>{TICKET_STATUS_LABEL[found.status]}</StatusPill>
                {(found.status === "terdaftar" || found.status === "lunas") && (
                  <button type="button" onClick={() => konfirmasi(found.code)} className="rounded-[2px] bg-brand px-4 py-2.5 text-[13px] font-medium text-on-dark hover:bg-brand-hover">
                    Konfirmasi hadir
                  </button>
                )}
              </div>
            </div>
          )}
          {err && <p className="mt-2 text-[13px] text-text-soft">{err}</p>}
        </div>
      </section>

      {all.length === 0 ? (
        <p className={`${panel} p-6 text-[15px] text-text-muted`}>Belum ada peserta. Bagikan halaman workshop ke calon peserta.</p>
      ) : (
        <Table head={HEAD} widths={W} label="Daftar peserta">
          {all.map((t) => (
            <Row key={t.code} widths={W}>
              <span className="font-medium tabular-nums">{t.code}</span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{t.name}</span>
                {t.note && <span className="truncate text-[12px] text-text-muted" title={t.note}>{t.note}</span>}
              </span>
              <span className="truncate">{t.email}</span>
              <span className="text-[13px] text-text-muted">{fmtStamp(t.createdAt)}</span>
              <span>
                <span className="flex flex-col items-start gap-1">
                  <StatusPill tone={t.status === "dibatalkan" ? "idle" : t.status === "dikonfirmasi" ? "ok" : "wait"}>{TICKET_STATUS_LABEL[t.status]}</StatusPill>
                  {t.amount > 0 && t.paidAt && t.status !== "dibatalkan" && <span className="text-[12px] text-text-muted">Dibayar {fmtStamp(t.paidAt)}</span>}
                </span>
              </span>
              <span className="flex justify-end gap-1.5">
                {(t.status === "terdaftar" || t.status === "lunas" || t.status === "dikonfirmasi") && (
                  <Link href={dokUrl("tiket-workshop", t.code)} aria-label={`Lihat tiket ${t.name}, ${t.code}`} className="rounded-[2px] border border-border-strong px-3 py-2 text-[13px] font-medium hover:bg-brand-soft">
                    Tiket
                  </Link>
                )}
                {t.amount > 0 && (t.status === "lunas" || t.status === "dikonfirmasi") && (
                  <Link href={`/pendapatan/detail?jenis=workshop&id=${t.code}`} className="rounded-[2px] border border-border-strong px-3 py-2 text-[13px] font-medium hover:bg-brand-soft">
                    Invoice
                  </Link>
                )}
                {(t.status === "terdaftar" || t.status === "lunas") && (
                  <button type="button" onClick={() => konfirmasi(t.code)} className="rounded-[2px] bg-brand-soft px-3 py-2 text-[13px] font-medium text-brand hover:bg-[#cfe6e2]">
                    Hadir
                  </button>
                )}
              </span>
            </Row>
          ))}
        </Table>
      )}

      {messages.length > 0 && (
        <section aria-label="Pertanyaan tentang workshop ini" className={`${panel} flex flex-col gap-4 p-[25px]`}>
          <h2 className="text-[18px] font-medium">Pertanyaan dari halaman Kontak</h2>
          <ul className="flex flex-col divide-y divide-line">
            {messages.map((m) => (
              <li key={m.id} className="flex flex-col gap-1 py-3">
                <p className="text-[14px] font-medium">
                  {m.nama}, {m.kontak}
                </p>
                <p className="text-[14px] leading-6 text-text-soft">{m.pesan}</p>
                <p className="text-[12px] text-text-muted">{fmtStamp(m.createdAt)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </PabrikPage>
  );
}

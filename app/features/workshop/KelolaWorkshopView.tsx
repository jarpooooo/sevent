"use client";

import Link from "next/link";
import { useState } from "react";
import { MiniBar, Row, StatusPill, Table } from "../../components/ui/table";
import { activeTickets } from "../../lib/domain/workshop";
import { useSession } from "../auth/session";
import PabrikPage from "../pabrik/PabrikPage";
import UsahaNav from "../usaha/UsahaNav";
import { DEMO_OWNER, deleteWorkshop, setWorkshopStatus, todayISO, useHydrated, useTickets, useWorkshops } from "./store";
import { DateTile, fmtDate, fmtTime, priceLabel } from "./ui";
import { TableSkeleton } from "../../components/ui/Skeleton";

const W = "minmax(0,1fr) 120px 170px 110px 260px";
const HEAD = ["Workshop", "Harga", "Terisi", "Status", ""];

const btn = "rounded-[2px] px-3 py-2 text-[13px] font-medium transition-colors";

/** Workshop milik UMKM: ringkasan kursi terisi, ubah status, ubah, hapus, dan buka daftar peserta. */
export default function KelolaWorkshopView() {
  const s = useSession();
  const owner = s?.uid ?? DEMO_OWNER;
  const hydrated = useHydrated();
  const tickets = useTickets();
  const mine = useWorkshops().filter((w) => w.ownerId === owner);
  const [asking, setAsking] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const today = todayISO();

  const run = (r: { ok: boolean; error?: string }) => setErr(r.ok ? "" : (r.error ?? ""));

  return (
    <PabrikPage
      nav={<UsahaNav />}
      label="Workshop"
      title="Workshop"
      desc="Buat workshop offline di tempatmu, atur kuota, dan cocokkan receipt peserta saat hari-H."
      note="Workshop dan tiket tersimpan di browser ini (demo)."
      action={
        <Link
          href="/kelola-workshop/form"
          className="self-start rounded-[2px] bg-brand px-[22px] py-[14px] text-[14px] font-medium leading-[17px] text-surface transition-colors hover:bg-brand-hover sm:self-auto"
        >
          + Buat workshop
        </Link>
      }
    >
      {!hydrated ? (
        <TableSkeleton label="Memuat workshop" />
      ) : mine.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-[2px] border border-line bg-panel p-7">
          <h2 className="font-display text-[26px] tracking-[-0.02em]">Belum ada workshop.</h2>
          <p className="max-w-[460px] text-[15px] leading-6 text-text-muted">Ajak orang belajar langsung di tempatmu. Isi jadwal, lokasi, kuota, dan harga tiket.</p>
          <Link href="/kelola-workshop/form" className="mt-2 rounded-[2px] bg-brand px-5 py-3 text-[14px] font-medium text-on-dark hover:bg-brand-hover">
            Buat workshop
          </Link>
        </div>
      ) : (
        <Table head={HEAD} widths={W} label="Daftar workshop">
          {mine.map((w) => {
            const taken = activeTickets(tickets, w.id).length;
            const past = w.date < today;
            return (
              <Row key={w.id} widths={W}>
                <span className="flex min-w-0 items-center gap-4">
                  <DateTile date={w.date} muted={w.status !== "buka" || past} size="sm" />
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="truncate font-medium">{w.title}</span>
                    <span className="truncate text-[13px] text-text-muted">
                      {fmtDate(w.date)}, {fmtTime(w)}
                    </span>
                  </span>
                </span>
                <span>{priceLabel(w.price)}</span>
                <span className="flex flex-col gap-[7px]">
                  <span className="text-[13px] leading-4 text-text-muted">
                    {taken} dari {w.quota} kursi
                  </span>
                  <MiniBar pct={w.quota ? Math.min(100, (taken / w.quota) * 100) : 0} />
                </span>
                <span>
                  <StatusPill tone={past ? "idle" : w.status === "buka" ? "ok" : "wait"}>{past ? "Selesai" : w.status === "buka" ? "Buka" : "Tutup"}</StatusPill>
                </span>
                <span className="flex flex-wrap justify-end gap-1.5">
                  {asking === w.id ? (
                    <>
                      <button type="button" onClick={() => {
                          run(deleteWorkshop(w.id));
                          setAsking(null);
                        }} className={`${btn} bg-inverse text-on-dark`}>
                        Ya, hapus{taken ? ` (${taken} tiket batal)` : ""}
                      </button>
                      <button type="button" onClick={() => setAsking(null)} className={`${btn} text-text-muted hover:text-text`}>
                        Batal
                      </button>
                    </>
                  ) : (
                    <>
                      <Link href={`/kelola-workshop/peserta?id=${w.id}`} className={`${btn} bg-brand text-on-dark hover:bg-brand-hover`}>
                        Peserta
                      </Link>
                      <Link href={`/kelola-workshop/form?id=${w.id}`} className={`${btn} bg-brand-soft text-brand hover:bg-[#cfe6e2]`}>
                        Ubah
                      </Link>
                      <button
                        type="button"
                        onClick={() => run(setWorkshopStatus(w.id, w.status === "buka" ? "tutup" : "buka"))}
                        className={`${btn} border border-border-strong hover:bg-brand-soft`}
                      >
                        {w.status === "buka" ? "Tutup" : "Buka"}
                      </button>
                      <button type="button" onClick={() => setAsking(w.id)} aria-label={`Hapus ${w.title}`} className={`${btn} text-text-muted hover:text-text`}>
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
      <p role="alert" className="min-h-4 text-[13px] text-text-soft">
        {err}
      </p>
    </PabrikPage>
  );
}

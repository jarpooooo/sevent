"use client";

import { bukaKalender } from "../../components/ui/kalender";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "../../components/ui/icons";
import ImagePicker, { WORKSHOP_PRESETS } from "../../components/ui/ImagePicker";
import { inputBox } from "../../components/ui/styles";
import { workshopErrors } from "../../lib/domain/workshop";
import { Field, Grid, Section } from "../akun/FormParts";
import { useSession } from "../auth/session";
import PabrikPage from "../pabrik/PabrikPage";
import { useUmkmName } from "../usaha/useUsaha";
import { saveWorkshop, todayISO, useHydrated, useWorkshops, type WorkshopInput } from "./store";
import { AksesBanner, Missing } from "./ui";
import { PageSkeleton } from "../../components/ui/Skeleton";
import { useAkses } from "../auth/akses";
import { PAY_NOTE } from "../../lib/pay-note";


const EMPTY: WorkshopInput = {
  title: "",
  description: "",
  image: WORKSHOP_PRESETS[0]!,
  date: "",
  start: "09:00",
  end: "12:00",
  venue: "",
  address: "",
  quota: 10,
  price: 0,
  status: "buka",
};

/** Formulir buat atau ubah workshop (?id= untuk ubah). Validasi sama dengan store. */
export default function WorkshopFormView() {
  const editId = useSearchParams().get("id");
  const hydrated = useHydrated();
  const existing = useWorkshops().find((w) => w.id === editId);
  const s = useSession();
  if (!hydrated || s === undefined) return <PageSkeleton />;
  if (editId && (!existing || existing.ownerId !== (s?.uid ?? ""))) {
    return <Missing title="Workshop tidak ditemukan" text="Workshop ini sudah dihapus atau bukan milikmu." href="/kelola-workshop" cta="Ke daftar workshop" />;
  }
  // key: isi ulang formulir saat berpindah dari ubah ke buat baru
  return <Form key={editId ?? "baru"} editId={editId} initial={existing ?? EMPTY} />;
}

function Form({ editId, initial }: { editId: string | null; initial: WorkshopInput }) {
  const id = useId();
  const fid = (k: string) => `${id}-${k}`;
  const router = useRouter();
  const organizer = useUmkmName();
  const [f, setF] = useState<WorkshopInput>(() => ({
    title: initial.title,
    description: initial.description,
    image: initial.image,
    date: initial.date,
    start: initial.start,
    end: initial.end,
    venue: initial.venue,
    address: initial.address,
    quota: initial.quota,
    price: initial.price,
    status: initial.status,
  }));
  const [tried, setTried] = useState(false);
  const [note, setNote] = useState("");
  const set = <K extends keyof WorkshopInput>(k: K, v: WorkshopInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const errs = tried ? workshopErrors(f) : {};

  const akses = useAkses();
  const belumVerifikasi = akses.ok === false;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (belumVerifikasi) return setNote(akses.tahan === "admin" ? "Profil usahamu belum disetujui admin, jadi workshop belum bisa disimpan." : "Verifikasi email dulu sebelum menyimpan.");
    const bad = Object.keys(workshopErrors(f))[0];
    if (bad) {
      document.getElementById(fid(bad))?.focus();
      return;
    }
    const r = saveWorkshop(f, organizer, editId ?? undefined);
    if (!r.ok) return setNote(r.error);
    router.push("/kelola-workshop");
  };

  return (
    <PabrikPage
      label={editId ? "Ubah workshop" : "Buat workshop"}
      title={editId ? "Ubah workshop" : "Buat workshop"}
      desc={`Workshop tampil di halaman Workshop untuk Pengguna atas nama ${organizer}.`}
      note={PAY_NOTE}
      action={
        <Link href="/kelola-workshop" className="flex items-center gap-1.5 self-start text-[14px] font-medium text-brand hover:text-brand-hover sm:self-auto">
          <Icon name="arrow-left" size={14} />
          Daftar workshop
        </Link>
      }
    >
      <form noValidate onSubmit={submit} className="grid max-w-[900px] gap-6">
        {belumVerifikasi && <AksesBanner tahan={akses.tahan} />}
        <Section title="Informasi workshop" desc="Judul dan deskripsi yang dibaca calon peserta.">
          <Field label="Judul" error={errs.title} htmlFor={fid("title")}>
            <input id={fid("title")} className={inputBox} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Contoh: Menjahit tote bag dari perca denim" aria-invalid={!!errs.title} />
          </Field>
          <Field label="Deskripsi" error={errs.description} hint="Apa yang dipelajari, apa yang disediakan, dan apa yang perlu dibawa." htmlFor={fid("description")}>
            <textarea id={fid("description")} rows={5} className={`${inputBox} h-auto resize-y py-3 leading-6`} value={f.description} onChange={(e) => set("description", e.target.value)} aria-invalid={!!errs.description} />
          </Field>
          <ImagePicker label="Gambar banner" value={f.image} onChange={(src) => set("image", src)} onError={setNote} folder="workshops" presets={WORKSHOP_PRESETS} />
        </Section>

        <Section title="Jadwal dan lokasi" desc="Workshop berlangsung offline di tempat yang kamu tulis di sini.">
          <Grid>
            <Field label="Tanggal" error={errs.date} htmlFor={fid("date")}>
              <input id={fid("date")} type="date" onClick={bukaKalender} min={editId ? undefined : todayISO()} className={inputBox} value={f.date} onChange={(e) => set("date", e.target.value)} aria-invalid={!!errs.date} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Mulai" error={errs.time} htmlFor={fid("time")}>
                <input id={fid("time")} type="time" className={inputBox} value={f.start} onChange={(e) => set("start", e.target.value)} aria-invalid={!!errs.time} />
              </Field>
              <Field label="Selesai" htmlFor={fid("end")}>
                <input id={fid("end")} type="time" className={inputBox} value={f.end} onChange={(e) => set("end", e.target.value)} />
              </Field>
            </div>
            <Field label="Nama tempat" error={errs.venue} htmlFor={fid("venue")}>
              <input id={fid("venue")} className={inputBox} value={f.venue} onChange={(e) => set("venue", e.target.value)} placeholder="Contoh: Studio Sari Jahit" aria-invalid={!!errs.venue} />
            </Field>
            <Field label="Alamat lengkap" error={errs.address} htmlFor={fid("address")}>
              <input id={fid("address")} className={inputBox} value={f.address} onChange={(e) => set("address", e.target.value)} placeholder="Jalan, nomor, kota" aria-invalid={!!errs.address} />
            </Field>
          </Grid>
        </Section>

        <Section title="Tiket dan kuota" desc="Isi harga 0 untuk workshop gratis. Satu tiket untuk satu peserta.">
          <Grid>
            <Field label="Kuota peserta" error={errs.quota} htmlFor={fid("quota")}>
              <input id={fid("quota")} inputMode="numeric" className={`${inputBox} tabular-nums`} value={String(f.quota)} onChange={(e) => set("quota", Number(e.target.value.replace(/\D/g, "")) || 0)} aria-invalid={!!errs.quota} />
            </Field>
            <Field label="Harga tiket (Rp)" error={errs.price} hint={f.price === 0 ? "Tampil sebagai Gratis." : undefined} htmlFor={fid("price")}>
              <input id={fid("price")} inputMode="numeric" className={`${inputBox} tabular-nums`} value={String(f.price)} onChange={(e) => set("price", Number(e.target.value.replace(/\D/g, "")) || 0)} aria-invalid={!!errs.price} />
            </Field>
          </Grid>
          <div role="radiogroup" aria-label="Status pendaftaran" className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[14px] font-medium">Pendaftaran</span>
            {(["buka", "tutup"] as const).map((st) => (
              <button
                key={st}
                type="button"
                role="radio"
                aria-checked={f.status === st}
                onClick={() => set("status", st)}
                className={`h-9 rounded-[2px] px-4 text-[13px] font-medium capitalize transition-colors ${f.status === st ? "bg-brand text-surface" : "bg-brand-soft text-brand hover:bg-brand-soft/70"}`}
              >
                {st}
              </button>
            ))}
          </div>
        </Section>

        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className="h-12 rounded-[2px] bg-brand px-8 text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover">
            {editId ? "Simpan perubahan" : "Terbitkan workshop"}
          </button>
          <p role="alert" className="text-[13px] text-text-soft">
            {note || (tried && Object.keys(errs).length ? "Periksa isian yang ditandai." : "")}
          </p>
        </div>
      </form>
    </PabrikPage>
  );
}

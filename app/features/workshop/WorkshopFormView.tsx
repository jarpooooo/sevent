"use client";

import { ImagePlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "../../components/ui/icons";
import { inputBox } from "../../components/ui/styles";
import { workshopErrors } from "../../lib/domain/workshop";
import { Field, Grid, Section } from "../akun/FormParts";
import { useSession } from "../auth/session";
import PabrikPage from "../pabrik/PabrikPage";
import UsahaNav from "../usaha/UsahaNav";
import { useUmkmName } from "../usaha/useUsaha";
import { DEMO_OWNER, saveWorkshop, todayISO, useHydrated, useWorkshops, type WorkshopInput } from "./store";
import { Missing } from "./ui";

const PRESETS = ["/images/umkm.webp", "/images/stage-1.webp", "/images/handoff.webp", "/images/alur-umkm.webp"];
const MAX_KB = 900; // data URL disimpan di localStorage; batasi supaya kuota browser tidak habis

const EMPTY: WorkshopInput = {
  title: "",
  description: "",
  image: PRESETS[0]!,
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
  if (!hydrated || s === undefined) return <div className="min-h-svh" aria-hidden="true" />;
  if (editId && (!existing || existing.ownerId !== (s?.uid ?? DEMO_OWNER))) {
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

  const upload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setNote("Berkas harus gambar (JPG, PNG, atau WebP).");
    if (file.size > MAX_KB * 1024) return setNote(`Ukuran gambar maksimal ${MAX_KB} KB.`);
    const r = new FileReader();
    r.onload = () => {
      set("image", String(r.result));
      setNote("");
    };
    r.readAsDataURL(file);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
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
      nav={<UsahaNav />}
      label={editId ? "Ubah workshop" : "Buat workshop"}
      title={editId ? "Ubah workshop" : "Buat workshop"}
      desc={`Workshop tampil di halaman Workshop untuk Pengguna atas nama ${organizer}.`}
      note="Pembayaran tiket di demo ini adalah simulasi."
      action={
        <Link href="/kelola-workshop" className="flex items-center gap-1.5 self-start text-[14px] font-medium text-brand hover:text-brand-hover sm:self-auto">
          <Icon name="arrow-left" size={14} />
          Daftar workshop
        </Link>
      }
    >
      <form noValidate onSubmit={submit} className="grid max-w-[900px] gap-6">
        <Section title="Informasi workshop" desc="Judul dan deskripsi yang dibaca calon peserta.">
          <Field label="Judul" error={errs.title} htmlFor={fid("title")}>
            <input id={fid("title")} className={inputBox} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Contoh: Menjahit tote bag dari perca denim" aria-invalid={!!errs.title} />
          </Field>
          <Field label="Deskripsi" error={errs.description} hint="Apa yang dipelajari, apa yang disediakan, dan apa yang perlu dibawa." htmlFor={fid("description")}>
            <textarea id={fid("description")} rows={5} className={`${inputBox} h-auto resize-y py-3 leading-6`} value={f.description} onChange={(e) => set("description", e.target.value)} aria-invalid={!!errs.description} />
          </Field>
          <fieldset>
            <legend className="text-[14px] font-medium">Gambar banner</legend>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              {[...PRESETS, ...(PRESETS.includes(f.image) ? [] : [f.image])].map((src) => (
                <button
                  key={src.slice(0, 64)}
                  type="button"
                  aria-pressed={f.image === src}
                  aria-label={src.startsWith("data:") ? "Gambar unggahanmu" : `Gambar contoh ${PRESETS.indexOf(src) + 1}`}
                  onClick={() => set("image", src)}
                  className={`relative h-16 w-24 overflow-hidden rounded-[2px] ${f.image === src ? "outline outline-2 outline-offset-2 outline-brand" : "opacity-80 hover:opacity-100"}`}
                >
                  <Image src={src} alt="" fill sizes="96px" className="object-cover" />
                </button>
              ))}
              <label className="inline-flex h-16 cursor-pointer items-center gap-1.5 rounded-[2px] border border-dashed border-border-strong px-4 text-[13px] font-medium text-brand hover:bg-brand-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">
                <ImagePlus aria-hidden="true" className="size-4" strokeWidth={1.9} />
                Unggah gambar
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
                    upload(e.target.files?.[0]);
                    e.target.value = "";
                  }} />
              </label>
            </div>
          </fieldset>
        </Section>

        <Section title="Jadwal dan lokasi" desc="Workshop berlangsung offline di tempat yang kamu tulis di sini.">
          <Grid>
            <Field label="Tanggal" error={errs.date} htmlFor={fid("date")}>
              <input id={fid("date")} type="date" min={editId ? undefined : todayISO()} className={inputBox} value={f.date} onChange={(e) => set("date", e.target.value)} aria-invalid={!!errs.date} />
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

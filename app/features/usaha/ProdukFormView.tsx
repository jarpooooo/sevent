"use client";

import { ImagePlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "../../components/ui/icons";
import { inputBox } from "../../components/ui/styles";
import { Field, Grid, Section } from "../akun/FormParts";
import PabrikPage from "../pabrik/PabrikPage";
import { productErrors, type ProductInput, saveProduct, useProducts } from "../produk/store";
import { useHydrated } from "../workshop/store";
import { Missing } from "../workshop/ui";
import UsahaNav from "./UsahaNav";
import { useOwnerId, useUmkmName } from "./useUsaha";

const PRESETS = ["/images/umkm.webp", "/images/alur-umkm.webp", "/images/handoff.webp", "/images/stage-1.webp"];
const MAX_KB = 900; // data URL disimpan di localStorage; batasi supaya kuota browser tidak habis

const EMPTY: ProductInput = { name: "", description: "", image: PRESETS[0]!, price: 0, stock: 10, unit: "pcs", status: "aktif" };

/** Formulir tambah atau ubah produk (?id= untuk ubah). Validasi sama dengan store. */
export default function ProdukFormView() {
  const editId = useSearchParams().get("id");
  const hydrated = useHydrated();
  const owner = useOwnerId();
  const existing = useProducts().find((p) => p.id === editId);
  if (!hydrated) return <div className="min-h-svh" aria-hidden="true" />;
  if (editId && (!existing || existing.ownerId !== owner)) {
    return <Missing title="Produk tidak ditemukan" text="Produk ini sudah dihapus atau bukan milikmu." href="/produk-saya" cta="Ke daftar produk" />;
  }
  return <Form key={editId ?? "baru"} editId={editId} initial={existing ?? EMPTY} />;
}

function Form({ editId, initial }: { editId: string | null; initial: ProductInput }) {
  const id = useId();
  const fid = (k: string) => `${id}-${k}`;
  const router = useRouter();
  const seller = useUmkmName();
  const [f, setF] = useState<ProductInput>(() => ({
    name: initial.name,
    description: initial.description,
    image: initial.image,
    price: initial.price,
    stock: initial.stock,
    unit: initial.unit,
    status: initial.status,
  }));
  const [tried, setTried] = useState(false);
  const [note, setNote] = useState("");
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const errs = tried ? productErrors(f) : {};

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
    const bad = Object.keys(productErrors(f))[0];
    if (bad) {
      document.getElementById(fid(bad))?.focus();
      return;
    }
    const r = saveProduct(f, seller, editId ?? undefined);
    if (!r.ok) return setNote(r.error);
    router.push("/produk-saya");
  };

  return (
    <PabrikPage
      nav={<UsahaNav />}
      label={editId ? "Ubah produk" : "Tambah produk"}
      title={editId ? "Ubah produk" : "Tambah produk"}
      desc={`Produk tampil di halaman Produk untuk Pengguna atas nama ${seller}.`}
      note="Komisi platform 5% dipotong dari omzet produk; pembeli tidak membayar biaya tambahan."
      action={
        <Link href="/produk-saya" className="flex items-center gap-1.5 self-start text-[14px] font-medium text-brand hover:text-brand-hover sm:self-auto">
          <Icon name="arrow-left" size={14} />
          Daftar produk
        </Link>
      }
    >
      <form noValidate onSubmit={submit} className="grid max-w-[900px] gap-6">
        <Section title="Informasi produk" desc="Nama, deskripsi, dan foto yang dilihat pembeli.">
          <Field label="Nama produk" error={errs.name} htmlFor={fid("name")}>
            <input id={fid("name")} className={inputBox} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Contoh: Tote bag perca denim" aria-invalid={!!errs.name} />
          </Field>
          <Field label="Deskripsi" error={errs.description} hint="Ukuran, bahan, dan cara perawatan." htmlFor={fid("description")}>
            <textarea id={fid("description")} rows={4} className={`${inputBox} h-auto resize-y py-3 leading-6`} value={f.description} onChange={(e) => set("description", e.target.value)} aria-invalid={!!errs.description} />
          </Field>
          <fieldset>
            <legend className="text-[14px] font-medium">Foto produk</legend>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              {[...PRESETS, ...(PRESETS.includes(f.image) ? [] : [f.image])].map((src) => (
                <button
                  key={src.slice(0, 64)}
                  type="button"
                  aria-pressed={f.image === src}
                  aria-label={src.startsWith("data:") ? "Foto unggahanmu" : `Foto contoh ${PRESETS.indexOf(src) + 1}`}
                  onClick={() => set("image", src)}
                  className={`relative h-16 w-24 overflow-hidden rounded-[2px] ${f.image === src ? "outline outline-2 outline-offset-2 outline-brand" : "opacity-80 hover:opacity-100"}`}
                >
                  <Image src={src} alt="" fill sizes="96px" className="object-cover" />
                </button>
              ))}
              <label className="inline-flex h-16 cursor-pointer items-center gap-1.5 rounded-[2px] border border-dashed border-border-strong px-4 text-[13px] font-medium text-brand hover:bg-brand-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">
                <ImagePlus aria-hidden="true" className="size-4" strokeWidth={1.9} />
                Unggah foto
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    upload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </fieldset>
        </Section>

        <Section title="Harga dan stok" desc="Stok berkurang saat pesanan dibuat dan kembali bila pesanan dibatalkan.">
          <Grid>
            <Field label="Harga (Rp)" error={errs.price} htmlFor={fid("price")}>
              <input id={fid("price")} inputMode="numeric" className={`${inputBox} tabular-nums`} value={String(f.price)} onChange={(e) => set("price", Number(e.target.value.replace(/\D/g, "")) || 0)} aria-invalid={!!errs.price} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Stok" error={errs.stock} htmlFor={fid("stock")}>
                <input id={fid("stock")} inputMode="numeric" className={`${inputBox} tabular-nums`} value={String(f.stock)} onChange={(e) => set("stock", Number(e.target.value.replace(/\D/g, "")) || 0)} aria-invalid={!!errs.stock} />
              </Field>
              <Field label="Satuan" error={errs.unit} htmlFor={fid("unit")}>
                <input id={fid("unit")} className={inputBox} value={f.unit} onChange={(e) => set("unit", e.target.value)} aria-invalid={!!errs.unit} />
              </Field>
            </div>
          </Grid>
          <div role="radiogroup" aria-label="Status produk" className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[14px] font-medium">Status</span>
            {(
              [
                ["aktif", "Dijual"],
                ["nonaktif", "Nonaktif"],
              ] as const
            ).map(([st, label]) => (
              <button
                key={st}
                type="button"
                role="radio"
                aria-checked={f.status === st}
                onClick={() => set("status", st)}
                className={`h-9 rounded-[2px] px-4 text-[13px] font-medium transition-colors ${f.status === st ? "bg-brand text-surface" : "bg-brand-soft text-brand hover:bg-brand-soft/70"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </Section>

        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className="h-12 rounded-[2px] bg-brand px-8 text-[15px] font-medium text-on-dark transition-colors hover:bg-brand-hover">
            {editId ? "Simpan perubahan" : "Tayangkan produk"}
          </button>
          <p role="alert" className="text-[13px] text-text-soft">
            {note || (tried && Object.keys(errs).length ? "Periksa isian yang ditandai." : "")}
          </p>
        </div>
      </form>
    </PabrikPage>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "../../components/ui/icons";
import { isUnoptimizedImg, safeImg } from "../../lib/media";
import ImagePicker, { PRODUCT_PRESETS } from "../../components/ui/ImagePicker";
import VideoField from "../../components/ui/VideoField";
import { inputBox } from "../../components/ui/styles";
import { Field, Grid, Section } from "../akun/FormParts";
import CropCard from "./CropCard";
import GaleriEditor, { type GaleriRow } from "./GaleriEditor";
import { CROP_DEFAULT, type ProductCrop } from "../../lib/domain/commerce";
import PabrikPage from "../pabrik/PabrikPage";
import { productErrors, type ProductInput, saveProduct, SPEC_MAX, useProducts } from "../produk/store";
import { useProfil } from "../akun/profil";
import { useHydrated } from "../workshop/store";
import { Missing } from "../workshop/ui";
import { useOwnerId, useUmkmName } from "./useUsaha";
import { PageSkeleton } from "../../components/ui/Skeleton";
import { useAkses } from "../auth/akses";
import { AksesBanner } from "../workshop/ui";


const EMPTY: ProductInput = { name: "", description: "", image: PRODUCT_PRESETS[0]!, price: 0, stock: 10, unit: "pcs", status: "aktif" };

/** Formulir tambah atau ubah produk (?id= untuk ubah). Validasi sama dengan store. */
export default function ProdukFormView() {
  const editId = useSearchParams().get("id");
  const hydrated = useHydrated();
  const owner = useOwnerId();
  const existing = useProducts().find((p) => p.id === editId);
  if (!hydrated) return <PageSkeleton />;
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
  const profil = useProfil("umkm");
  // alamat pengambilan awal dari alamat usaha di profil UMKM (bila produk baru)
  const alamatUsaha = profil ? [profil.address, profil.kota].map((x) => (x ?? "").trim()).filter(Boolean).join(", ") : "";
  const [specRows, setSpecRows] = useState<{ id: number; k: string; v: string }[]>(() => (initial.specs ?? []).map((x, i) => ({ id: i, k: x.k, v: x.v })));
  const [nextId, setNextId] = useState(() => (initial.specs ?? []).length);
  const [pickupEdit, setPickupEdit] = useState<string | null>(null);
  const [f, setF] = useState<ProductInput>(() => ({
    name: initial.name,
    description: initial.description,
    image: initial.image,
    price: initial.price,
    stock: initial.stock,
    unit: initial.unit,
    status: initial.status,
  }));
  const [video, setVideo] = useState<string | undefined>(initial.video);
  const [galeri, setGaleri] = useState<GaleriRow[]>(() => (initial.gallery ?? []).map((g, i) => ({ id: i, label: g.label, src: g.src })));
  const [crop, setCrop] = useState<ProductCrop>(initial.crop ?? CROP_DEFAULT);
  const cropBerubah = crop.zoom !== CROP_DEFAULT.zoom || crop.x !== CROP_DEFAULT.x || crop.y !== CROP_DEFAULT.y || !!initial.crop;
  const pickup = pickupEdit ?? initial.pickup ?? alamatUsaha;
  const addRow = (k = "") => {
    if (specRows.length >= SPEC_MAX) return;
    setSpecRows((r) => [...r, { id: nextId, k, v: "" }]);
    setNextId((n) => n + 1);
  };
  const QUICK = ["Bahan", "Ukuran", "Berat", "Warna", "Perawatan"];
  const [tried, setTried] = useState(false);
  const [note, setNote] = useState("");
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const full: ProductInput = { ...f, pickup, specs: specRows.map(({ k, v }) => ({ k, v })), ...(cropBerubah ? { crop } : {}), ...(video ? { video } : {}), gallery: galeri.map(({ label, src }) => ({ label, src })) };
  const errs = tried ? productErrors(full) : {};
  const kartu = (
    <CropCard image={f.image} crop={crop} onChange={setCrop} name={f.name} price={f.price} unit={f.unit} seller={seller} />
  );

  const akses = useAkses();
  const belumVerifikasi = akses.ok === false;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (belumVerifikasi) return setNote(akses.tahan === "admin" ? "Profil usahamu belum disetujui admin, jadi produk belum bisa disimpan." : "Verifikasi email dulu sebelum menyimpan.");
    const bad = Object.keys(productErrors(full))[0];
    if (bad) {
      document.getElementById(fid(bad))?.focus();
      return;
    }
    const r = saveProduct(full, seller, editId ?? undefined);
    if (!r.ok) return setNote(r.error);
    router.push("/produk-saya");
  };

  return (
    <PabrikPage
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
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <form noValidate onSubmit={submit} className="grid max-w-[900px] gap-6">
        {belumVerifikasi && <AksesBanner tahan={akses.tahan} />}
        <Section title="Informasi produk" desc="Nama, deskripsi, dan foto yang dilihat pembeli.">
          <Field label="Nama produk" error={errs.name} htmlFor={fid("name")}>
            <input id={fid("name")} className={inputBox} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Contoh: Tote bag perca denim" aria-invalid={!!errs.name} />
          </Field>
          <Field label="Deskripsi" error={errs.description} hint="Ukuran, bahan, dan cara perawatan." htmlFor={fid("description")}>
            <textarea id={fid("description")} rows={4} className={`${inputBox} h-auto resize-y py-3 leading-6`} value={f.description} onChange={(e) => set("description", e.target.value)} aria-invalid={!!errs.description} />
          </Field>
          <div>
            <p className="text-[14px] font-medium">Pratinjau di halaman produk</p>
            <div className="relative mt-2 aspect-[4/3] max-w-[560px] overflow-hidden rounded-[2px] bg-inverse">
              <Image src={safeImg(f.image)} alt="Pratinjau foto produk" fill sizes="560px" unoptimized={isUnoptimizedImg(safeImg(f.image))} className="object-cover" />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10" />
              {video && (
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-[2px] bg-inverse/85 px-2.5 py-1.5 text-[12px] font-medium text-on-dark">
                  <Icon name="play-circle" size={14} />
                  Ada video
                </span>
              )}
            </div>
          </div>
          <ImagePicker label="Foto produk" value={f.image} onChange={(src) => set("image", src)} onError={setNote} folder="products" presets={PRODUCT_PRESETS} />
          <VideoField label="Video produk" hint="Tunjukkan produk dari dekat, mp4, webm, atau mov" value={video} onChange={setVideo} folder="products" />
          <div className="xl:hidden">
            <p className="mb-3 text-[14px] font-medium">Di daftar produk</p>
            <div className="max-w-[380px]">{kartu}</div>
          </div>
        </Section>

        <Section title="Galeri foto" desc="Tambahkan foto pendamping dengan namanya, mis. Detail jahitan atau Ukuran. Tampil sebagai deretan foto kecil di bawah foto utama di halaman produk.">
          <GaleriEditor rows={galeri} onChange={setGaleri} error={errs.gallery} />
        </Section>

        <Section title="Spesifikasi" desc="Tambahkan rincian produk dengan nama di kiri dan isinya di kanan, mis. Bahan: denim daur ulang. Tampil sebagai tabel di halaman produk.">
          {specRows.length > 0 && (
            <ul className="flex flex-col gap-2.5" aria-label="Baris spesifikasi">
              {specRows.map((r, i) => (
                <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2.5 sm:grid-cols-[200px_minmax(0,1fr)_auto]">
                  <input aria-label={`Nama spesifikasi ${i + 1}`} className={`${inputBox} col-span-2 sm:col-span-1`} placeholder="Nama, mis. Ukuran" maxLength={40} value={r.k} onChange={(e) => setSpecRows((l) => l.map((x) => (x.id === r.id ? { ...x, k: e.target.value } : x)))} />
                  <input aria-label={`Isi spesifikasi ${i + 1}`} className={inputBox} placeholder="Isi, mis. 38 x 40 cm" maxLength={200} value={r.v} onChange={(e) => setSpecRows((l) => l.map((x) => (x.id === r.id ? { ...x, v: e.target.value } : x)))} />
                  <button type="button" onClick={() => setSpecRows((l) => l.filter((x) => x.id !== r.id))} aria-label={`Hapus baris ${i + 1}`} className="h-12 rounded-[2px] px-3 text-[13px] font-medium text-text-muted transition-colors hover:bg-brand-soft hover:text-text">
                    Hapus
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => addRow()} disabled={specRows.length >= SPEC_MAX} className="h-10 rounded-[2px] border border-border-strong px-4 text-[13px] font-medium transition-colors hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50">
              Tambah baris
            </button>
            <span className="text-[13px] text-text-muted">atau isi cepat:</span>
            {QUICK.filter((q) => !specRows.some((r) => r.k.toLowerCase() === q.toLowerCase())).map((q) => (
              <button key={q} type="button" onClick={() => addRow(q)} disabled={specRows.length >= SPEC_MAX} className="h-9 rounded-full bg-brand-soft px-3.5 text-[13px] font-medium text-brand transition-colors hover:bg-brand-soft/70 disabled:cursor-not-allowed disabled:opacity-50">
                {q}
              </button>
            ))}
            <span className="ml-auto text-[12px] tabular-nums text-text-muted">{specRows.length} dari {SPEC_MAX}</span>
          </div>
          {errs.specs && (
            <p id={fid("specs")} role="alert" tabIndex={-1} className="text-[13px] font-medium text-text">
              {errs.specs}
            </p>
          )}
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

        <Section title="Pengambilan" desc="Dipakai pembeli yang memilih ambil sendiri. Terisi dari alamat usaha di profilmu dan bisa diubah.">
          <Field label="Alamat pengambilan" error={errs.pickup} hint="Kosongkan bila pembeli diberi tahu alamatnya setelah membayar." htmlFor={fid("pickup")}>
            <input id={fid("pickup")} className={inputBox} value={pickup} maxLength={200} onChange={(e) => setPickupEdit(e.target.value)} placeholder="Jalan, nomor, kota" />
          </Field>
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

      <aside aria-label="Tampilan di daftar produk" className="hidden xl:sticky xl:top-[96px] xl:block">
        <div className="rounded-[2px] border border-border bg-panel p-5">
          <h2 className="font-display text-[22px] tracking-[-0.02em]">Tampilan di daftar produk</h2>
          <p className="mt-1 mb-5 text-[13px] leading-5 text-text-muted">Begini kartu produkmu tampil di halaman Produk. Geser foto dan atur zoom sampai pas.</p>
          {kartu}
        </div>
      </aside>
      </div>
    </PabrikPage>
  );
}

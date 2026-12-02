"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import Image from "next/image";
import { type Dispatch, type SetStateAction, useId, useState } from "react";
import { CLOUD } from "../../lib/cloud/config";
import { GALLERY_LABEL_MAX, GALLERY_MAX } from "../../lib/domain/commerce";
import { inputBox } from "../../components/ui/styles";
import { uploadMediaImage } from "../../lib/supabase-storage";

export type GaleriRow = { id: number; label: string; src: string };

const QUICK = ["Tampak depan", "Detail jahitan", "Ukuran", "Bahan", "Kemasan"];

/**
 * Editor galeri foto tambahan produk, mengikuti cara kerja baris spesifikasi: tiap baris = satu foto dengan namanya
 * (mis. Detail jahitan). Foto utama tetap dipilih di atas; di sini foto pendamping yang tampil di bawah foto utama.
 */
export default function GaleriEditor({
  rows,
  onChange,
  error,
}: {
  rows: GaleriRow[];
  /** setState dari induk: unggahan bisa selesai bersamaan, jadi perubahan memakai bentuk fungsi */
  onChange: Dispatch<SetStateAction<GaleriRow[]>>;
  error?: string;
}) {
  const id = useId();
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const full = rows.length >= GALLERY_MAX;

  const add = (label = "") => {
    if (full) return;
    onChange((cur) => (cur.length >= GALLERY_MAX ? cur : [...cur, { id: cur.reduce((m, x) => Math.max(m, x.id), -1) + 1, label, src: "" }]));
  };
  const set = (rid: number, patch: Partial<GaleriRow>) => onChange((cur) => cur.map((r) => (r.id === rid ? { ...r, ...patch } : r)));

  const upload = async (rid: number, file: File | undefined) => {
    if (!file) return;
    setBusy(rid);
    setMsg("");
    const res = await uploadMediaImage(file, "products", { maxMb: 5, localFallback: "data-url", maxLocalKb: 700 });
    setBusy(null);
    if (!res.ok) return setMsg(res.error);
    if (CLOUD && res.via !== "supabase") return setMsg("Foto belum bisa tersimpan di penyimpanan online. Periksa koneksi lalu coba lagi.");
    set(rid, { src: res.url });
  };

  return (
    <div className="flex flex-col gap-4">
      {rows.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label="Foto galeri">
          {rows.map((r, i) => (
            <li key={r.id} className="grid grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-3 rounded-[2px] border border-border bg-card p-3">
              <label
                className={`relative grid h-[72px] w-[96px] cursor-pointer place-items-center overflow-hidden rounded-[2px] ${r.src ? "bg-inverse" : "border border-dashed border-border-strong bg-brand-soft/50 text-brand"} has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand`}
              >
                {r.src ? (
                  <Image src={r.src} alt={`Foto ${i + 1}: ${r.label || "belum diberi nama"}`} fill sizes="96px" unoptimized className="object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-[11px] font-medium">
                    <ImagePlus aria-hidden="true" className="size-5" strokeWidth={1.7} />
                    {busy === r.id ? "Mengunggah" : "Pilih foto"}
                  </span>
                )}
                <input type="file" accept="image/*" className="sr-only" disabled={busy === r.id} aria-label={`Pilih foto untuk baris ${i + 1}`} onChange={(e) => (upload(r.id, e.target.files?.[0]), (e.target.value = ""))} />
              </label>
              <div className="flex min-w-0 flex-col gap-1.5">
                <input
                  aria-label={`Nama foto ${i + 1}`}
                  className={inputBox}
                  placeholder="Nama foto, mis. Detail jahitan"
                  maxLength={GALLERY_LABEL_MAX}
                  value={r.label}
                  onChange={(e) => set(r.id, { label: e.target.value })}
                />
                {r.src && (
                  <label className="w-fit cursor-pointer text-[12px] font-medium text-brand underline underline-offset-4 hover:text-brand-hover has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">
                    {busy === r.id ? "Mengunggah..." : "Ganti foto"}
                    <input type="file" accept="image/*" className="sr-only" disabled={busy === r.id} onChange={(e) => (upload(r.id, e.target.files?.[0]), (e.target.value = ""))} />
                  </label>
                )}
              </div>
              <button type="button" onClick={() => onChange((cur) => cur.filter((x) => x.id !== r.id))} aria-label={`Hapus foto ${i + 1}`} className="grid size-10 place-items-center rounded-[2px] text-text-muted transition-colors hover:bg-brand-soft hover:text-text">
                <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.8} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => add()} disabled={full} className="h-10 rounded-[2px] border border-border-strong px-4 text-[13px] font-medium transition-colors hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50">
          Tambah foto
        </button>
        <span className="text-[13px] text-text-muted">atau isi cepat:</span>
        {QUICK.filter((q) => !rows.some((r) => r.label.toLowerCase() === q.toLowerCase())).map((q) => (
          <button key={q} type="button" onClick={() => add(q)} disabled={full} className="h-9 rounded-full bg-brand-soft px-3.5 text-[13px] font-medium text-brand transition-colors hover:bg-brand-soft/70 disabled:cursor-not-allowed disabled:opacity-50">
            {q}
          </button>
        ))}
        <span className="ml-auto text-[12px] tabular-nums text-text-muted">
          {rows.length} dari {GALLERY_MAX}
        </span>
      </div>
      <p id={`${id}-err`} role="alert" className="min-h-4 text-[13px] font-medium leading-4 text-text">
        {error || msg}
      </p>
    </div>
  );
}

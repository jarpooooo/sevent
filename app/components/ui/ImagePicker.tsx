"use client";

import { ImagePlus } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { isUnoptimizedImg, media } from "../../lib/media";
import { type MediaFolder, uploadMediaImage } from "../../lib/supabase-storage";

/** Foto contoh khusus produk olahan UMKM. */
export const PRODUCT_PRESETS = [
  media("produk/tote-denim.webp"),
  media("produk/pouch-patchwork.webp"),
  media("produk/keset-majun.webp"),
  media("lapangan/tas-kriya.webp"),
];

/** Foto contoh khusus kegiatan workshop UMKM. */
export const WORKSHOP_PRESETS = [
  media("workshop/ws-tote-denim.webp"),
  media("workshop/ws-patchwork-dasar.webp"),
  media("workshop/ws-majun-kerajinan.webp"),
  media("lapangan/karya-perca.webp"),
];

/** Foto contoh bawaan yang bisa dipilih tanpa mengunggah. */
export const IMAGE_PRESETS = PRODUCT_PRESETS;
const MAX_KB = 900; // batas data URL bila jatuh kembali ke data URL di Firestore

/** Pilih foto contoh atau unggah gambar sendiri (Supabase Storage dengan fallback data URL lokal). */
export default function ImagePicker({
  label,
  value,
  onChange,
  onError,
  folder = "products",
  presets = IMAGE_PRESETS,
}: {
  label: string;
  value: string;
  onChange: (src: string) => void;
  onError: (msg: string) => void;
  folder?: MediaFolder;
  presets?: string[];
}) {
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    onError("Mengunggah gambar...");
    const res = await uploadMediaImage(file, folder, { maxMb: 5, localFallback: "data-url", maxLocalKb: MAX_KB });
    setUploading(false);
    if (!res.ok) return onError(res.error);
    if (res.via !== "supabase") return onError("Foto belum bisa tersimpan di penyimpanan online. Periksa koneksi lalu coba lagi.");
    onChange(res.url);
    onError(res.via === "supabase" ? "Foto tersimpan di Supabase Storage." : "");
  };

  return (
    <fieldset>
      <legend className="text-[14px] font-medium">{label}</legend>
      <div className="mt-2 flex flex-wrap items-center gap-2.5">
        {[...presets, ...(value && !presets.includes(value) ? [value] : [])].map((src, i) => (
          <button
            key={src || i}
            type="button"
            aria-pressed={value === src}
            aria-label={src.startsWith("data:") || src.startsWith("http") ? "Gambar unggahanmu" : `Gambar contoh ${i + 1}`}
            onClick={() => onChange(src)}
            className={`relative h-16 w-24 overflow-hidden rounded-[2px] ${value === src ? "outline outline-2 outline-offset-2 outline-brand" : "opacity-80 hover:opacity-100"}`}
          >
            <Image src={src} alt="" fill sizes="96px" unoptimized={isUnoptimizedImg(src)} className="object-cover" />
          </button>
        ))}
        <label className="inline-flex h-16 cursor-pointer items-center gap-1.5 rounded-[2px] border border-dashed border-border-strong px-4 text-[13px] font-medium text-brand hover:bg-brand-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">
          <ImagePlus aria-hidden="true" className="size-4" strokeWidth={1.9} />
          {uploading ? "Mengunggah..." : "Unggah gambar"}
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
  );
}

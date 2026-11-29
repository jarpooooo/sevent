"use client";

import { ImagePlus } from "lucide-react";
import Image from "next/image";

/** Foto contoh yang bisa dipilih tanpa mengunggah (workshop dan produk UMKM). */
export const IMAGE_PRESETS = ["/images/umkm.webp", "/images/stage-1.webp", "/images/handoff.webp", "/images/stage-2.webp"];
const MAX_KB = 900; // data URL disimpan di localStorage; batasi supaya kuota browser tidak habis

/** Pilih foto contoh atau unggah gambar sendiri (disimpan sebagai data URL). Galat dilaporkan lewat `onError`. */
export default function ImagePicker({
  label,
  value,
  onChange,
  onError,
}: {
  label: string;
  value: string;
  onChange: (src: string) => void;
  onError: (msg: string) => void;
}) {
  const upload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return onError("Berkas harus gambar (JPG, PNG, atau WebP).");
    if (file.size > MAX_KB * 1024) return onError(`Ukuran gambar maksimal ${MAX_KB} KB.`);
    const r = new FileReader();
    r.onload = () => {
      onChange(String(r.result));
      onError("");
    };
    r.readAsDataURL(file);
  };

  return (
    <fieldset>
      <legend className="text-[14px] font-medium">{label}</legend>
      <div className="mt-2 flex flex-wrap items-center gap-2.5">
        {[...IMAGE_PRESETS, ...(IMAGE_PRESETS.includes(value) ? [] : [value])].map((src, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={value === src}
            aria-label={src.startsWith("data:") ? "Gambar unggahanmu" : `Gambar contoh ${i + 1}`}
            onClick={() => onChange(src)}
            className={`relative h-16 w-24 overflow-hidden rounded-[2px] ${value === src ? "outline outline-2 outline-offset-2 outline-brand" : "opacity-80 hover:opacity-100"}`}
          >
            <Image src={src} alt="" fill sizes="96px" className="object-cover" />
          </button>
        ))}
        <label className="inline-flex h-16 cursor-pointer items-center gap-1.5 rounded-[2px] border border-dashed border-border-strong px-4 text-[13px] font-medium text-brand hover:bg-brand-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">
          <ImagePlus aria-hidden="true" className="size-4" strokeWidth={1.9} />
          Unggah gambar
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

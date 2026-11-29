"use client";

import { useId } from "react";
import { inputBox, panel } from "../../components/ui/styles";
import { COMMISSION_RATE } from "../../lib/domain/pricing";
import { rupiah } from "../../lib/format";

export type Kanal = {
  /** harga tetap per kg */
  harga: string;
};

export const KANAL_AWAL: Kanal = { harga: "Rp12.000" };

const num = (s: string) => Number(s.replace(/\D/g, "")) || 0;

/** Pesan galat per isian. Kosong berarti siap dikirim. */
export function kanalErrors(k: Kanal): Partial<Record<"harga", string>> {
  return num(k.harga) <= 0 ? { harga: "Isi harga per kg." } : {};
}

/** Teks ringkas untuk daftar lot dan pratinjau. */
export const kanalLabel = () => "Regional, tetap";
export const kanalHarga = (k: Kanal) => `${k.harga} / kg`;

/**
 * Kanal jual: harga tetap regional, terlihat UMKM dalam radius 50 km dari pabrik.
 * Angka hanya contoh demo atau isian pabrik; tidak ada harga pasar bawaan.
 */
export default function KanalJual({ k, onChange, errors }: { k: Kanal; onChange: (n: Kanal) => void; errors: ReturnType<typeof kanalErrors> }) {
  const id = useId();
  const harga = num(k.harga);

  return (
    <section aria-label="Kanal jual" className={`${panel} flex flex-col gap-5 p-[25px]`}>
      <div className="flex flex-col gap-1">
        <h2 className="text-[18px] font-medium">Harga tetap regional</h2>
        <p className="text-[13px] text-text-muted">Satu harga per kg. Terlihat UMKM dalam radius 50 km dari pabrik. Angka contoh demo.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-harga`} className="text-[12px] font-medium text-text-muted">
          Harga per kg
        </label>
        <input id={`${id}-harga`} className={`${inputBox} sm:max-w-[260px]`} inputMode="numeric" value={k.harga} onChange={(e) => onChange({ ...k, harga: e.target.value })} aria-invalid={!!errors.harga} />
        {errors.harga ? (
          <p role="alert" className="text-[13px] text-text-soft">
            {errors.harga}
          </p>
        ) : (
          <p className="text-[13px] text-text-muted">
            Hasil bersih untukmu sekitar <span className="font-medium text-text">{rupiah(Math.round(harga * (1 - COMMISSION_RATE)))}</span> per kg, setelah komisi 2% yang ditanggung pabrik.
          </p>
        )}
      </div>
    </section>
  );
}

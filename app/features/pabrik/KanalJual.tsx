"use client";

import { Handshake, MapPin } from "lucide-react";
import { useId } from "react";
import { inputBox, panel } from "../../components/ui/styles";
import { MARKETPLACE_CUT_RATE } from "../../lib/domain/pricing";
import { rupiah } from "../../lib/format";

export type Kanal = {
  /** harga tetap per kg (hanya untuk Grade A dan B) */
  harga: string;
};

export const KANAL_AWAL: Kanal = { harga: "Rp12.000" };

const num = (s: string) => Number(s.replace(/\D/g, "")) || 0;

/** Pesan galat per isian. Material Connect (Grade C, D, dan E) selalu Rp0 tanpa input harga. */
export function kanalErrors(k: Kanal, connect = false): Partial<Record<"harga", string>> {
  if (connect) return {};
  const e: Partial<Record<"harga", string>> = {};
  if (num(k.harga) <= 0) e.harga = "Isi harga per kg untuk lot Grade A atau B.";
  return e;
}

/** Teks ringkas untuk daftar lot dan pratinjau. */
export const kanalLabel = (connect = false) => (connect ? "Material Connect" : "Regional, tetap");
export const kanalHarga = (k: Kanal, connect = false) => (connect ? "Gratis (Rp0)" : `${k.harga} / kg`);

/**
 * Pengaturan harga dan jalur distribusi:
 * - Grade A & B masuk ke Harga tetap regional (berbayar, potongan marketplace 2% dari penjualan pabrik).
 * - Grade C, D, dan E serta Mixed Textile Scraps otomatis masuk ke Material Connect (Rp0 gratis, tanpa potongan marketplace, diantar pabrik).
 */
export default function KanalJual({
  k,
  connect,
  onChange,
  errors,
}: {
  k: Kanal;
  connect: boolean;
  onChange: (n: Kanal) => void;
  errors: ReturnType<typeof kanalErrors>;
}) {
  const id = useId();
  const harga = num(k.harga);

  return (
    <section aria-label="Harga dan jalur distribusi" className={`${panel} flex flex-col gap-5 p-[25px]`}>
      <div className="flex flex-col gap-1">
        <h2 className="text-[18px] font-medium">Harga dan jalur distribusi</h2>
        <p className="text-[13px] text-text-muted">
          Jalur distribusi ditentukan otomatis dari kategori dan grade lot. Angka contoh demo.
        </p>
      </div>

      <div
        className={`flex items-start gap-3 rounded-[2px] border p-4 ${
          connect ? "border-accent/60 bg-accent/15 text-text" : "border-brand bg-brand text-on-dark"
        }`}
      >
        {connect ? (
          <Handshake aria-hidden="true" className="mt-0.5 size-[18px] shrink-0 text-text" strokeWidth={1.8} />
        ) : (
          <MapPin aria-hidden="true" className="mt-0.5 size-[18px] shrink-0" strokeWidth={1.8} />
        )}
        <div className="flex flex-col gap-1">
          <span className="text-[15px] font-medium">
            {connect ? "Material Connect (Gratis Rp0)" : "Harga tetap regional"}
          </span>
          <span className={`text-[13px] leading-5 ${connect ? "text-text-soft" : "text-on-dark-muted"}`}>
            {connect
              ? "Lot Grade C, D, dan E serta potongan campuran disalurkan gratis (Rp0) langsung ke jaringan UMKM pengolah. Tanpa pembayaran, tanpa potongan marketplace 2%, tanpa pencatatan omzet, dan diantar pabrik."
              : "Satu harga tetap per kg. Terlihat UMKM dalam radius 50 km dari pabrik dan bisa dibeli sebagian sesuai MOQ."}
          </span>
        </div>
      </div>

      {connect ? (
        <dl className="grid gap-3 rounded-[2px] border border-line bg-card p-4 text-[13px] sm:grid-cols-3">
          <div>
            <dt className="text-text-muted">Harga material</dt>
            <dd className="mt-0.5 font-medium text-brand">Rp0 (Gratis)</dd>
          </div>
          <div>
            <dt className="text-text-muted">Potongan marketplace</dt>
            <dd className="mt-0.5 font-medium text-text">Rp0 (Tanpa potongan)</dd>
          </div>
          <div>
            <dt className="text-text-muted">Biaya kirim</dt>
            <dd className="mt-0.5 font-medium text-text">Ditanggung pabrik</dd>
          </div>
        </dl>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-harga`} className="text-[12px] font-medium text-text-muted">
            Harga tetap per kg
          </label>
          <input
            id={`${id}-harga`}
            className={`${inputBox} sm:max-w-[260px]`}
            inputMode="numeric"
            value={k.harga}
            onChange={(e) => onChange({ harga: e.target.value })}
            aria-invalid={!!errors.harga}
          />
          {errors.harga ? (
            <p role="alert" className="text-[13px] text-text-soft">
              {errors.harga}
            </p>
          ) : (
            <p className="text-[13px] text-text-muted">
              Hasil bersih untukmu sekitar{" "}
              <span className="font-medium text-text">{rupiah(Math.round(harga * (1 - MARKETPLACE_CUT_RATE)))}</span> per kg,
              setelah potongan marketplace 2% yang ditanggung pabrik.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

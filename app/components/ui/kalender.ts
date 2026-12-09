import type { MouseEvent } from "react";

/**
 * Isian tanggal membuka kalender saat diklik di mana saja, bukan hanya di ikon kalender.
 * `showPicker` bisa menolak (browser lama, isian dikunci), jadi galatnya diabaikan dan perilaku bawaan tetap jalan.
 */
export const bukaKalender = (e: MouseEvent<HTMLInputElement>) => {
  const el = e.currentTarget;
  if (el.disabled || el.readOnly) return;
  try {
    el.showPicker();
  } catch {
    /* tidak didukung: ikon kalender tetap bisa dipakai */
  }
};

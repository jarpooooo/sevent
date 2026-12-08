"use client";

import { useState } from "react";
import { type PayKind, payWithMidtrans } from "../../lib/midtrans";

/** Tombol bayar lewat Midtrans Snap. Status tagihan diubah server; tombol ini hanya membuka jendela bayar dan menampilkan hasilnya. */
export default function MidtransButton({ kind, id, disabled, onSuccess }: { kind: PayKind; id: string; disabled?: boolean; onSuccess: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const go = async () => {
    setBusy(true);
    setMsg("");
    try {
      const r = await payWithMidtrans(kind, id);
      if (r === "success") onSuccess();
      else if (r === "pending") setMsg("Menunggu pembayaranmu selesai. Status berubah sendiri begitu dana masuk.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Pembayaran gagal dimulai. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={go}
        disabled={busy || disabled}
        className="h-12 w-fit rounded-[2px] bg-brand px-7 text-[15px] font-medium text-surface transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-thumb-empty disabled:text-text-soft"
      >
        {busy ? "Membuka pembayaran" : "Bayar sekarang"}
      </button>
      <p role="status" className="min-h-4 text-[13px] text-text-soft">
        {msg}
      </p>
    </div>
  );
}

"use client";

import { Download, Printer } from "lucide-react";
import { type RefObject, useState } from "react";

/**
 * Cetak lewat dialog browser, atau unduh PDF dari satu elemen lembar dokumen (html2canvas + jsPDF, seperti
 * pratinjau dokumen pabrik). Lembar yang lebih tinggi dari satu halaman dipecah ke beberapa halaman.
 */
export function PrintActions({
  sheet,
  fileName,
  format = "a4",
  align = "end",
}: {
  sheet: RefObject<HTMLElement | null>;
  fileName: string;
  format?: "a4" | "a5";
  align?: "start" | "end";
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const download = async () => {
    if (!sheet.current) return;
    setBusy(true);
    setErr("");
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
      const canvas = await html2canvas(sheet.current, { scale: 2, backgroundColor: "#ffffff" });
      const pdf = new jsPDF({ unit: "mm", format });
      const m = 8;
      const pw = pdf.internal.pageSize.getWidth() - m * 2;
      const ph = pdf.internal.pageSize.getHeight() - m * 2;
      const h = (canvas.height * pw) / canvas.width;
      const img = canvas.toDataURL("image/png");
      // geser gambar yang sama ke atas per halaman
      for (let y = 0; y < h; y += ph) {
        if (y > 0) pdf.addPage();
        pdf.addImage(img, "PNG", m, m - y, pw, h);
      }
      pdf.save(fileName);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "PDF gagal dibuat.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`flex flex-col items-start gap-1.5 print:hidden ${align === "end" ? "sm:items-end" : ""}`}>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex h-11 items-center gap-2 rounded-[2px] border border-border-strong px-4 text-[14px] font-medium transition-colors hover:bg-brand-soft"
        >
          <Printer aria-hidden="true" className="size-4" strokeWidth={1.9} />
          Cetak
        </button>
        <button
          type="button"
          onClick={download}
          disabled={busy}
          className="flex h-11 items-center gap-2 rounded-[2px] bg-brand px-4 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover disabled:opacity-70"
        >
          <Download aria-hidden="true" className="size-4" strokeWidth={1.9} />
          {busy ? "Menyiapkan PDF..." : "Unduh PDF"}
        </button>
      </div>
      {err && (
        <p role="alert" className="text-[12px] text-text-soft">
          {err}
        </p>
      )}
    </div>
  );
}

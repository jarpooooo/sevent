"use client";

/**
 * PDF dari halaman dokumen hasil docx-preview: tiap halaman difoto (html2canvas) lalu disusun ulang
 * dengan ukuran halaman yang sama (jsPDF). Teks di PDF berupa gambar, tidak bisa diseleksi.
 */
export async function pagesToPdf(pages: HTMLElement[], fileName: string) {
  if (!pages.length) throw new Error("Halaman dokumen tidak ditemukan.");
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  let pdf: InstanceType<typeof jsPDF> | null = null;
  for (const page of pages) {
    const r = page.getBoundingClientRect();
    const w = r.width * 0.75; // px ke pt
    const h = r.height * 0.75;
    const canvas = await html2canvas(page, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
    const img = canvas.toDataURL("image/jpeg", 0.92);
    const orient = w > h ? "l" : "p";
    if (!pdf) pdf = new jsPDF({ unit: "pt", format: [w, h], orientation: orient });
    else pdf.addPage([w, h], orient);
    pdf.addImage(img, "JPEG", 0, 0, w, h);
  }
  pdf!.save(fileName);
}

/** Tampilkan .docx di wadah tersembunyi, buat PDF-nya, lalu bersihkan. Dipakai tombol unduh tanpa membuka pratinjau. */
export async function docxToPdf(blob: Blob, fileName: string) {
  const host = document.createElement("div");
  // di luar layar tapi tetap ter-layout, supaya ukuran halaman terbaca
  host.style.cssText = "position:fixed;left:-20000px;top:0;";
  host.setAttribute("aria-hidden", "true");
  document.body.appendChild(host);
  try {
    const { renderAsync } = await import("docx-preview");
    await renderAsync(blob, host, undefined, {
      className: "docx",
      inWrapper: true,
      breakPages: true,
      ignoreLastRenderedPageBreak: true,
      useBase64URL: true,
    });
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    await pagesToPdf(Array.from(host.querySelectorAll<HTMLElement>("section.docx")), fileName);
  } finally {
    host.remove();
  }
}

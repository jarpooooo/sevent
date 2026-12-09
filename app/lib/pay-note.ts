/** Kalimat penutup halaman yang menyebut pembayaran. Mode uji Midtrans (sandbox) mengingatkan bahwa uangnya tiruan. */
export const PAY_NOTE =
  process.env.NEXT_PUBLIC_MIDTRANS_PRODUCTION === "true"
    ? "Pembayaran diproses Midtrans."
    : "Pembayaran lewat Midtrans mode uji: tidak ada uang sungguhan yang bergerak.";

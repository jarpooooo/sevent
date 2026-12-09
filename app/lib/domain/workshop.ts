/**
 * Workshop offline dari UMKM: aturan murni (tanpa React, tanpa I/O), dipakai UI dan store.
 * Store memanggil `bookingBlock` lagi sebelum menulis tiket, jadi tombol yang dilewati tetap ditolak.
 */

export type WorkshopStatus = "buka" | "tutup";

export type Workshop = {
  id: string;
  /** pemilik: uid UMKM */
  ownerId: string;
  /** nama penyelenggara (nama usaha UMKM) */
  organizer: string;
  title: string;
  description: string;
  /** alamat gambar: berkas di /public atau data URL hasil unggah */
  image: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM */
  start: string;
  end: string;
  venue: string;
  address: string;
  quota: number;
  /** rupiah per tiket; 0 = gratis */
  price: number;
  status: WorkshopStatus;
  createdAt: string;
  /** jumlah kursi terpakai (mode Firebase: penghitung publik, karena pembeli hanya bisa membaca tiketnya sendiri) */
  sold?: number;
};

/** "menunggu" = tiket berbayar yang belum dibayar ke virtual account; kursinya sudah ditahan. */
export type TicketStatus = "menunggu" | "terdaftar" | "lunas" | "dikonfirmasi" | "dibatalkan";

export type WorkshopTicket = {
  /** kode receipt, mis. WS-20261129-K7QX */
  code: string;
  workshopId: string;
  userId: string;
  /** pemilik workshop (disalin dari workshop supaya penyelenggara bisa membaca tiket pesertanya) */
  ownerId?: string;
  name: string;
  email: string;
  /** satu tiket per peserta per workshop */
  qty: 1;
  /** nominal yang dibayar (rupiah); 0 untuk workshop gratis */
  amount: number;
  note: string;
  status: TicketStatus;
  createdAt: string;
  /** cara bayar dan referensi dari Midtrans, diisi server saat pembayaran lunas */
  payMethod?: string;
  payRef?: string;
  paidAt?: string;
  /** batas bayar (ms sejak epoch) untuk tiket berbayar yang menunggu; lewat batas, tiket dibatalkan */
  expiresMs?: number;
};

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  menunggu: "Menunggu pembayaran",
  terdaftar: "Terdaftar",
  lunas: "Lunas",
  dikonfirmasi: "Hadir, dikonfirmasi",
  dibatalkan: "Dibatalkan",
};

/** Tiket yang memakai kuota: semua kecuali yang dibatalkan. */
export const activeTickets = (tickets: WorkshopTicket[], workshopId: string) =>
  tickets.filter((t) => t.workshopId === workshopId && t.status !== "dibatalkan");

export const seatsLeft = (w: Workshop, tickets: WorkshopTicket[]) =>
  Math.max(0, w.quota - (w.sold ?? activeTickets(tickets, w.id).length));

export const ticketOf = (tickets: WorkshopTicket[], workshopId: string, userId: string) =>
  activeTickets(tickets, workshopId).find((t) => t.userId === userId);

/** Workshop yang tanggalnya sudah lewat tidak bisa dibeli lagi. `today` = YYYY-MM-DD. */
export const isPast = (w: Workshop, today: string) => w.date < today;

export type BookingBlock = "masuk" | "peran" | "verifikasi" | "terdaftar" | "tutup" | "lewat" | "penuh";

export const BLOCK_LABEL: Record<BookingBlock, string> = {
  masuk: "Masuk untuk beli tiket",
  peran: "Khusus akun Pengguna",
  verifikasi: "Verifikasi akun dulu",
  terdaftar: "Sudah terdaftar",
  tutup: "Pendaftaran ditutup",
  lewat: "Workshop sudah lewat",
  penuh: "Kuota penuh",
};

/**
 * Alasan pembelian tiket ditolak, atau null bila boleh.
 * Urutan penting: tiket yang sudah dimiliki tetap terlihat walau workshop kemudian ditutup atau penuh.
 */
export function bookingBlock(
  w: Workshop,
  tickets: WorkshopTicket[],
  user: { id: string; role: string; verified: boolean } | null,
  today: string,
): BookingBlock | null {
  if (!user) return "masuk";
  if (user.role !== "pengguna") return "peran";
  if (ticketOf(tickets, w.id, user.id)) return "terdaftar";
  if (!user.verified) return "verifikasi";
  if (w.status !== "buka") return "tutup";
  if (isPast(w, today)) return "lewat";
  if (seatsLeft(w, tickets) <= 0) return "penuh";
  return null;
}

/** Kode receipt WS-YYYYMMDD-XXXX; `rand` dapat diganti saat uji. Huruf mirip (0/O, 1/I) dihindari. */
export function ticketCode(at: Date, taken: Set<string>, rand: () => number = Math.random): string {
  const ymd = `${at.getFullYear()}${String(at.getMonth() + 1).padStart(2, "0")}${String(at.getDate()).padStart(2, "0")}`;
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (;;) {
    const tail = Array.from({ length: 4 }, () => abc[Math.floor(rand() * abc.length)]).join("");
    const code = `WS-${ymd}-${tail}`;
    if (!taken.has(code)) return code;
  }
}

/** Galat isian workshop (form UMKM). Objek kosong = valid. */
export function workshopErrors(w: Omit<Workshop, "id" | "ownerId" | "organizer" | "createdAt">) {
  const e: Partial<Record<"title" | "description" | "date" | "time" | "venue" | "address" | "quota" | "price", string>> = {};
  if (w.title.trim().length < 5) e.title = "Judul minimal 5 huruf.";
  if (w.description.trim().length < 20) e.description = "Deskripsi minimal 20 huruf.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w.date)) e.date = "Pilih tanggal.";
  if (!w.start || !w.end) e.time = "Isi jam mulai dan selesai.";
  else if (w.end <= w.start) e.time = "Jam selesai harus setelah jam mulai.";
  if (!w.venue.trim()) e.venue = "Isi nama tempat.";
  if (w.address.trim().length < 10) e.address = "Isi alamat lengkap.";
  if (!Number.isInteger(w.quota) || w.quota < 1) e.quota = "Kuota minimal 1 peserta.";
  if (!Number.isInteger(w.price) || w.price < 0) e.price = "Harga tidak boleh negatif. Isi 0 untuk gratis.";
  return e;
}

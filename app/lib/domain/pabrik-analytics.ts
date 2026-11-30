import type { Category, Grade, Lot, Order, OrderStatus, Unit } from "./types";

/**
 * Kontrak data dan agregasi histogram penjualan pabrik (logika murni, tanpa React & tanpa I/O).
 *
 * Siap untuk backend (REST / Firestore):
 *  - Backend cukup mengembalikan array `PabrikLedgerRecord` (atau hasil `buildWeeklyHistogram` /
 *    `buildDailyHistogram` langsung dari server) tanpa mengubah komponen grafik di klien.
 *  - Hanya lot berbayar (Grade A & B) yang masuk omzet dan potongan marketplace 2%.
 *  - Lot Perca gratis (Grade C, D, E atau Perca campuran) selalu bernilai Rp0, tanpa potongan marketplace,
 *    dan tidak dihitung ke omzet.
 */

export type PabrikSeriesKey = "Sisa potongan" | "Sisa gulungan" | "Kain cacat";

export const PABRIK_SERIES_KEYS: PabrikSeriesKey[] = [
  "Sisa potongan",
  "Sisa gulungan",
  "Kain cacat",
];

export const PABRIK_SERIES_META: Record<
  PabrikSeriesKey,
  { name: string; short: string; color: string; dark: boolean }
> = {
  "Sisa potongan": {
    name: "Sisa potongan (Grade A–B)",
    short: "Sisa potongan",
    color: "#16746a",
    dark: false,
  },
  "Sisa gulungan": {
    name: "Sisa gulungan (Grade A–B)",
    short: "Sisa gulungan",
    color: "#3f7f7a",
    dark: false,
  },
  "Kain cacat": {
    name: "Kain cacat (Grade A–B)",
    short: "Kain cacat",
    color: "#e8a33d",
    dark: true,
  },
};

/** Satu baris buku besar penjualan pabrik, bentuk seragam untuk localStorage maupun respons API backend. */
export type PabrikLedgerRecord = {
  id: string;
  slug: string;
  title: string;
  category: Category;
  grade?: Grade;
  qty: number;
  unit: Unit;
  unitPrice: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  paidAt?: string;
  buyerName?: string;
  /** true jika data contoh demo; false jika pesanan transaksi nyata */
  sample?: boolean;
};

export type HistogramTile = {
  id: string;
  series: PabrikSeriesKey;
  title: string;
  kg: number;
  value: number;
  /** true = sudah dibayar (status 1..3), menunggu konfirmasi terima UMKM */
  pending: boolean;
  /** tautan detail pesanan untuk transaksi nyata */
  href: string;
  sample?: boolean;
};

export type HistogramBucket = {
  key: string;
  label: string;
  full: string;
  startIso: string;
  total: number;
  confirmedTotal: number;
  pendingTotal: number;
  tiles: HistogramTile[];
};

export type HistogramSeries = {
  granularity: "week" | "day";
  buckets: HistogramBucket[];
  maxBucketTotal: number;
  totalValue: number;
  paidOrderCount: number;
  pendingValue: number;
  pendingCount: number;
  marketplaceCut: number;
  factoryNet: number;
  totalKg: number;
  topSeries: { key: PabrikSeriesKey; value: number; sharePct: number } | null;
};

const DAY_MS = 86_400_000;
/** Sama dengan MARKETPLACE_CUT_RATE di pricing.ts; ditulis ulang di sini supaya berkas ini tetap bisa dijalankan sendiri oleh tes. */
const MARKETPLACE_CUT_RATE = 0.02;

const isConnectCategoryOrGrade = (category: Category, grade?: Grade) =>
  category === "Perca campuran" || (grade !== undefined && grade >= "C");

const toSeriesKey = (category: Category): PabrikSeriesKey =>
  category === "Sisa gulungan"
    ? "Sisa gulungan"
    : category === "Kain cacat"
      ? "Kain cacat"
      : "Sisa potongan";

/** Konversi Order (dari localStorage / Firestore) ke PabrikLedgerRecord. Perca gratis dipaksa Rp0. */
export function orderToLedgerRecord(
  o: Order,
  lot?: Pick<Lot, "category" | "grade">,
  sample = false,
): PabrikLedgerRecord {
  const category = lot?.category ?? o.category ?? "Sisa potongan";
  const grade = lot?.grade;
  const connect = isConnectCategoryOrGrade(category, grade);
  const unitPrice = connect ? 0 : Math.max(0, o.price);
  return {
    id: o.id,
    slug: o.slug,
    title: o.title,
    category,
    grade,
    qty: o.qty,
    unit: o.unit,
    unitPrice,
    total: connect ? 0 : o.qty * unitPrice,
    status: o.status,
    createdAt: o.createdAt,
    paidAt: o.paidAt,
    buyerName: o.buyer?.business || o.buyer?.person,
    sample,
  };
}

/** Hanya pesanan berbayar Grade A–B yang sudah dibayar (status >= 1) dan bernilai > 0. */
export function billableRecords(records: PabrikLedgerRecord[]): PabrikLedgerRecord[] {
  return records.filter(
    (r) => r.status >= 1 && r.total > 0 && !isConnectCategoryOrGrade(r.category, r.grade),
  );
}

const shortDate = (d: Date) => d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
const dayShort = (d: Date) => d.toLocaleDateString("id-ID", { weekday: "short" }).replace(/\.$/, "");
const dayFull = (d: Date) =>
  d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric" });

function finalizeSeries(
  granularity: "week" | "day",
  buckets: HistogramBucket[],
): HistogramSeries {
  const allTiles = buckets.flatMap((b) => b.tiles);
  const totalValue = buckets.reduce((n, b) => n + b.total, 0);
  const pendingTiles = allTiles.filter((t) => t.pending);
  const pendingValue = pendingTiles.reduce((n, t) => n + t.value, 0);
  const maxBucketTotal = Math.max(0, ...buckets.map((b) => b.total));
  const marketplaceCut = Math.round(totalValue * MARKETPLACE_CUT_RATE);
  const bySeries = PABRIK_SERIES_KEYS.map((key) => ({
    key,
    value: allTiles.filter((t) => t.series === key).reduce((n, t) => n + t.value, 0),
  }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value);

  const top = bySeries[0]
    ? {
        key: bySeries[0].key,
        value: bySeries[0].value,
        sharePct: totalValue > 0 ? Math.round((bySeries[0].value / totalValue) * 100) : 0,
      }
    : null;

  return {
    granularity,
    buckets,
    maxBucketTotal,
    totalValue,
    paidOrderCount: allTiles.length,
    pendingValue,
    pendingCount: pendingTiles.length,
    marketplaceCut,
    factoryNet: totalValue - marketplaceCut,
    totalKg: allTiles.reduce((n, t) => n + t.kg, 0),
    topSeries: top,
  };
}

function makeTile(r: PabrikLedgerRecord): HistogramTile {
  const pending = r.status >= 1 && r.status < 4;
  return {
    id: r.id,
    series: toSeriesKey(r.category),
    title: r.title,
    kg: r.qty,
    value: r.total,
    pending,
    href: r.sample ? "/pesanan-masuk" : `/pesanan-masuk/detail?id=${encodeURIComponent(r.id)}`,
    sample: r.sample,
  };
}

/**
 * Histogram penjualan mingguan (default 8 minggu terakhir, minggu ini paling kanan).
 * Memakai tanggal pembayaran (`paidAt`) atau tanggal dibuat (`createdAt`).
 */
export function buildWeeklyHistogram(
  records: PabrikLedgerRecord[],
  now: Date | number,
  weeks = 8,
): HistogramSeries {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const startMs = end.getTime() - weeks * 7 * DAY_MS;

  const buckets: HistogramBucket[] = Array.from({ length: weeks }, (_, i) => {
    const from = new Date(startMs + i * 7 * DAY_MS + 1);
    const to = new Date(startMs + (i + 1) * 7 * DAY_MS);
    return {
      key: `w-${i}`,
      label: i === weeks - 1 ? "Minggu ini" : shortDate(from),
      full: `${shortDate(from)} s.d. ${shortDate(to)}`,
      startIso: from.toISOString(),
      total: 0,
      confirmedTotal: 0,
      pendingTotal: 0,
      tiles: [],
    };
  });

  for (const r of billableRecords(records)) {
    const ts = new Date(r.paidAt ?? r.createdAt).getTime();
    const idx = Math.floor((ts - startMs) / (7 * DAY_MS));
    if (idx < 0 || idx >= weeks) continue;
    const tile = makeTile(r);
    const b = buckets[idx]!;
    b.tiles.push(tile);
    b.total += tile.value;
    if (tile.pending) b.pendingTotal += tile.value;
    else b.confirmedTotal += tile.value;
  }

  // Ubin menunggu konfirmasi ditaruh di puncak tumpukan, di atas ubin yang sudah terkonfirmasi
  for (const b of buckets) {
    b.tiles.sort((a, c) => Number(c.pending) - Number(a.pending) || c.value - a.value);
  }

  return finalizeSeries("week", buckets);
}

/**
 * Histogram penjualan harian (default 7 hari terakhir, hari ini paling kanan).
 * Dipakai pada halaman Pendapatan pabrik & siap menerima data langsung dari backend.
 */
export function buildDailyHistogram(
  records: PabrikLedgerRecord[],
  now: Date | number,
  days = 7,
): HistogramSeries {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const startMs = end.getTime() - days * DAY_MS;

  const buckets: HistogramBucket[] = Array.from({ length: days }, (_, i) => {
    const day = new Date(startMs + i * DAY_MS + 1);
    return {
      key: `d-${i}`,
      label: i === days - 1 ? "Hari ini" : dayShort(day),
      full: dayFull(day),
      startIso: day.toISOString(),
      total: 0,
      confirmedTotal: 0,
      pendingTotal: 0,
      tiles: [],
    };
  });

  for (const r of billableRecords(records)) {
    const ts = new Date(r.paidAt ?? r.createdAt).getTime();
    const idx = Math.floor((ts - startMs) / DAY_MS);
    if (idx < 0 || idx >= days) continue;
    const tile = makeTile(r);
    const b = buckets[idx]!;
    b.tiles.push(tile);
    b.total += tile.value;
    if (tile.pending) b.pendingTotal += tile.value;
    else b.confirmedTotal += tile.value;
  }

  for (const b of buckets) {
    b.tiles.sort((a, c) => Number(c.pending) - Number(a.pending) || c.value - a.value);
  }

  return finalizeSeries("day", buckets);
}

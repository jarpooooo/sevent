"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { isKawasanBerikat, SEKTOR_LABEL } from "../akun/profil";
import { activeTickets, seatsLeft, type Workshop } from "../../lib/domain/workshop";
import { num, rupiah } from "../../lib/format";
import { adminSetWorkshopStatus, useToday, useTickets, useWorkshops } from "../workshop/store";
import { fmtDate, fmtTime } from "../workshop/ui";
import { ORDER_STEPS } from "../umkm/pesanan/orders";
import { ORDER_STATUS_LABEL, umkmCommission } from "../../lib/domain/commerce";
import { marketplaceCut } from "../../lib/domain/pricing";
import { useProductOrders } from "../produk/store";
import type { Order } from "../../lib/domain/types";
import {
  type Akun, type AdminPengguna, type Pesanan, PG_LABEL, PG_TONE, type PenggunaStatus, setAkunStatus, setPenggunaStatus, setPesananStatus,
  V_LABEL, V_OPTIONS, V_TONE, PG_OPTIONS, WS_OPTIONS, WS_TAHAP, workshopTahap, type Kind, kotaOf, tgl, useAkun, usePenggunaAdmin, usePesanan, vstatus, type VStatus,
} from "./data";
import { StatusPill } from "../../components/ui/table";
import { filterRows, LinkTable, PageHead, StatusSelect, Toolbar } from "./ui";

const Tag = ({ sample }: { sample: boolean }) => (
  <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-[11px] font-normal text-text-muted">{sample ? "contoh demo" : "akun demo"}</span>
);

const VCHIPS: VStatus[] = ["ok", "menunggu", "revisi", "belum"];

/** Daftar UMKM atau pabrik: cari, filter status, urutkan; tiap baris menuju detail. */
export function ListAkun({ kind }: { kind: Kind }) {
  const items = useAkun(kind);
  const [q, setQ] = useState("");
  const [chip, setChip] = useState("semua");
  const [sort, setSort] = useState("baru");
  const umkm = kind === "umkm";

  const rows = useMemo(() => {
    const f = filterRows(
      items,
      q,
      chip,
      (a) => `${a.p.business} ${a.p.person} ${kotaOf(a.p)} ${a.p.provinsi ?? ""} ${a.p.needs?.fabric ?? ""} ${a.p.pabrik?.jenisSisa ?? ""} ${a.id}`,
      (a) => vstatus(a.p),
    );
    return [...f].sort((a, b) => (sort === "nama" ? (a.p.business ?? "").localeCompare(b.p.business ?? "") : String(b.joined).localeCompare(String(a.joined))));
  }, [items, q, chip, sort]);

  const chips = [{ v: "semua", t: "Semua", n: items.length }, ...VCHIPS.map((v) => ({ v, t: V_LABEL[v], n: items.filter((a) => vstatus(a.p) === v).length }))];
  const W = umkm ? "minmax(0,1.5fr) 130px minmax(0,1.1fr) 150px 110px" : "minmax(0,1.5fr) 130px minmax(0,1.3fr) 130px 110px";

  const cell = (a: Akun) => {
    const name = (
      <span className="flex flex-col">
        <span className="font-medium">
          {a.p.business}
          <Tag sample={a.sample} />
        </span>
        <span className="text-[12px] text-text-muted">{a.p.person}</span>
        {a.p.perubahan && vstatus(a.p) === "menunggu" && <span className="text-[12px] font-medium text-text">Data diubah: {a.p.perubahan.fields.join(", ")}</span>}
      </span>
    );
    return umkm
      ? [
          name,
          kotaOf(a.p),
          a.p.needs?.fabric ? `${a.p.needs.fabric}, ${a.p.needs.monthlyKg || "?"} kg/bln` : <span className="text-text-muted">Belum diisi</span>,
          a.p.nib ? "NIB ada" : a.p.docs.length ? `${a.p.docs.length} berkas` : <span className="text-text-muted">Belum ada</span>,
          tgl(a.joined),
        ]
      : [
          name,
          kotaOf(a.p),
          a.p.pabrik?.sektor ? `${SEKTOR_LABEL[a.p.pabrik.sektor].split(",")[0]}${a.p.pabrik.jenisSisa ? `, ${a.p.pabrik.jenisSisa}` : ""}` : <span className="text-text-muted">Belum diisi</span>,
          isKawasanBerikat(a.p.pabrik) ? (
            a.p.pabrik?.nomorIzinKB ? (
              "KB (Terisi)"
            ) : (
              <span className="text-text-muted">KB (Menunggu)</span>
            )
          ) : a.p.pabrik?.nomorIzinKB ? (
            "Non-KB (Terisi)"
          ) : (
            <span className="text-text-muted">Non-KB (Opsional)</span>
          ),
          tgl(a.joined),
        ];
  };

  return (
    <div className="flex flex-col gap-7">
      <PageHead
        title={umkm ? "UMKM" : "Pabrik"}
        desc={umkm ? "Akun penjahit dan pengrajin. Klik baris untuk melihat bukti, atau ubah status verifikasi langsung dari tabel." : "Akun pabrik penjual. Klik baris untuk memeriksa izin dan data usaha, atau ubah status verifikasi langsung dari tabel."}
      />
      <Toolbar
        q={q}
        onQ={setQ}
        chips={chips}
        chip={chip}
        onChip={setChip}
        sort={sort}
        onSort={setSort}
        sorts={[{ v: "baru", t: "Terbaru" }, { v: "nama", t: "Nama A sampai Z" }]}
        shown={rows.length}
        total={items.length}
        label={umkm ? "UMKM, kota, atau kain" : "pabrik, kota, atau jenis sisa"}
      />
      <LinkTable
        label={`Tabel ${kind}`}
        widths={W}
        head={umkm ? ["Usaha", "Kota", "Kebutuhan", "Bukti", "Bergabung"] : ["Pabrik", "Kota", "Kegiatan", "Izin KB", "Bergabung"]}
        rows={rows.map((a) => ({
          id: a.id,
          href: `/admin/${kind}/detail?id=${a.id}`,
          cells: cell(a),
          actions: <StatusSelect label={`Ubah status verifikasi ${a.p.business}`} value={vstatus(a.p)} options={V_OPTIONS} tone={V_TONE[vstatus(a.p)]} onChange={(v) => setAkunStatus(a, v as VStatus)} />,
        }))}
        empty="Tidak ada yang cocok. Ubah kata cari atau filter."
      />
      <p className="text-[12px] text-text-muted">Baris berlabel &quot;contoh demo&quot; adalah data rekaan; status yang kamu ubah tersimpan di browser ini. Pada akun demo, perubahan juga mengirim notifikasi ke akunnya.</p>
    </div>
  );
}

/** Enam tahap pesanan, sama dengan batang di Ringkasan: klik batang membuka daftar ini dengan filter tahap itu. */
const TAHAP = ["Dibuat", "Dibayar", "Disiapkan", "Dikirim", "Diterima", "Selesai"];

type JenisPesanan = "lot" | "produk";
/** Satu baris pesanan yang sudah diseragamkan: pesanan lot (pabrik ke UMKM) atau pesanan produk (UMKM ke pengguna). */
type BarisPesanan = {
  key: string;
  jenis: JenisPesanan;
  id: string;
  judul: string;
  sub: string;
  pembeli: string;
  penjual: string;
  total: number;
  /** nilai yang masuk hitungan (pesanan batal tidak dihitung) */
  dihitung: boolean;
  dibayar: boolean;
  menunggu: boolean;
  komisi: number;
  tahap: string;
  /** kelompok status lintas jenis, untuk filter di tab Semua */
  grup: "menunggu" | "berjalan" | "selesai" | "batal";
  tanggal: string;
  href: string;
  pesanan?: Pesanan;
};

const PRODUK_TAHAP = ["menunggu", "lunas", "dikemas", "dikirim", "diterima", "dibatalkan"] as const;
const TAB_PESANAN = [
  { v: "semua", t: "Semua" },
  { v: "lot", t: "Pabrik ke UMKM" },
  { v: "produk", t: "UMKM ke Pengguna" },
] as const;

/** Kartu ringkasan keuangan di atas pencarian: dihitung dari pesanan pada tab yang sedang dibuka. */
function RingkasanKeuangan({ rows, tab }: { rows: BarisPesanan[]; tab: string }) {
  const hitung = rows.filter((r) => r.dihitung);
  const nilai = hitung.reduce((n, r) => n + r.total, 0);
  const dibayar = hitung.filter((r) => r.dibayar).reduce((n, r) => n + r.total, 0);
  const menunggu = hitung.filter((r) => r.menunggu).reduce((n, r) => n + r.total, 0);
  const komisi = hitung.reduce((n, r) => n + r.komisi, 0);
  const gratis = rows.filter((r) => r.dihitung && r.total === 0).length;
  const komisiHint = tab === "lot" ? "2% dari penjualan pabrik yang sudah dibayar" : tab === "produk" ? "5% dari penjualan UMKM yang sudah dibayar" : "2% penjualan pabrik dan 5% penjualan UMKM, yang sudah dibayar";
  const kartu = [
    { k: "Nilai pesanan", v: rupiah(nilai), h: `${num(hitung.length)} pesanan${gratis ? `, ${num(gratis)} gratis (Rp0)` : ""}, tanpa yang batal` },
    { k: "Sudah dibayar", v: rupiah(dibayar), h: `${num(hitung.filter((r) => r.dibayar).length)} pesanan dibayar` },
    { k: "Menunggu pembayaran", v: rupiah(menunggu), h: `${num(hitung.filter((r) => r.menunggu).length)} pesanan belum dibayar` },
    { k: "Pendapatan platform", v: rupiah(komisi), h: komisiHint },
  ];
  return (
    <section aria-label="Ringkasan keuangan" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {kartu.map((c) => (
        <div key={c.k} className="flex flex-col gap-2 rounded-[2px] border border-line bg-panel p-5">
          <p className="text-[13px] text-text-muted">{c.k}</p>
          <p className="font-display text-[28px] leading-none tabular-nums tracking-[-0.02em]">{c.v}</p>
          <p className="text-[12px] leading-4 text-text-muted">{c.h}</p>
        </div>
      ))}
    </section>
  );
}

export function ListPesanan() {
  const lot = usePesanan();
  const produk = useProductOrders();
  const params = useSearchParams();
  const tabParam = params.get("tab");
  const tahap = params.get("tahap");
  const [tab, setTab] = useState<string>(tabParam === "lot" || tabParam === "produk" ? tabParam : tahap && /^[0-5]$/.test(tahap) ? "lot" : "semua");
  const [q, setQ] = useState("");
  const [chip, setChip] = useState(tahap && /^[0-5]$/.test(tahap) ? tahap : "semua");
  const [sort, setSort] = useState("baru");

  const semua = useMemo<BarisPesanan[]>(() => {
    const a: BarisPesanan[] = lot.map((r) => {
      const { o } = r;
      const total = o.qty * o.price;
      const dibayar = o.status >= 1 && total > 0;
      return {
        key: `lot-${o.id}`, jenis: "lot", id: o.id, judul: o.title, sub: `${num(o.qty)} ${o.unit}${r.sample ? ", contoh demo" : ""}`,
        pembeli: o.buyer ? o.buyer.business || o.buyer.person : "Sari Jahit Rumahan", penjual: "Pabrik",
        total, dihitung: true, dibayar, menunggu: o.status === 0 && total > 0, komisi: dibayar ? marketplaceCut(total) : 0,
        tahap: TAHAP[o.status] ?? "", grup: o.status === 0 ? "menunggu" : o.status === 5 ? "selesai" : "berjalan",
        tanggal: o.createdAt, href: `/admin/pesanan/detail?id=${o.id}`, pesanan: r,
      };
    });
    const b: BarisPesanan[] = produk.map((o) => {
      const batal = o.status === "dibatalkan";
      const dibayar = !batal && o.status !== "menunggu";
      return {
        key: `produk-${o.id}`, jenis: "produk", id: o.id, judul: o.title, sub: `${num(o.qty)} ${o.unit}`,
        pembeli: o.name, penjual: o.seller, total: o.amount, dihitung: !batal, dibayar, menunggu: o.status === "menunggu", komisi: dibayar ? umkmCommission(o.amount) : 0,
        tahap: ORDER_STATUS_LABEL[o.status], grup: batal ? "batal" : o.status === "menunggu" ? "menunggu" : o.status === "diterima" ? "selesai" : "berjalan",
        tanggal: o.createdAt, href: `/admin/pengguna/detail?id=${o.buyerId}`,
      };
    });
    return [...a, ...b];
  }, [lot, produk]);

  const dalamTab = useMemo(() => (tab === "semua" ? semua : semua.filter((r) => r.jenis === tab)), [semua, tab]);

  const pilihTab = (v: string) => {
    setTab(v);
    setChip("semua");
  };

  const rows = useMemo(() => {
    const f = filterRows(
      dalamTab,
      q,
      chip,
      (r) => `${r.id} ${r.judul} ${r.pembeli} ${r.penjual} ${r.tahap}`,
      (r) => (tab === "lot" ? String(r.pesanan?.o.status) : tab === "produk" ? (PRODUK_TAHAP.find((x) => ORDER_STATUS_LABEL[x] === r.tahap) ?? "") : r.grup),
    );
    return [...f].sort((a, b) => (sort === "nilai" ? b.total - a.total : b.tanggal.localeCompare(a.tanggal)));
  }, [dalamTab, q, chip, sort, tab]);

  const chips =
    tab === "lot"
      ? [{ v: "semua", t: "Semua", n: dalamTab.length }, ...TAHAP.map((t, i) => ({ v: String(i), t, n: dalamTab.filter((r) => r.pesanan?.o.status === i).length }))]
      : tab === "produk"
        ? [{ v: "semua", t: "Semua", n: dalamTab.length }, ...PRODUK_TAHAP.map((st) => ({ v: st, t: ORDER_STATUS_LABEL[st], n: dalamTab.filter((r) => r.tahap === ORDER_STATUS_LABEL[st]).length }))]
        : [
            { v: "semua", t: "Semua", n: dalamTab.length },
            ...(["menunggu", "berjalan", "selesai", "batal"] as const).map((g) => ({ v: g, t: { menunggu: "Menunggu bayar", berjalan: "Berjalan", selesai: "Selesai", batal: "Dibatalkan" }[g], n: dalamTab.filter((r) => r.grup === g).length })),
          ];

  const jumlahTab = (v: string) => (v === "semua" ? semua.length : semua.filter((r) => r.jenis === v).length);

  return (
    <div className="flex flex-col gap-7">
      <PageHead title="Pesanan" desc="Pesanan pabrik ke UMKM (lot kain) dan UMKM ke pengguna (produk). Ringkasan keuangan mengikuti tab yang dibuka. Klik baris untuk melihat rincian." />
      <div role="tablist" aria-label="Jenis pesanan" className="flex flex-wrap gap-2">
        {TAB_PESANAN.map((t) => (
          <button
            key={t.v}
            type="button"
            role="tab"
            aria-selected={tab === t.v}
            onClick={() => pilihTab(t.v)}
            className={`rounded-[2px] px-4 py-2.5 text-[14px] font-medium transition-colors ${tab === t.v ? "bg-brand text-on-dark" : "border border-border-strong hover:bg-brand-soft"}`}
          >
            {t.t} <span className="tabular-nums opacity-70">{jumlahTab(t.v)}</span>
          </button>
        ))}
      </div>
      <RingkasanKeuangan rows={dalamTab} tab={tab} />
      <Toolbar
        q={q}
        onQ={setQ}
        chips={chips}
        chip={chip}
        onChip={setChip}
        sort={sort}
        onSort={setSort}
        sorts={[{ v: "baru", t: "Terbaru" }, { v: "nilai", t: "Nilai terbesar" }]}
        shown={rows.length}
        total={dalamTab.length}
        label="nomor pesanan, barang, atau pembeli"
      />
      <LinkTable
        label="Tabel pesanan"
        widths="110px minmax(0,1.3fr) minmax(0,1fr) minmax(0,0.9fr) 130px 110px"
        head={["Pesanan", tab === "semua" ? "Barang dan jenis" : "Barang", "Pembeli", "Penjual", "Total", "Tanggal"]}
        rows={rows.map((r) => ({
          id: r.key,
          href: r.href,
          actions:
            r.pesanan ? (
              <StatusSelect
                label={`Ubah tahap pesanan ${r.id}`}
                value={String(r.pesanan.o.status)}
                tone={r.pesanan.o.status === 0 ? "wait" : r.pesanan.o.status === 5 ? "idle" : "ok"}
                options={ORDER_STEPS(r.pesanan.o.pickup, r.pesanan.o.price === 0).map((st, i) => ({ v: String(i), t: st.t }))}
                onChange={(v) => setPesananStatus(r.pesanan!, Number(v) as Order["status"])}
              />
            ) : (
              <StatusPill tone={r.grup === "menunggu" ? "wait" : r.grup === "batal" ? "idle" : "ok"}>{r.tahap.split(",")[0]}</StatusPill>
            ),
          cells: [
            <span key="i" className="font-medium">
              {r.id}
            </span>,
            <span key="l" className="flex flex-col">
              <span>{r.judul}</span>
              <span className="text-[12px] text-text-muted">
                {r.sub}
                {tab === "semua" ? `, ${r.jenis === "lot" ? "pabrik ke UMKM" : "UMKM ke pengguna"}` : ""}
              </span>
            </span>,
            r.pembeli,
            r.penjual,
            <span key="t" className="tabular-nums">
              {r.total === 0 ? "Gratis" : rupiah(r.total)}
            </span>,
            tgl(r.tanggal),
          ],
        }))}
        empty="Tidak ada pesanan yang cocok. Ubah kata cari atau filter."
      />
    </div>
  );
}

const PG_CHIPS: PenggunaStatus[] = ["aktif", "belum", "ditangguhkan"];

/** Daftar Pengguna (masyarakat umum): pantau akun Google/Email, status verifikasi, tiket workshop, dan belanja produk. */
export function ListPengguna() {
  const items = usePenggunaAdmin();
  const [q, setQ] = useState("");
  const [chip, setChip] = useState("semua");
  const [sort, setSort] = useState("baru");

  const rows = useMemo(() => {
    const k = q.trim().toLowerCase();
    const f = items.filter((u) => {
      const okChip =
        chip === "semua"
          ? true
          : chip === "google"
            ? u.metode === "Google"
            : u.status === chip;
      const hay = `${u.akun.name} ${u.akun.email} ${u.metode} ${u.id}`.toLowerCase();
      return okChip && (!k || hay.includes(k));
    });
    return [...f].sort((a, b) => {
      if (sort === "nama") return a.akun.name.localeCompare(b.akun.name);
      if (sort === "belanja") return b.paidTotal - a.paidTotal;
      if (sort === "transaksi") return b.ticketCount + b.orderCount - (a.ticketCount + a.orderCount);
      return b.akun.createdAt.localeCompare(a.akun.createdAt);
    });
  }, [items, q, chip, sort]);

  const aktifCount = items.filter((u) => u.status === "aktif").length;
  const belumCount = items.filter((u) => u.status === "belum").length;
  const googleCount = items.filter((u) => u.metode === "Google").length;
  const totalBelanja = items.reduce((n, u) => n + u.paidTotal, 0);

  const chips = [
    { v: "semua", t: "Semua", n: items.length },
    ...PG_CHIPS.map((v) => ({ v, t: PG_LABEL[v], n: items.filter((u) => u.status === v).length })),
    { v: "google", t: "Login Google", n: googleCount },
  ];

  const W = "minmax(0,1.6fr) 110px 170px 140px 110px";

  const cell = (u: AdminPengguna) => [
    <span key="n" className="flex flex-col">
      <span className="font-medium">
        {u.akun.name}
        <Tag sample={u.sample} />
      </span>
      <span className="truncate text-[12px] text-text-muted">{u.akun.email}</span>
    </span>,
    <span key="m" className="inline-flex w-fit rounded-full bg-brand-soft/70 px-2.5 py-0.5 text-[12px] font-medium text-text">
      {u.metode}
    </span>,
    <span key="a" className="text-[13px] tabular-nums text-text-soft">
      {u.ticketCount} tiket, {u.orderCount} produk
    </span>,
    <span key="t" className="font-medium tabular-nums">
      {rupiah(u.paidTotal)}
    </span>,
    tgl(u.akun.createdAt),
  ];

  return (
    <div className="flex flex-col gap-7">
      <PageHead
        title="Pengguna"
        desc="Akun masyarakat umum yang mengikuti workshop dan membeli produk UMKM. Klik baris untuk melihat riwayat transaksi, atau ubah status verifikasi dan penangguhan langsung dari tabel."
      />

      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { k: "Total Pengguna", v: num(items.length), d: `${googleCount} masuk lewat Google` },
          { k: "Terverifikasi", v: num(aktifCount), d: "aktif ikut workshop dan belanja" },
          { k: "Belum verifikasi", v: num(belumCount), d: "menunggu konfirmasi email atau admin" },
          { k: "Total belanja hilir", v: rupiah(totalBelanja), d: "tiket workshop dan produk lunas" },
        ].map((m) => (
          <div key={m.k} className="flex flex-col gap-1.5 rounded-[2px] border border-line bg-panel p-5">
            <dt className="text-[12px] text-text-muted">{m.k}</dt>
            <dd className="font-display text-[30px] leading-none tabular-nums tracking-[-0.02em] text-text">{m.v}</dd>
            <dd className="text-[12px] text-text-muted">{m.d}</dd>
          </div>
        ))}
      </dl>

      <Toolbar
        q={q}
        onQ={setQ}
        chips={chips}
        chip={chip}
        onChip={setChip}
        sort={sort}
        onSort={setSort}
        sorts={[
          { v: "baru", t: "Terbaru" },
          { v: "nama", t: "Nama A sampai Z" },
          { v: "belanja", t: "Belanja tertinggi" },
          { v: "transaksi", t: "Aktivitas terbanyak" },
        ]}
        shown={rows.length}
        total={items.length}
        label="nama, email, atau metode masuk"
      />

      <LinkTable
        label="Tabel pengguna"
        widths={W}
        head={["Pengguna", "Metode", "Aktivitas", "Total belanja", "Bergabung"]}
        rows={rows.map((u) => ({
          id: u.id,
          href: `/admin/pengguna/detail?id=${encodeURIComponent(u.id)}`,
          cells: cell(u),
          actions: <StatusSelect label={`Ubah status akun ${u.akun.name}`} value={u.status} options={PG_OPTIONS} tone={PG_TONE[u.status]} onChange={(v) => setPenggunaStatus(u, v as PenggunaStatus)} />,
        }))}
        empty="Tidak ada akun Pengguna yang cocok. Ubah kata cari atau filter."
      />
      <p className="text-[12px] text-text-muted">
        Baris berlabel &quot;contoh demo&quot; terhubung dengan contoh tiket workshop dan pesanan produk; status yang kamu ubah tersimpan di browser ini, dan akun nyata juga menerima notifikasi.
      </p>
    </div>
  );
}

/** Daftar workshop dari semua UMKM: cari, filter status, urutkan; ubah buka atau tutup pendaftaran langsung dari tabel. */
export function ListWorkshop() {
  const items = useWorkshops();
  const tickets = useTickets();
  const today = useToday();
  const tahap = useSearchParams().get("tahap");
  const [q, setQ] = useState("");
  const [chip, setChip] = useState(WS_TAHAP.some((t) => t.v === tahap) ? (tahap as string) : "semua");
  const [sort, setSort] = useState("jadwal");

  const stat = (w: Workshop) => workshopTahap(w, tickets, today);
  const rows = useMemo(() => {
    const f = filterRows(items, q, chip, (w) => `${w.title} ${w.organizer} ${w.venue} ${w.address} ${w.id}`, stat);
    return [...f].sort((a, b) => (sort === "nama" ? a.title.localeCompare(b.title) : sort === "harga" ? b.price - a.price : b.date.localeCompare(a.date)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, tickets, q, chip, sort, today]);

  const chips = [
    { v: "semua", t: "Semua", n: items.length },
    ...WS_TAHAP.map((t) => ({ v: t.v as string, t: t.t, n: items.filter((w) => stat(w) === t.v).length })),
  ];

  return (
    <div className="flex flex-col gap-7">
      <PageHead title="Workshop" desc="Semua workshop dari UMKM. Klik baris untuk melihat peserta dan laporannya, atau buka dan tutup pendaftaran langsung dari tabel. Tahap: Dibuka, Penuh, Ditutup, Selesai." />
      <Toolbar
        q={q}
        onQ={setQ}
        chips={chips}
        chip={chip}
        onChip={setChip}
        sort={sort}
        onSort={setSort}
        sorts={[{ v: "jadwal", t: "Jadwal terbaru" }, { v: "nama", t: "Nama A sampai Z" }, { v: "harga", t: "Harga tertinggi" }]}
        shown={rows.length}
        total={items.length}
        label="workshop, penyelenggara, atau lokasi"
      />
      <LinkTable
        label="Tabel workshop"
        widths="minmax(0,1.6fr) minmax(0,1.2fr) 190px 110px 110px"
        head={["Workshop", "Penyelenggara", "Jadwal", "Kuota", "Harga"]}
        rows={rows.map((w) => ({
          id: w.id,
          href: `/admin/workshop/detail?id=${encodeURIComponent(w.id)}`,
          cells: [
            <span key="t" className="flex flex-col">
              <span className="font-medium">{w.title}</span>
              <span className="text-[12px] text-text-muted">{w.venue}</span>
            </span>,
            w.organizer,
            <span key="j" className="flex flex-col">
              <span>{fmtDate(w.date)}</span>
              <span className="text-[12px] text-text-muted">
                {fmtTime(w)}
                {stat(w) === "lewat" ? ", sudah lewat" : ""}
              </span>
            </span>,
            <span key="k" className="tabular-nums">
              {num(activeTickets(tickets, w.id).length)} dari {num(w.quota)}
              <span className="block text-[12px] text-text-muted">sisa {num(seatsLeft(w, tickets))}</span>
            </span>,
            <span key="h" className="tabular-nums">
              {w.price > 0 ? rupiah(w.price) : "Gratis"}
            </span>,
          ],
          actions: (
            <StatusSelect label={`Ubah pendaftaran ${w.title}`} value={w.status} options={WS_OPTIONS} tone={w.status === "buka" ? "ok" : "idle"} onChange={(v) => adminSetWorkshopStatus(w.id, v as Workshop["status"])} />
          ),
        }))}
        empty="Tidak ada workshop yang cocok. Ubah kata cari atau filter."
      />
    </div>
  );
}

"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { isKawasanBerikat, SEKTOR_LABEL } from "../akun/profil";
import { activeTickets, seatsLeft, type Workshop } from "../../lib/domain/workshop";
import { num, rupiah } from "../../lib/format";
import { adminSetWorkshopStatus, todayISO, useHydrated, useTickets, useWorkshops } from "../workshop/store";
import { fmtDate, fmtTime } from "../workshop/ui";
import { ORDER_STEPS } from "../umkm/pesanan/orders";
import type { Order } from "../../lib/domain/types";
import {
  type Akun, type AdminPengguna, PG_LABEL, PG_TONE, type PenggunaStatus, setAkunStatus, setPenggunaStatus, setPesananStatus,
  V_LABEL, V_OPTIONS, V_TONE, PG_OPTIONS, WS_OPTIONS, type Kind, kotaOf, tgl, useAkun, usePenggunaAdmin, usePesanan, vstatus, type VStatus,
} from "./data";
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
    return [...f].sort((a, b) => (sort === "nama" ? a.p.business.localeCompare(b.p.business) : b.joined.localeCompare(a.joined)));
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

export function ListPesanan() {
  const items = usePesanan();
  const [q, setQ] = useState("");
  const tahap = useSearchParams().get("tahap");
  const [chip, setChip] = useState(tahap && /^[0-5]$/.test(tahap) ? tahap : "semua");
  const [sort, setSort] = useState("baru");

  const rows = useMemo(() => {
    const f = filterRows(
      items,
      q,
      chip,
      ({ o }) => `${o.id} ${o.title} ${o.code} ${o.buyer?.business ?? ""} ${o.buyer?.person ?? ""} ${o.courier ?? ""} ${o.pickup}`,
      ({ o }) => String(o.status),
    );
    return [...f].sort((a, b) => (sort === "nilai" ? b.o.qty * b.o.price - a.o.qty * a.o.price : b.o.createdAt.localeCompare(a.o.createdAt)));
  }, [items, q, chip, sort]);

  const chips = [{ v: "semua", t: "Semua", n: items.length }, ...TAHAP.map((t, i) => ({ v: String(i), t, n: items.filter(({ o }) => o.status === i).length }))];

  return (
    <div className="flex flex-col gap-7">
      <PageHead title="Pesanan" desc="Semua pesanan UMKM. Klik baris untuk melihat tahap, Compliance Lock, konfirmasi kurir, dan dokumen, atau ubah tahap langsung dari tabel." />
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
        total={items.length}
        label="nomor pesanan, lot, atau pembeli"
      />
      <LinkTable
        label="Tabel pesanan"
        widths="110px minmax(0,1.4fr) minmax(0,1fr) 150px 120px 110px"
        head={["Pesanan", "Lot", "Pembeli", "Pengiriman", "Total", "Tanggal"]}
        rows={rows.map((r) => {
          const { o, sample } = r;
          return {
          id: o.id,
          href: `/admin/pesanan/detail?id=${o.id}`,
          actions: (
            <StatusSelect
              label={`Ubah tahap pesanan ${o.id}`}
              value={String(o.status)}
              tone={o.status === 0 ? "wait" : o.status === 5 ? "idle" : "ok"}
              options={ORDER_STEPS(o.pickup).map((st, i) => ({ v: String(i), t: st.t }))}
              onChange={(v) => setPesananStatus(r, Number(v) as Order["status"])}
            />
          ),
          cells: [
            <span key="i" className="font-medium">
              {o.id}
            </span>,
            <span key="l" className="flex flex-col">
              <span>{o.title}</span>
              <span className="text-[12px] text-text-muted">
                {num(o.qty)} {o.unit}
                {sample ? ", contoh demo" : ""}
              </span>
            </span>,
            o.buyer ? o.buyer.business || o.buyer.person : "Sari Jahit Rumahan",
            o.pickup === "ambil" ? "Ambil sendiri" : `Diantar ${o.courier === "J&T" ? "J&T" : (o.courier ?? "JNE")}`,
            <span key="t" className="tabular-nums">
              {rupiah(o.qty * o.price)}
            </span>,
            tgl(o.createdAt),
          ],
        };
        })}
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
  const hydrated = useHydrated();
  const [q, setQ] = useState("");
  const [chip, setChip] = useState("semua");
  const [sort, setSort] = useState("jadwal");
  const today = hydrated ? todayISO() : "";

  const stat = (w: Workshop) => (today && w.date < today ? "lewat" : w.status);
  const rows = useMemo(() => {
    const f = filterRows(items, q, chip, (w) => `${w.title} ${w.organizer} ${w.venue} ${w.address} ${w.id}`, stat);
    return [...f].sort((a, b) => (sort === "nama" ? a.title.localeCompare(b.title) : sort === "harga" ? b.price - a.price : b.date.localeCompare(a.date)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, q, chip, sort, today]);

  const chips = [
    { v: "semua", t: "Semua", n: items.length },
    { v: "buka", t: "Pendaftaran buka", n: items.filter((w) => stat(w) === "buka").length },
    { v: "tutup", t: "Pendaftaran tutup", n: items.filter((w) => stat(w) === "tutup").length },
    { v: "lewat", t: "Sudah lewat", n: items.filter((w) => stat(w) === "lewat").length },
  ];

  return (
    <div className="flex flex-col gap-7">
      <PageHead title="Workshop" desc="Semua workshop dari UMKM. Klik baris untuk melihat peserta dan laporannya, atau buka dan tutup pendaftaran langsung dari tabel." />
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

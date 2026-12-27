import { useCallback, useRef, useState } from "react";
import { useAuth } from "./auth";
import { supabase } from "./supabase";
import { rentangHariIni } from "./waktu";

/* ---------- Tipe ---------- */

export type Akun = { id: string; name: string; kind: string };
export type Kategori = { id: string; name: string; kind: string };

export type Transaksi = {
  id: string;
  type: string; // income | expense | transfer | invest_buy | invest_sell
  amount: number;
  occurred_on: string;
  note: string | null;
  account_name: string;
  to_account_name: string | null;
  category_name: string | null;
  category_id: string | null;
  savings_goal_id: string | null;
  arah_tabungan: "setor" | "tarik" | null;
};

export type TujuanTabungan = {
  id: string;
  title: string;
  target: number | null;
  saldo: number;
};

export type Irisan = { nama: string; total: number };

export type RingkasanBulan = {
  pemasukan: number;
  pengeluaran: number;
  batas: number | null;
  sisa: number | null;
  persenPakai: number; // 0-100
  melebihi: boolean;
};

export type RingkasanInvestasi = {
  nilai: number;
  modal: number;
  terealisasi: number;
  jumlahAset: number;
  jumlahDinilai: number;
  adaPenjualan: boolean;
};

export type KunciKekayaan = "dompet" | "tabungan" | "investasi" | "piutang" | "hutang";

export type BagianKekayaan = {
  kunci: KunciKekayaan;
  label: string;
  nilai: number;
  persen: number; // 0-100, dari jumlah bagian yang bernilai positif
};

export type Kekayaan = { total: number; bagian: BagianKekayaan[] };

export type DataKeuangan = {
  zona: string;
  mataUang: string;
  hariIni: string;
  bulan: string; // "YYYY-MM-01" yang sedang ditampilkan
  bulanIni: string; // "YYYY-MM-01" bulan berjalan
  adaBulanIni: boolean;
  hariKe: number;
  jumlahHari: number;
  akun: Akun[];
  kategori: Kategori[];
  saldoDompet: number;
  saldoTabungan: number;
  totalSaldo: number;
  persenTabungan: number;
  ringkasan: RingkasanBulan;
  transaksi: Transaksi[];
  perKategori: Irisan[];
  harianKeluar: Map<string, number>;
  harianMasuk: Map<string, number>;
  jumlahMasuk: number;
  masukTerbesar: number;
  tujuan: TujuanTabungan[];
  saldoTanpaTujuan: number;
  investasi: RingkasanInvestasi;
  kekayaan: Kekayaan;
  galatTransaksi: boolean;
};

/* ---------- Hitungan murni (sama dengan web) ---------- */

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const keAngka = (v: number | string | null | undefined) =>
  v === null || v === undefined ? null : Number(v);

// Dijumlah dalam sen supaya tidak ada selisih desimal
const sen = (xs: number[]) =>
  xs.reduce((n, x) => n + Math.round(x * 100), 0) / 100;

// "2026-11-01" -> "November 2026"
export function namaBulan(bulan: string) {
  const [y, m] = bulan.split("-").map(Number);
  return `${NAMA_BULAN[m - 1]} ${y}`;
}

// Geser bulan, hasilnya "YYYY-MM-01"
export function geserBulan(bulan: string, n: number) {
  return new Date(
    Date.UTC(Number(bulan.slice(0, 4)), Number(bulan.slice(5, 7)) - 1 + n, 1)
  )
    .toISOString()
    .slice(0, 10);
}

export function jumlahHariBulan(bulan: string) {
  return new Date(
    Date.UTC(Number(bulan.slice(0, 4)), Number(bulan.slice(5, 7)), 0)
  ).getUTCDate();
}

export function hitungKekayaan(masuk: {
  dompet: number;
  tabungan: number;
  investasi: number;
  piutang?: number;
  hutang?: number;
}): Kekayaan {
  const daftar: Omit<BagianKekayaan, "persen">[] = [
    { kunci: "dompet", label: "Saldo Dompet", nilai: masuk.dompet },
    { kunci: "tabungan", label: "Tabungan Cash", nilai: masuk.tabungan },
    {
      kunci: "investasi",
      label: "Investasi (nilai pasar)",
      nilai: masuk.investasi,
    },
  ];
  if (masuk.piutang) {
    daftar.push({ kunci: "piutang", label: "Piutang", nilai: masuk.piutang });
  }
  if (masuk.hutang) {
    daftar.push({ kunci: "hutang", label: "Hutang (pengurang)", nilai: -masuk.hutang });
  }
  const total = sen(daftar.map((b) => b.nilai));
  const positif = daftar.reduce((n, b) => n + Math.max(b.nilai, 0), 0);
  return {
    total,
    bagian: daftar.map((b) => ({
      ...b,
      persen: positif > 0 ? (Math.max(b.nilai, 0) / positif) * 100 : 0,
    })),
  };
}

/* ---------- Hook ---------- */

type BarisTransaksi = {
  id: string;
  type: string;
  amount: number | string;
  occurred_on: string;
  note: string | null;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  savings_goal_id: string | null;
};

// bulanPilihan: "YYYY-MM-01", atau null untuk bulan berjalan
export function useKeuangan(bulanPilihan: string | null) {
  const { session } = useAuth();
  const idUser = session?.user.id;

  const [data, setData] = useState<DataKeuangan | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [menyegarkan, setMenyegarkan] = useState(false);
  const [galat, setGalat] = useState(false);
  const permintaan = useRef(0); // hanya permintaan terbaru yang dipakai

  const muat = useCallback(async () => {
    if (!idUser) return;
    const no = ++permintaan.current;
    try {
      const { data: prefs } = await supabase
        .from("user_preferences")
        .select("timezone, base_currency")
        .eq("user_id", idUser)
        .maybeSingle();

      const zona = prefs?.timezone ?? "Asia/Jakarta";
      const mataUang = prefs?.base_currency ?? "IDR";
      const { hariIni } = rentangHariIni(zona);

      // Hanya bulan berjalan atau sebelumnya; selain itu kembali ke bulan ini
      const bulanIni = `${hariIni.slice(0, 7)}-01`;
      const bulan =
        bulanPilihan && bulanPilihan <= bulanIni ? bulanPilihan : bulanIni;
      const adaBulanIni = bulan === bulanIni;
      const jumlahHari = jumlahHariBulan(bulan);
      // Bulan lampau dihitung penuh; bulan berjalan sampai hari ini
      const hariKe = adaBulanIni ? Number(hariIni.slice(8, 10)) : jumlahHari;
      const bulanDepan = geserBulan(bulan, 1);

      // Akun Tunai dan kategori bawaan dibuat sekali, kalau pengguna belum punya
      const siapkan = await supabase.rpc("siapkan_keuangan_saya");
      if (siapkan.error) {
        console.warn("siapkan_keuangan_saya gagal:", siapkan.error.message);
      }

      const [
        daftarAkun,
        saldo,
        daftarKategori,
        ringkas,
        transaksiDb,
        daftarTujuan,
        daftarPosisi,
        ringkasJual,
        daftarHutang,
        daftarCicilan,
      ] = await Promise.all([
        supabase
          .from("accounts")
          .select("id, name, kind")
          .eq("user_id", idUser)
          .is("archived_at", null)
          .order("created_at"),
        supabase.from("saldo_akun").select("account_id, balance"),
        supabase
          .from("categories")
          .select("id, name, kind")
          .eq("user_id", idUser)
          .is("archived_at", null)
          .order("name"),
        supabase.rpc("ringkasan_keuangan_bulan", { p_bulan: bulan }),
        supabase
          .from("transactions")
          .select(
            "id, type, amount, occurred_on, note, account_id, to_account_id, category_id, savings_goal_id"
          )
          .eq("user_id", idUser)
          .gte("occurred_on", bulan)
          .lt("occurred_on", bulanDepan)
          .order("occurred_on", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("saldo_tujuan_tabungan")
          .select("goal_id, title, target_amount, saldo")
          .order("title"),
        supabase
          .from("portofolio_investasi")
          .select("cost_idr, value_idr")
          .gt("quantity", 0),
        supabase.from("ringkasan_terealisasi").select("realized_pl_idr"),
        supabase.from("debts").select("id, kind, amount").eq("user_id", idUser),
        supabase.from("debt_payments").select("debt_id, amount").eq("user_id", idUser),
      ]);

      // Data inti gagal: tampilkan galat, jangan tampilkan angka kosong yang menyesatkan
      if (
        daftarAkun.error ||
        saldo.error ||
        ringkas.error ||
        daftarKategori.error ||
        daftarHutang.error ||
        daftarCicilan.error
      ) {
        // DEBUG sementara: hapus setelah pindah bulan beres
        console.warn(
          "KEUANGAN galat",
          bulan,
          daftarAkun.error?.message,
          saldo.error?.message,
          ringkas.error?.message,
          daftarKategori.error?.message
        );
        if (no === permintaan.current) setGalat(true);
        return;
      }
      if (no !== permintaan.current) return;

      /* Akun dan saldo */
      const akun = (daftarAkun.data ?? []) as Akun[];
      const akunMap = new Map(akun.map((a) => [a.id, a.name]));
      const saldoPerAkun = new Map<string, number>();
      for (const s of saldo.data ?? []) {
        saldoPerAkun.set(s.account_id, Number(s.balance));
      }
      const akunDompet = akun.find((a) => a.kind !== "savings") ?? akun[0];
      const akunTabungan = akun.find((a) => a.kind === "savings");
      const saldoDompet = akunDompet
        ? (saldoPerAkun.get(akunDompet.id) ?? 0)
        : 0;
      const saldoTabungan = akunTabungan
        ? (saldoPerAkun.get(akunTabungan.id) ?? 0)
        : 0;
      const totalSaldo = saldoDompet + saldoTabungan;
      const persenTabungan =
        totalSaldo > 0 ? Math.round((saldoTabungan / totalSaldo) * 100) : 0;

      /* Tujuan tabungan */
      const tujuan: TujuanTabungan[] = (daftarTujuan.data ?? []).map((g) => ({
        id: String(g.goal_id),
        title: String(g.title),
        target: g.target_amount === null ? null : Number(g.target_amount),
        saldo: Number(g.saldo),
      }));
      const saldoTanpaTujuan =
        saldoTabungan - tujuan.reduce((n, g) => n + g.saldo, 0);

      /* Investasi: hanya aset yang sudah bisa dinilai ikut dihitung */
      const posisi = (daftarPosisi.data ?? []) as {
        cost_idr: number | string;
        value_idr: number | string | null;
      }[];
      const posisiDinilai = posisi.filter((p) => p.value_idr !== null);
      const nilaiInvestasi = sen(posisiDinilai.map((p) => Number(p.value_idr)));
      const modalInvestasi = sen(posisiDinilai.map((p) => Number(p.cost_idr)));
      const barisJual = (ringkasJual.data ?? []) as {
        realized_pl_idr: number | string;
      }[];
      const investasi: RingkasanInvestasi = {
        nilai: nilaiInvestasi,
        modal: modalInvestasi,
        terealisasi: sen(barisJual.map((r) => Number(r.realized_pl_idr))),
        jumlahAset: posisi.length,
        jumlahDinilai: posisiDinilai.length,
        adaPenjualan: barisJual.length > 0,
      };

      /* Sisa hutang dan piutang */
      const sisaDari = (jenis: string) =>
        sen(
          (daftarHutang.data ?? [])
            .filter((d) => d.kind === jenis)
            .map((d) => {
              const dibayar = sen(
                (daftarCicilan.data ?? [])
                  .filter((c) => c.debt_id === d.id)
                  .map((c) => Number(c.amount))
              );
              return Math.max(Number(d.amount) - dibayar, 0);
            })
        );

      /* Ringkasan bulan (fungsi database mengembalikan larik) */
      const kategori = (daftarKategori.data ?? []) as Kategori[];
      const katMap = new Map(kategori.map((k) => [k.id, k.name]));

      const baris = ((ringkas.data ?? [])[0] ?? null) as {
        pemasukan?: number | string;
        pengeluaran?: number | string;
        batas?: number | string | null;
        sisa?: number | string | null;
      } | null;
      const pemasukan = keAngka(baris?.pemasukan) ?? 0;
      const pengeluaran = keAngka(baris?.pengeluaran) ?? 0;
      const batas = keAngka(baris?.batas);
      const sisa = keAngka(baris?.sisa);
      const ringkasan: RingkasanBulan = {
        pemasukan,
        pengeluaran,
        batas,
        sisa,
        persenPakai:
          batas && batas > 0
            ? Math.min(Math.round((pengeluaran / batas) * 100), 100)
            : 0,
        melebihi: sisa !== null && sisa < 0,
      };

      /* Transaksi bulan ini */
      const galatTransaksi = Boolean(transaksiDb.error);
      if (transaksiDb.error) {
        console.warn("transaksi bulan ini gagal:", transaksiDb.error.message);
      }
      const mentah = (transaksiDb.data ?? []) as BarisTransaksi[];

      const transaksi: Transaksi[] = mentah.map((t) => ({
        id: t.id,
        type: t.type,
        amount: Number(t.amount),
        occurred_on: t.occurred_on,
        note: t.note,
        account_name: akunMap.get(t.account_id) ?? "?",
        to_account_name: t.to_account_id
          ? (akunMap.get(t.to_account_id) ?? "?")
          : null,
        category_name: t.category_id
          ? (katMap.get(t.category_id) ?? null)
          : null,
        category_id: t.category_id,
        savings_goal_id: t.savings_goal_id,
        // Transfer dari akun tabungan = tarik; ke akun tabungan = setor
        arah_tabungan:
          t.type === "transfer"
            ? t.account_id === akunTabungan?.id
              ? "tarik"
              : "setor"
            : null,
      }));

      /* Pengeluaran per kategori dan total harian */
      const perKategoriMap = new Map<string, number>();
      const harianKeluar = new Map<string, number>();
      const harianMasuk = new Map<string, number>();
      let jumlahMasuk = 0;
      let masukTerbesar = 0;

      for (const t of mentah) {
        const tgl = t.occurred_on.slice(0, 10);
        const jumlah = Number(t.amount);
        if (t.type === "expense") {
          harianKeluar.set(tgl, (harianKeluar.get(tgl) ?? 0) + jumlah);
          const nama = t.category_id
            ? (katMap.get(t.category_id) ?? "Tanpa kategori")
            : "Tanpa kategori";
          perKategoriMap.set(nama, (perKategoriMap.get(nama) ?? 0) + jumlah);
        } else if (t.type === "income") {
          harianMasuk.set(tgl, (harianMasuk.get(tgl) ?? 0) + jumlah);
          jumlahMasuk += 1;
          if (jumlah > masukTerbesar) masukTerbesar = jumlah;
        }
      }

      const perKategori = [...perKategoriMap.entries()]
        .map(([nama, total]) => ({ nama, total }))
        .sort((a, b) => b.total - a.total);

      setData({
        zona,
        mataUang,
        hariIni,
        bulan,
        bulanIni,
        adaBulanIni,
        hariKe,
        jumlahHari,
        akun,
        kategori,
        saldoDompet,
        saldoTabungan,
        totalSaldo,
        persenTabungan,
        ringkasan,
        transaksi,
        perKategori,
        harianKeluar,
        harianMasuk,
        jumlahMasuk,
        masukTerbesar,
        tujuan,
        saldoTanpaTujuan,
        investasi,
        kekayaan: hitungKekayaan({
          dompet: saldoDompet,
          tabungan: saldoTabungan,
          investasi: nilaiInvestasi,
          piutang: sisaDari("piutang"),
          hutang: sisaDari("hutang"),
        }),
        galatTransaksi,
      });
      setGalat(false);
    } catch (e) {
      console.warn("KEUANGAN catch", e); // DEBUG sementara
      if (no === permintaan.current) setGalat(true);
    } finally {
      if (no === permintaan.current) setMemuat(false);
    }
  }, [idUser, bulanPilihan]);

  const segarkan = useCallback(async () => {
    setMenyegarkan(true);
    await muat();
    setMenyegarkan(false);
  }, [muat]);

  return { data, memuat, menyegarkan, galat, muat, segarkan };
}
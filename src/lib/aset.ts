import { useCallback, useRef, useState } from "react";
import { useAuth } from "./auth";
import { supabase } from "./supabase";

/* ---------- Tipe ---------- */

export type PosisiAset = {
  id: string;
  kelas: string;
  label: string;
  nama: string;
  ticker: string | null;
  mata: string; // currency aset: "IDR" atau "USD"
  satuan: string | null;
  jumlah: number;
  modalAsli: number; // dalam mata uang aset
  modalIdr: number;
  hargaRata: number | null;
  harga: number | null; // harga sekarang (mata uang aset)
  hargaDiperbarui: string | null; // price_updated_at
  nilaiIdr: number | null; // null = belum bisa dinilai
  untungIdr: number | null;
  persenUntung: number | null;
  perubahanHari: number | null; // persen, dari prev_close harga terakhir
  seri: number[]; // harga harian, lama -> baru (untuk grafik mini)
};

export type KelasAset = {
  kelas: string;
  label: string;
  jumlahAset: number;
  modal: number;
  nilai: number;
  untung: number;
  persenUntung: number | null;
  persenAlokasi: number; // 0-100, dari total nilai
};

export type RingkasanAset = {
  nilai: number;
  modal: number;
  untung: number;
  persenUntung: number | null;
  terealisasi: number;
  adaPenjualan: boolean;
  jumlahAset: number;
  jumlahDinilai: number;
};

export type DataAset = {
  ringkasan: RingkasanAset;
  posisi: PosisiAset[];
  kelas: KelasAset[];
  kurs: number | null; // 1 USD dalam rupiah
  kursDiperbarui: string | null; // waktu kurs terakhir diperbarui (ISO)
  snapshot: TitikNilai[];
  transaksi: Record<string, TransaksiAset[]>; // per asset_id, terbaru di atas
  terjual: PosisiTerjual[]; // semua aset yang pernah dijual (qty 0 = sudah habis)
};

// Satu baris view ringkasan_terealisasi: untung/rugi terealisasi per aset
export type PosisiTerjual = {
  id: string;
  kelas: string;
  label: string;
  nama: string;
  ticker: string | null;
  mata: string;
  qty: number; // sisa; 0 berarti sudah habis dijual
  satuan: string | null;
  jumlahJual: number; // berapa kali jual
  hasilIdr: number;
  modalIdr: number; // modal yang dilepas
  plIdr: number;
  terakhir: string | null; // tanggal jual terakhir
};

export type TransaksiAset = {
  id: string;
  sisi: "beli" | "jual";
  jumlah: number;
  harga: number;
  biaya: number;
  mata: string;
  kurs: number | null;
  totalAsli: number;
  totalIdr: number;
  tanggal: string;
  catatan: string | null;
};

export type TitikNilai = { tanggal: string; nilai: number; modal: number };

/* ---------- Hitungan murni ---------- */

export const LABEL_KELAS: Record<string, string> = {
  idx_stock: "Saham Indonesia",
  us_stock: "Saham Luar Negeri",
  mutual_fund: "Reksa Dana",
  bond: "Obligasi / SBN",
  crypto: "Kripto",
  gold: "Emas & Komoditas",
};

export const labelKelas = (k: string) => LABEL_KELAS[k] ?? k;

const keAngka = (v: number | string | null | undefined) =>
  v === null || v === undefined ? null : Number(v);

// Dijumlah dalam sen supaya tidak ada selisih desimal
const sen = (xs: number[]) =>
  xs.reduce((n, x) => n + Math.round(x * 100), 0) / 100;

const persen = (untung: number, modal: number) =>
  modal > 0 ? (untung / modal) * 100 : null;

const tanggalHariLalu = (n: number) =>
  new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

type BarisPosisi = {
  asset_id: string;
  asset_class: string;
  name: string;
  ticker: string | null;
  currency: string;
  unit_label: string | null;
  quantity: number | string;
  cost_native: number | string;
  cost_idr: number | string;
  avg_cost_native: number | string | null;
  current_price: number | string | null;
  price_updated_at: string | null;
  value_idr: number | string | null;
  unrealized_pl_idr: number | string | null;
};

type BarisTransaksi = {
  id: string;
  asset_id: string;
  side: string;
  quantity: number | string;
  price: number | string;
  fee: number | string | null;
  currency: string;
  fx_rate: number | string | null;
  total_native: number | string;
  total_idr: number | string;
  traded_on: string;
  note: string | null;
};

type BarisHarga = {
  asset_id: string;
  price_date: string;
  price: number | string;
  prev_close: number | string | null;
};

/* ---------- Hook ---------- */

export function useAset() {
  const { session } = useAuth();
  const idUser = session?.user.id;

  const [data, setData] = useState<DataAset | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [menyegarkan, setMenyegarkan] = useState(false);
  const [galat, setGalat] = useState(false);
  const permintaan = useRef(0); // hanya permintaan terbaru yang dipakai

  const muat = useCallback(async () => {
    if (!idUser) return;
    const no = ++permintaan.current;
    try {
      const [posisiDb, jualDb, riwayatDb, prefDb, snapDb, tradeDb] =
        await Promise.all([
        supabase
          .from("portofolio_investasi")
          .select(
            "asset_id, asset_class, name, ticker, currency, unit_label, quantity, cost_native, cost_idr, avg_cost_native, current_price, price_updated_at, value_idr, unrealized_pl_idr"
          )
          .gt("quantity", 0),
        supabase
          .from("ringkasan_terealisasi")
          .select(
            "asset_id, asset_class, name, ticker, currency, unit_label, quantity, jumlah_jual, hasil_jual_idr, modal_dilepas_idr, realized_pl_idr, jual_terakhir"
          )
          .order("jual_terakhir", { ascending: false }),
        supabase
          .from("asset_price_history")
          .select("asset_id, price_date, price, prev_close")
          .eq("user_id", idUser)
          .gte("price_date", tanggalHariLalu(35))
          .order("price_date", { ascending: true }),
        supabase
          .from("user_preferences")
          .select("usd_idr_rate, usd_idr_rate_updated_at")
          .eq("user_id", idUser)
          .maybeSingle(),
        supabase
          .from("portfolio_snapshots")
          .select("snap_date, value_idr, cost_idr")
          .eq("user_id", idUser)
          .order("snap_date", { ascending: true })
          .limit(800),
        supabase
          .from("investment_trades")
          .select(
            "id, asset_id, side, quantity, price, fee, currency, fx_rate, total_native, total_idr, traded_on, note"
          )
          .eq("user_id", idUser)
          .order("traded_on", { ascending: false })
          .order("created_at", { ascending: false }),
      ]);

      // Data inti gagal: tampilkan galat, jangan tampilkan angka kosong
      if (posisiDb.error) {
        if (no === permintaan.current) setGalat(true);
        return;
      }
      if (no !== permintaan.current) return;

      /* Riwayat harga per aset (kalau gagal, grafik mini saja yang kosong) */
      const riwayat = new Map<string, BarisHarga[]>();
      for (const r of (riwayatDb.data ?? []) as BarisHarga[]) {
        const daftar = riwayat.get(r.asset_id) ?? [];
        daftar.push(r);
        riwayat.set(r.asset_id, daftar);
      }

      /* Posisi per aset */
      const posisi: PosisiAset[] = ((posisiDb.data ?? []) as BarisPosisi[]).map(
        (b) => {
          const modalIdr = Number(b.cost_idr);
          const nilaiIdr = keAngka(b.value_idr);
          const untungIdr = nilaiIdr === null ? null : nilaiIdr - modalIdr;

          const h = riwayat.get(b.asset_id) ?? [];
          const terakhir = h[h.length - 1];
          let perubahanHari: number | null = null;
          if (terakhir) {
            const harga = Number(terakhir.price);
            const acuan =
              keAngka(terakhir.prev_close) ??
              (h.length > 1 ? Number(h[h.length - 2].price) : null);
            if (acuan && acuan > 0) {
              perubahanHari = (harga / acuan - 1) * 100;
            }
          }

          return {
            id: b.asset_id,
            kelas: b.asset_class,
            label: labelKelas(b.asset_class),
            nama: b.name,
            ticker: b.ticker,
            mata: b.currency,
            satuan: b.unit_label,
            jumlah: Number(b.quantity),
            modalAsli: Number(b.cost_native),
            modalIdr,
            hargaRata: keAngka(b.avg_cost_native),
            harga: keAngka(b.current_price),
            hargaDiperbarui: b.price_updated_at,
            nilaiIdr,
            untungIdr,
            persenUntung:
              untungIdr === null ? null : persen(untungIdr, modalIdr),
            perubahanHari,
            seri: h.map((x) => Number(x.price)),
          };
        }
      );

      // Nilai terbesar di atas, yang belum bisa dinilai di bawah
      posisi.sort((a, b) => (b.nilaiIdr ?? -1) - (a.nilaiIdr ?? -1));

      /* Hanya aset yang sudah bisa dinilai ikut dihitung (sama dengan Keuangan) */
      const dinilai = posisi.filter((p) => p.nilaiIdr !== null);
      const nilai = sen(dinilai.map((p) => p.nilaiIdr as number));
      const modal = sen(dinilai.map((p) => p.modalIdr));
      const untung = nilai - modal;

      const barisJual = (jualDb.data ?? []) as {
        realized_pl_idr: number | string;
      }[];

      const ringkasan: RingkasanAset = {
        nilai,
        modal,
        untung,
        persenUntung: persen(untung, modal),
        terealisasi: sen(barisJual.map((r) => Number(r.realized_pl_idr))),
        adaPenjualan: barisJual.length > 0,
        jumlahAset: posisi.length,
        jumlahDinilai: dinilai.length,
      };

      /* Per kelas aset (untuk Alokasi dan Kinerja) */
      const perKelas = new Map<string, PosisiAset[]>();
      for (const p of dinilai) {
        const daftar = perKelas.get(p.kelas) ?? [];
        daftar.push(p);
        perKelas.set(p.kelas, daftar);
      }
      const kelas: KelasAset[] = [...perKelas.entries()]
        .map(([k, daftar]) => {
          const nilaiK = sen(daftar.map((p) => p.nilaiIdr as number));
          const modalK = sen(daftar.map((p) => p.modalIdr));
          return {
            kelas: k,
            label: labelKelas(k),
            jumlahAset: daftar.length,
            modal: modalK,
            nilai: nilaiK,
            untung: nilaiK - modalK,
            persenUntung: persen(nilaiK - modalK, modalK),
            persenAlokasi: nilai > 0 ? (nilaiK / nilai) * 100 : 0,
          };
        })
        .sort((a, b) => b.nilai - a.nilai);

      /* Riwayat transaksi per aset (kalau gagal, hanya daftar riwayatnya yang kosong) */
      const transaksi: Record<string, TransaksiAset[]> = {};
      for (const t of (tradeDb.data ?? []) as BarisTransaksi[]) {
        const daftar = transaksi[t.asset_id] ?? [];
        daftar.push({
          id: t.id,
          sisi: ["sell", "jual"].includes(String(t.side).toLowerCase())
            ? "jual"
            : "beli",
          jumlah: Number(t.quantity),
          harga: Number(t.price),
          biaya: Number(t.fee ?? 0),
          mata: t.currency,
          kurs: keAngka(t.fx_rate),
          totalAsli: Number(t.total_native),
          totalIdr: Number(t.total_idr),
          tanggal: t.traded_on,
          catatan: t.note,
        });
        transaksi[t.asset_id] = daftar;
      }

      setData({
        ringkasan,
        posisi,
        kelas,
        kurs: keAngka(prefDb.data?.usd_idr_rate),
        kursDiperbarui: prefDb.data?.usd_idr_rate_updated_at ?? null,
        terjual: (
          (jualDb.data ?? []) as unknown as {
            asset_id: string;
            asset_class: string;
            name: string;
            ticker: string | null;
            currency: string;
            quantity: number | string;
            unit_label: string | null;
            jumlah_jual: number | string;
            hasil_jual_idr: number | string;
            modal_dilepas_idr: number | string;
            realized_pl_idr: number | string;
            jual_terakhir: string | null;
          }[]
        ).map((r) => ({
          id: r.asset_id,
          kelas: r.asset_class,
          label: labelKelas(r.asset_class),
          nama: r.name,
          ticker: r.ticker,
          mata: r.currency,
          qty: Number(r.quantity),
          jumlahJual: Number(r.jumlah_jual),
          hasilIdr: Number(r.hasil_jual_idr),
          modalIdr: Number(r.modal_dilepas_idr),
          plIdr: Number(r.realized_pl_idr),
          terakhir: r.jual_terakhir,
          satuan: r.unit_label,
        })),
        snapshot: (snapDb.data ?? []).map((r) => ({
          tanggal: String(r.snap_date),
          nilai: Number(r.value_idr),
          modal: Number(r.cost_idr),
        })),
        transaksi,
      });
      setGalat(false);
    } catch {
      if (no === permintaan.current) setGalat(true);
    } finally {
      if (no === permintaan.current) setMemuat(false);
    }
  }, [idUser]);

  const segarkan = useCallback(async () => {
    setMenyegarkan(true);
    await muat();
    setMenyegarkan(false);
  }, [muat]);

  return { data, memuat, menyegarkan, galat, muat, segarkan };
}

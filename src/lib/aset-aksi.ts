import { supabase } from "./supabase";

export type HasilAset = { ok: boolean; pesan: string };

export type MasukanAset = {
  kelas: string;
  usd: boolean;
  jumlah: string; // teks tampilan, mis. "1.234,56"
  harga: string;
  biaya: string;
  kurs: string;
  tanggal: string; // YYYY-MM-DD
  catatan: string;
};

const DESIMAL = /^\d{1,18}(\.\d{1,10})?$/;
const KURS = /^\d{1,9}(\.\d{1,4})?$/;

// Sama dengan KELAS di web (angka.ts)
const META: Record<
  string,
  { labelJumlah: string; desimalJumlah: number; desimalHarga: number; lot: boolean }
> = {
  idx_stock: { labelJumlah: "Jumlah lot", desimalJumlah: 0, desimalHarga: 2, lot: true },
  us_stock: { labelJumlah: "Jumlah lembar", desimalJumlah: 6, desimalHarga: 4, lot: false },
  mutual_fund: { labelJumlah: "Jumlah unit", desimalJumlah: 4, desimalHarga: 4, lot: false },
  bond: { labelJumlah: "Jumlah unit", desimalJumlah: 0, desimalHarga: 2, lot: false },
  crypto: { labelJumlah: "Jumlah token", desimalJumlah: 8, desimalHarga: 8, lot: false },
  gold: { labelJumlah: "Berat (gram)", desimalJumlah: 4, desimalHarga: 2, lot: false },
};

export const metaKelas = (k: string) =>
  META[k] ?? { labelJumlah: "Jumlah", desimalJumlah: 8, desimalHarga: 8, lot: false };

/* ---------- Format input: "1.234,56" (titik ribuan, koma desimal) ---------- */

export function rapikanAngka(input: string, maxDesimal: number): string {
  const s = input.replace(/[^\d,]/g, "");
  const i = s.indexOf(",");
  let bulat = i === -1 ? s : s.slice(0, i);
  const desimal =
    i === -1 || maxDesimal === 0
      ? null
      : s.slice(i + 1).replace(/,/g, "").slice(0, maxDesimal);

  bulat = bulat.replace(/^0+(?=\d)/, "").slice(0, 15);
  const berTitik = bulat.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  if (desimal === null) return berTitik;
  return `${berTitik || "0"},${desimal}`;
}

// "1.234,56" -> "1234.56"
export function keRaw(tampil: string): string {
  const s = tampil.replace(/\./g, "").replace(",", ".");
  if (!s || s === ".") return "";
  return s.endsWith(".") ? s.slice(0, -1) : s;
}

// Angka -> teks tampilan untuk nilai awal input
export function keTampil(n: number | null | undefined, maxDesimal: number): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "";
  let s = n.toFixed(maxDesimal);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return rapikanAngka(s.replace(".", ","), maxDesimal);
}

// Hanya angka; tanda "-" disisipkan otomatis: 20261130 -> 2026-11-30
export function rapikanTanggal(input: string): string {
  const d = input.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}-${d.slice(4)}`;
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
}

/* ---------- Validasi (sama dengan web) ---------- */

function tanggalValid(t: string) {
  const cek = new Date(`${t}T00:00:00Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(t) &&
    !Number.isNaN(cek.getTime()) &&
    cek.toISOString().slice(0, 10) === t
  );
}

// Pesan database berawalan "KEUANGAN: " aman ditampilkan ke pengguna
function pesanDb(error: { message?: string } | null, cadangan: string) {
  const m = error?.message ?? "";
  if (!m.startsWith("KEUANGAN: ")) return cadangan;
  const isi = m.slice("KEUANGAN: ".length);
  return isi.charAt(0).toUpperCase() + isi.slice(1) + ".";
}

const gagal = (pesan: string) => ({ ok: false as const, pesan });

function siapkan(m: MasukanAset) {
  const meta = metaKelas(m.kelas);

  const qty = keRaw(m.jumlah);
  if (!DESIMAL.test(qty) || Number(qty) <= 0) {
    return gagal("Jumlah harus lebih dari 0.");
  }
  const dQty = qty.split(".")[1]?.length ?? 0;
  if (dQty > meta.desimalJumlah) {
    return gagal(
      meta.desimalJumlah === 0
        ? `${meta.labelJumlah} harus bilangan bulat.`
        : `${meta.labelJumlah} maksimal ${meta.desimalJumlah} angka di belakang koma.`
    );
  }
  // Saham Indonesia: lot ke lembar (tambah "00", tanpa pembulatan)
  const qtySimpan = meta.lot ? `${qty}00` : qty;

  const harga = keRaw(m.harga);
  if (!DESIMAL.test(harga) || Number(harga) <= 0) {
    return gagal("Harga harus lebih dari 0.");
  }
  const biaya = keRaw(m.biaya) || "0";
  if (!DESIMAL.test(biaya)) return gagal("Biaya transaksi tidak valid.");

  if (Number(qtySimpan) * Number(harga) > 1e14) {
    return gagal("Nilai transaksi terlalu besar.");
  }

  const kurs = keRaw(m.kurs);
  if (m.usd && (!KURS.test(kurs) || Number(kurs) <= 0)) {
    return gagal("Kurs USD ke IDR wajib diisi dan harus lebih dari 0.");
  }

  if (!tanggalValid(m.tanggal)) return gagal("Tanggal tidak valid (YYYY-MM-DD).");

  return {
    ok: true as const,
    qty: qtySimpan,
    harga,
    biaya,
    kurs: m.usd ? kurs : null,
    tanggal: m.tanggal,
    catatan: m.catatan.trim().slice(0, 300) || null,
  };
}

/* ---------- Aksi ---------- */

export async function jualAset(
  asetId: string,
  m: MasukanAset
): Promise<HasilAset> {
  const s = siapkan(m);
  if (!s.ok) return { ok: false, pesan: s.pesan };

  const { error } = await supabase.rpc("jual_aset", {
    p_asset_id: asetId,
    p_quantity: s.qty,
    p_price: s.harga,
    p_fee: s.biaya,
    p_fx_rate: s.kurs,
    p_traded_on: s.tanggal,
    p_note: s.catatan,
  });
  if (error) {
    console.warn("jualAset gagal:", error.message);
    return { ok: false, pesan: pesanDb(error, "Penjualan gagal disimpan. Coba lagi.") };
  }
  return { ok: true, pesan: "Penjualan tersimpan." };
}

export async function ubahTransaksi(
  tradeId: string,
  m: MasukanAset
): Promise<HasilAset> {
  const s = siapkan(m);
  if (!s.ok) return { ok: false, pesan: s.pesan };

  const { error } = await supabase.rpc("ubah_transaksi_aset", {
    p_trade_id: tradeId,
    p_quantity: s.qty,
    p_price: s.harga,
    p_fee: s.biaya,
    p_fx_rate: s.kurs,
    p_traded_on: s.tanggal,
    p_note: s.catatan,
  });
  if (error) {
    console.warn("ubahTransaksi gagal:", error.message);
    return { ok: false, pesan: pesanDb(error, "Perubahan gagal disimpan. Coba lagi.") };
  }
  return { ok: true, pesan: "Perubahan tersimpan." };
}

export async function hapusTransaksi(tradeId: string): Promise<HasilAset> {
  const { error } = await supabase.rpc("hapus_transaksi_aset", {
    p_trade_id: tradeId,
  });
  if (error) {
    console.warn("hapusTransaksi gagal:", error.message);
    return { ok: false, pesan: pesanDb(error, "Transaksi gagal dihapus. Coba lagi.") };
  }
  return { ok: true, pesan: "Transaksi dihapus." };
}

export async function ubahAset(
  asetId: string,
  kelas: string,
  nama: string,
  ticker: string
): Promise<HasilAset> {
  const info = INFO_BELI[kelas];
  if (!info) return gagal("Jenis aset tidak valid.");

  const n = nama.trim();
  const t = ticker.trim().toUpperCase();
  if (n.length < 1 || n.length > 80) {
    return gagal("Nama aset harus 1 sampai 80 karakter.");
  }
  if (info.pakaiTicker && t && !/^[A-Za-z0-9.\-]{1,20}$/.test(t)) {
    return gagal("Kode hanya boleh huruf, angka, titik, atau strip (maks. 20).");
  }

  const { error } = await supabase.rpc("ubah_aset", {
    p_asset_id: asetId,
    p_name: n,
    p_ticker: info.pakaiTicker ? t || null : null,
  });
  if (error) {
    console.warn("ubahAset gagal:", error.message);
    return { ok: false, pesan: pesanDb(error, "Perubahan gagal disimpan. Coba lagi.") };
  }
  return { ok: true, pesan: "Aset diperbarui." };
}

export async function perbaruiHarga(
  asetId: string,
  harga: string
): Promise<HasilAset> {
  const h = keRaw(harga);
  if (!DESIMAL.test(h) || Number(h) <= 0) {
    return gagal("Harga harus lebih dari 0.");
  }

  const { error } = await supabase.rpc("perbarui_harga_aset", {
    p_asset_id: asetId,
    p_price: h,
  });
  if (error) {
    console.warn("perbaruiHarga gagal:", error.message);
    return { ok: false, pesan: pesanDb(error, "Harga gagal diperbarui. Coba lagi.") };
  }
  return { ok: true, pesan: "Harga diperbarui." };
}

/* ---------- Beli aset ---------- */

export const URUTAN_KELAS = [
  "idx_stock",
  "us_stock",
  "mutual_fund",
  "bond",
  "crypto",
  "gold",
];

type InfoBeli = {
  label: string;
  mata: "IDR" | "USD" | "pilih"; // mata uang tetap, atau dipilih pengguna
  mataAwal: "IDR" | "USD";
  unit: string;
  pakaiTicker: boolean;
  contohNama: string;
  contohTicker: string;
  labelHarga: string;
};

// Sama dengan KELAS di web (angka.ts)
export const INFO_BELI: Record<string, InfoBeli> = {
  idx_stock: {
    label: "Saham Indonesia",
    mata: "IDR",
    mataAwal: "IDR",
    unit: "lembar",
    pakaiTicker: true,
    contohNama: "Bank Central Asia",
    contohTicker: "BBCA",
    labelHarga: "Harga beli per lembar",
  },
  us_stock: {
    label: "Saham Luar Negeri",
    mata: "USD",
    mataAwal: "USD",
    unit: "lembar",
    pakaiTicker: true,
    contohNama: "Apple Inc.",
    contohTicker: "AAPL",
    labelHarga: "Harga beli per lembar",
  },
  mutual_fund: {
    label: "Reksa Dana",
    mata: "IDR",
    mataAwal: "IDR",
    unit: "unit",
    pakaiTicker: false,
    contohNama: "Sucorinvest Money Market Fund",
    contohTicker: "",
    labelHarga: "NAB per unit",
  },
  bond: {
    label: "Obligasi / SBN",
    mata: "IDR",
    mataAwal: "IDR",
    unit: "unit",
    pakaiTicker: false,
    contohNama: "ORI024",
    contohTicker: "",
    labelHarga: "Harga per unit (par = 1.000.000)",
  },
  crypto: {
    label: "Kripto",
    mata: "pilih",
    mataAwal: "USD",
    unit: "token",
    pakaiTicker: true,
    contohNama: "Bitcoin",
    contohTicker: "BTC",
    labelHarga: "Harga beli per token",
  },
  gold: {
    label: "Emas & Komoditas",
    mata: "pilih",
    mataAwal: "IDR",
    unit: "gram",
    pakaiTicker: false,
    contohNama: "Emas Antam",
    contohTicker: "",
    labelHarga: "Harga beli per gram",
  },
};

export type MasukanBeli = MasukanAset & {
  asetId: string; // "" = aset baru
  nama: string;
  ticker: string;
  mata: "IDR" | "USD";
  mi: string;
  kupon: string;
  jatuhTempo: string;
};

export async function beliAset(m: MasukanBeli): Promise<HasilAset> {
  const info = INFO_BELI[m.kelas];
  if (!info) return gagal("Jenis aset tidak valid.");

  const nama = m.nama.trim();
  const ticker = m.ticker.trim().toUpperCase();
  if (!m.asetId) {
    if (nama.length < 1 || nama.length > 80) {
      return gagal("Nama aset harus 1 sampai 80 karakter.");
    }
    if (info.pakaiTicker && ticker && !/^[A-Za-z0-9.\-]{1,20}$/.test(ticker)) {
      return gagal("Kode hanya boleh huruf, angka, titik, atau strip (maks. 20).");
    }
  }

  const s = siapkan(m);
  if (!s.ok) return { ok: false, pesan: s.pesan };

  // Data tambahan per instrumen (hanya dipakai saat aset baru dibuat)
  const meta: Record<string, string> = {};
  if (m.kelas === "mutual_fund" && m.mi.trim()) {
    meta.mi = m.mi.trim().slice(0, 80);
  }
  if (m.kelas === "bond") {
    const kupon = keRaw(m.kupon);
    if (kupon) {
      if (!/^\d{1,2}(\.\d{1,4})?$/.test(kupon)) return gagal("Kupon tidak valid.");
      meta.kupon_persen = kupon;
    }
    if (m.jatuhTempo) {
      if (!tanggalValid(m.jatuhTempo)) {
        return gagal("Tanggal jatuh tempo tidak valid (YYYY-MM-DD).");
      }
      meta.jatuh_tempo = m.jatuhTempo;
    }
  }

  const { error } = await supabase.rpc("beli_aset", {
    p_asset_id: m.asetId || null,
    p_asset_class: m.kelas,
    p_name: nama || null,
    p_ticker: info.pakaiTicker ? ticker || null : null,
    p_currency: m.mata,
    p_unit_label: info.unit,
    p_meta: meta,
    p_quantity: s.qty,
    p_price: s.harga,
    p_fee: s.biaya,
    p_fx_rate: s.kurs,
    p_traded_on: s.tanggal,
    p_note: s.catatan,
  });
  if (error) {
    console.warn("beliAset gagal:", error.message);
    return { ok: false, pesan: pesanDb(error, "Pembelian gagal disimpan. Coba lagi.") };
  }
  return { ok: true, pesan: "Pembelian tersimpan." };
}

// Kurs USD ke IDR pada tanggal lampau, dari riwayat kurs. Tanggal baru-baru ini
// mengembalikan null, jadi kurs acuan dari pengaturan yang dipakai.
export async function ambilKursTanggal(tanggal: string): Promise<number | null> {
  if (!tanggalValid(tanggal)) return null;
  const tigaHariLalu = new Date(Date.now() - 3 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  if (tanggal >= tigaHariLalu) return null;

  const { data } = await supabase
    .from("riwayat_kurs")
    .select("price_date, rate")
    .lte("price_date", tanggal)
    .order("price_date", { ascending: false })
    .limit(1);
  const b = data?.[0];
  if (!b) return null;

  const selisihHari =
    (new Date(`${tanggal}T00:00:00Z`).getTime() -
      new Date(`${b.price_date}T00:00:00Z`).getTime()) /
    86_400_000;
  const kurs = Number(b.rate);
  return selisihHari <= 5 && Number.isFinite(kurs) && kurs > 0 ? kurs : null;
}
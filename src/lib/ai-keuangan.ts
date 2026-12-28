import { SITUS_AI } from "./situs";
import { supabase } from "./supabase";

export type Draf = {
  id: string;
  jenis: "income" | "expense";
  nominal: number;
  tanggal: string;
  kategoriId: string;
  catatan: string;
};

export type DrafHutang = {
  id: string;
  aksi: "hutang" | "piutang" | "bayar";
  nama: string;
  jumlah: number;
  tanggal: string;
  tempo: string;
  catatan: string;
  lama: boolean;
  hutangId: string;
};

export type Terbuka = { id: string; kind: string; person: string; sisa: number };

export type KelasAset =
  | "idx_stock"
  | "us_stock"
  | "mutual_fund"
  | "bond"
  | "crypto"
  | "gold";

export type DrafAset = {
  id: string;
  kelas: KelasAset;
  asetId: string; // "" = aset baru
  nama: string;
  ticker: string;
  mata: "IDR" | "USD";
  kuantitas: string;
  harga: string;
  kurs: string;
  tanggal: string;
};

export type AsetAda = {
  id: string;
  kelas: string;
  nama: string;
  ticker: string | null;
  mata: string;
};

export type Kategori = { id: string; name: string; kind: string };

// Disalin dari web: dashboard/keuangan/aset/angka.ts
export const KELAS: Record<
  KelasAset,
  {
    label: string;
    mata: "IDR" | "USD" | "pilih";
    kelipatan: number;
    labelKuantitas: string;
    labelHarga: string;
    pakaiTicker: boolean;
    desimalKuantitas: number;
    desimalHarga: number;
  }
> = {
  idx_stock: { label: "Saham Indonesia", mata: "IDR", kelipatan: 100, labelKuantitas: "Jumlah lot", labelHarga: "Harga beli per lembar", pakaiTicker: true, desimalKuantitas: 0, desimalHarga: 2 },
  us_stock: { label: "Saham Luar Negeri", mata: "USD", kelipatan: 1, labelKuantitas: "Jumlah lembar", labelHarga: "Harga beli per lembar", pakaiTicker: true, desimalKuantitas: 6, desimalHarga: 4 },
  mutual_fund: { label: "Reksa Dana", mata: "IDR", kelipatan: 1, labelKuantitas: "Jumlah unit penyertaan", labelHarga: "NAB per unit", pakaiTicker: false, desimalKuantitas: 4, desimalHarga: 4 },
  bond: { label: "Obligasi / SBN", mata: "IDR", kelipatan: 1, labelKuantitas: "Jumlah unit nominal", labelHarga: "Harga per unit", pakaiTicker: false, desimalKuantitas: 0, desimalHarga: 2 },
  crypto: { label: "Kripto", mata: "pilih", kelipatan: 1, labelKuantitas: "Jumlah token", labelHarga: "Harga beli per token", pakaiTicker: true, desimalKuantitas: 8, desimalHarga: 8 },
  gold: { label: "Emas & Komoditas", mata: "pilih", kelipatan: 1, labelKuantitas: "Berat (gram)", labelHarga: "Harga beli per gram", pakaiTicker: false, desimalKuantitas: 4, desimalHarga: 2 },
};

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

export function keRaw(tampil: string): string {
  const s = tampil.replace(/\./g, "").replace(",", ".");
  if (!s || s === ".") return "";
  return s.endsWith(".") ? s.slice(0, -1) : s;
}

export type HasilDraf =
  | {
      ok: true;
      draf: Draf[];
      hutang: DrafHutang[];
      terbuka: Terbuka[];
      aset: DrafAset[];
      asetAda: AsetAda[];
      info: string;
    }
  | { ok: false; pesan: string; perluAktif?: boolean };

export type HasilSimpan = {
  ok: boolean;
  pesan: string;
  hasil: { id: string; ok: boolean; pesan: string }[];
};

type Kirim =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; pesan: string };

const BATAS_MS = 70000;

async function kirim(badan: Record<string, unknown>): Promise<Kirim> {
  const { data: sesi } = await supabase.auth.getSession();
  const token = sesi.session?.access_token;
  if (!token) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };

  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), BATAS_MS);
  try {
    const res = await fetch(`${SITUS_AI}/api/mobile/keuangan-ai`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(badan),
      signal: pengendali.signal,
    });
    const data: unknown = await res.json().catch(() => null);
    if (typeof data !== "object" || data === null) {
      return { ok: false, pesan: "Jawaban server tidak bisa dibaca. Coba lagi." };
    }
    return { ok: true, data: data as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      pesan: pengendali.signal.aborted
        ? "Server terlalu lama menjawab. Coba lagi."
        : "Tidak bisa terhubung ke server. Periksa koneksi internetmu.",
    };
  } finally {
    clearTimeout(waktu);
  }
}

export async function drafKeuangan(teks: string): Promise<HasilDraf> {
  const r = await kirim({ aksi: "usulkan", teks });
  if (!r.ok) return r;
  if (typeof r.data.ok !== "boolean") {
    return { ok: false, pesan: "Jawaban server tidak dikenal. Coba lagi." };
  }
  return r.data as HasilDraf;
}

export async function aktifkanAIKeuangan(): Promise<{ ok: boolean; pesan: string }> {
  const r = await kirim({ aksi: "aktifkan" });
  if (!r.ok) return r;
  return {
    ok: r.data.ok === true,
    pesan: typeof r.data.pesan === "string" ? r.data.pesan : "Gagal mengaktifkan AI.",
  };
}

export async function ambilKurs(tanggal: string): Promise<string> {
  const r = await kirim({ aksi: "kurs", tanggal });
  return r.ok && typeof r.data.kurs === "string" ? r.data.kurs : "";
}

export async function simpanKeuangan(
  draf: Draf[],
  hutang: DrafHutang[],
  aset: DrafAset[],
): Promise<HasilSimpan> {
  const r = await kirim({ aksi: "simpan", draf, hutang, aset });
  if (!r.ok || !Array.isArray(r.data.hasil)) {
    return {
      ok: false,
      pesan: `${r.ok ? "Jawaban server tidak dikenal." : r.pesan} Cek daftar transaksi sebelum menyimpan lagi.`,
      hasil: [],
    };
  }
  return { ok: true, pesan: "", hasil: r.data.hasil as HasilSimpan["hasil"] };
}

export async function ambilKategori(): Promise<Kategori[]> {
  const { data } = await supabase
    .from("categories")
    .select("id, name, kind")
    .is("archived_at", null)
    .order("name");
  return (data ?? []) as Kategori[];
}
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { buatHtmlLaporan } from "./laporan-html";
import { SITUS } from "./situs";
import { supabase } from "./supabase";

// Bentuk data sama dengan web (dashboard/keuangan/laporan/tipe.ts)
export type BarisMutasi = {
  tanggal: string; // YYYY-MM-DD
  jenis: string;
  arah: "masuk" | "keluar";
  kategori: string;
  catatan: string;
  nominal: number;
};

export type BarisPortofolio = {
  kelas: string;
  kelasLabel: string;
  nama: string;
  ticker: string | null;
  mata: string;
  jumlah: number;
  unit: string;
  harga: number | null;
  modalIdr: number;
  nilaiIdr: number | null;
  plIdr: number | null;
};

export type Anggaran =
  | {
      status: "ada";
      bulanLabel: string;
      batas: number | null;
      sisa: number | null;
      bulanPenuh: boolean;
    }
  | { status: "lintas_bulan" }
  | { status: "gagal" };

export type DataLaporan = {
  pengguna: string;
  mataUang: string;
  dicetak: string;
  periode: { dari: string; sampai: string };
  ringkasan: {
    pemasukan: number;
    pengeluaran: number;
    setorTabungan: number;
    tarikTabungan: number;
    beliAset: number;
    jualAset: number;
    jumlahTransaksi: number;
    jumlahJual: number;
    terealisasi: number;
  };
  anggaran: Anggaran;
  saldo: {
    dompet: number;
    tabungan: number;
    investasi: number;
    belumDinilai: number;
  };
  kurs: { nilai: number | null; diperbarui: string | null; adaUsd: boolean };
  mutasi: BarisMutasi[];
  portofolio: BarisPortofolio[];
};

export type HasilLaporan = { ok: boolean; pesan: string };

async function ambilData(
  dari: string,
  sampai: string,
): Promise<{ data: DataLaporan | null; pesan: string }> {
  const { data: sesi } = await supabase.auth.getSession();
  const token = sesi.session?.access_token;
  if (!token) {
    return { data: null, pesan: "Sesi berakhir. Silakan masuk lagi." };
  }

  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), 45000);
  try {
    const qs = `dari=${encodeURIComponent(dari)}&sampai=${encodeURIComponent(sampai)}`;
    const res = await fetch(`${SITUS}/api/mobile/laporan?${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: pengendali.signal,
    });
    const d: unknown = await res.json().catch(() => null);
    if (typeof d !== "object" || d === null) {
      return { data: null, pesan: "Jawaban server tidak bisa dibaca." };
    }
    const o = d as Record<string, unknown>;
    if (!res.ok) {
      return {
        data: null,
        pesan:
          typeof o.pesan === "string" && o.pesan
            ? o.pesan
            : "Laporan gagal dimuat.",
      };
    }
    if (!Array.isArray(o.mutasi) || !Array.isArray(o.portofolio)) {
      return { data: null, pesan: "Data laporan tidak lengkap." };
    }
    return { data: d as DataLaporan, pesan: "" };
  } catch {
    return {
      data: null,
      pesan: pengendali.signal.aborted
        ? "Server terlalu lama menjawab."
        : "Tidak bisa terhubung ke server.",
    };
  } finally {
    clearTimeout(waktu);
  }
}

// Ambil data, buat PDF di HP, lalu buka menu bagikan
export async function bagikanLaporan(
  dari: string,
  sampai: string,
): Promise<HasilLaporan> {
  const h = await ambilData(dari, sampai);
  if (!h.data) return { ok: false, pesan: h.pesan };

  try {
    const { uri } = await Print.printToFileAsync({
      html: buatHtmlLaporan(h.data),
      width: 595,
      height: 842,
    });
    if (!(await Sharing.isAvailableAsync())) {
      return {
        ok: false,
        pesan: "Membagikan berkas tidak tersedia di perangkat ini.",
      };
    }
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      dialogTitle: "Bagikan laporan keuangan",
      UTI: "com.adobe.pdf",
    });
  } catch (e) {
    if (__DEV__) console.log("laporan gagal:", e);
    return { ok: false, pesan: "Laporan gagal dibuat." };
  }
  return { ok: true, pesan: "Laporan berhasil dibuat." };
}
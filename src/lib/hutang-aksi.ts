import { supabase } from "./supabase";

export type HasilHutang = { ok: boolean; pesan: string };

async function jalankan(
  fungsi: string,
  argumen: Record<string, unknown>,
  sukses: string,
): Promise<HasilHutang> {
  const { error } = await supabase.rpc(fungsi, argumen);
  if (error) {
    const m = error.message ?? "";
    if (m.startsWith("KEUANGAN: ")) {
      const isi = m.slice("KEUANGAN: ".length);
      return { ok: false, pesan: isi.charAt(0).toUpperCase() + isi.slice(1) + "." };
    }
    console.warn(`${fungsi} gagal:`, m);
    return { ok: false, pesan: "Gagal menyimpan. Coba lagi." };
  }
  return { ok: true, pesan: sukses };
}

export function catatHutang(d: {
  jenis: "hutang" | "piutang";
  nama: string;
  jumlah: number;
  tanggal: string;
  tempo: string;
  catatan: string;
  lama: boolean;
}) {
  return jalankan(
    "catat_hutang",
    {
      p_kind: d.jenis,
      p_person: d.nama,
      p_amount: d.jumlah,
      p_date: d.tanggal,
      p_due: d.tempo || null,
      p_note: d.catatan,
      p_old: d.lama,
    },
    "Catatan tersimpan.",
  );
}

export function bayarHutang(id: string, jumlah: number, tanggal: string, catatan: string) {
  return jalankan(
    "bayar_hutang",
    { p_debt_id: id, p_amount: jumlah, p_date: tanggal, p_note: catatan },
    "Cicilan tersimpan.",
  );
}

export function ubahBayar(id: string, jumlah: number, tanggal: string, catatan: string) {
  return jalankan(
    "ubah_bayar_hutang",
    { p_payment_id: id, p_amount: jumlah, p_date: tanggal, p_note: catatan },
    "Cicilan diubah.",
  );
}

export function hapusBayar(id: string) {
  return jalankan("hapus_bayar_hutang", { p_payment_id: id }, "Cicilan dihapus.");
}

export function ubahHutang(id: string, nama: string, tempo: string, catatan: string) {
  return jalankan(
    "ubah_hutang",
    { p_debt_id: id, p_person: nama, p_due: tempo || null, p_note: catatan },
    "Perubahan tersimpan.",
  );
}

export function hapusHutang(id: string) {
  return jalankan("hapus_hutang", { p_debt_id: id }, "Catatan dihapus.");
}
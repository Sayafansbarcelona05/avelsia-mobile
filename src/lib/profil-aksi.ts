import { segarkanProfil } from "./profil";
import { supabase } from "./supabase";

export type HasilProfil = { ok: boolean; pesan: string };

// Sama dengan web (actions.ts)
export const POLA_USERNAME = /^[A-Za-z0-9_.]{3,24}$/;

export async function simpanUsername(
  idUser: string,
  username: string,
): Promise<HasilProfil> {
  const bersih = username.trim();
  if (bersih && !POLA_USERNAME.test(bersih)) {
    return {
      ok: false,
      pesan:
        "Username 3 sampai 24 karakter, hanya huruf, angka, titik, dan garis bawah.",
    };
  }

  const gagal: HasilProfil = {
    ok: false,
    pesan: "Username gagal disimpan. Coba lagi.",
  };
  const nilai = { username: bersih || null };

  // Ubah baris preferensi; kalau belum ada, buat baru (sama seperti web)
  const { data, error } = await supabase
    .from("user_preferences")
    .update(nilai)
    .eq("user_id", idUser)
    .select("user_id");
  if (error) return gagal;

  if (!data || data.length === 0) {
    const { error: galatBuat } = await supabase
      .from("user_preferences")
      .insert({ user_id: idUser, ...nilai });
    if (galatBuat) return gagal;
  }

  segarkanProfil();
  return {
    ok: true,
    pesan: bersih ? "Username tersimpan" : "Username dihapus",
  };
}

export const OPSI_ZONA = [
  { nilai: "Asia/Jakarta", label: "WIB (Asia/Jakarta)" },
  { nilai: "Asia/Makassar", label: "WITA (Asia/Makassar)" },
  { nilai: "Asia/Jayapura", label: "WIT (Asia/Jayapura)" },
];

// Ubah baris preferensi; kalau belum ada, buat baru (sama seperti web)
async function tulisPreferensi(
  idUser: string,
  nilai: Record<string, unknown>,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("user_preferences")
    .update(nilai)
    .eq("user_id", idUser)
    .select("user_id");
  if (error) return false;
  if (data && data.length > 0) return true;

  const { error: galatBuat } = await supabase
    .from("user_preferences")
    .insert({ user_id: idUser, ...nilai });
  return !galatBuat;
}

export async function simpanAI(
  idUser: string,
  aktif: boolean,
): Promise<HasilProfil> {
  const ok = await tulisPreferensi(idUser, { ai_enabled: aktif === true });
  if (!ok) {
    return { ok: false, pesan: "Pengaturan AI gagal disimpan. Coba lagi." };
  }
  segarkanProfil();
  return {
    ok: true,
    pesan: aktif ? "Fitur AI diaktifkan" : "Fitur AI dimatikan",
  };
}

export async function simpanZona(
  idUser: string,
  zona: string,
): Promise<HasilProfil> {
  if (!OPSI_ZONA.some((z) => z.nilai === zona)) {
    return { ok: false, pesan: "Zona waktu tidak valid. Pilih dari daftar." };
  }
  const ok = await tulisPreferensi(idUser, { timezone: zona });
  if (!ok) {
    return { ok: false, pesan: "Zona waktu gagal disimpan. Coba lagi." };
  }
  segarkanProfil();
  return { ok: true, pesan: "Zona waktu tersimpan" };
}
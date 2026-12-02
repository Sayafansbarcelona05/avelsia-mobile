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
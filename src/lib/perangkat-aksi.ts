import { ringkasPerangkat, waktuRelatif } from "./perangkat";
import type { HasilProfil } from "./profil-aksi";
import { supabase } from "./supabase";

export type SesiPerangkat = {
  id: string;
  nama: string;
  aktif: string; // sudah diformat, misalnya "5 menit yang lalu"
  aktifIso: string;
  ini: boolean;
};

type BarisSesi = {
  id: string;
  terakhir_aktif: string;
  user_agent: string | null;
  perangkat_ini: boolean;
};

const POLA_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function muatSesi(
  zona: string,
): Promise<{ sesi: SesiPerangkat[]; galat: boolean }> {
  const { data, error } = await supabase.rpc("daftar_sesi_saya");
  if (error) return { sesi: [], galat: true };

  const sesi = ((data ?? []) as BarisSesi[])
    .map((s) => ({
      id: s.id,
      nama: ringkasPerangkat(s.user_agent),
      aktif: waktuRelatif(s.terakhir_aktif, zona),
      aktifIso: s.terakhir_aktif,
      ini: s.perangkat_ini === true,
    }))
    .sort((a, b) => Number(b.ini) - Number(a.ini));
  return { sesi, galat: false };
}

export async function keluarkanSesi(id: string): Promise<HasilProfil> {
  if (!POLA_UUID.test(id)) {
    return { ok: false, pesan: "Perangkat tidak dikenal." };
  }
  const { error } = await supabase.rpc("keluarkan_sesi", { p_id: id });
  if (error) {
    return { ok: false, pesan: "Perangkat gagal dikeluarkan. Coba lagi." };
  }
  return { ok: true, pesan: "Perangkat dikeluarkan" };
}

export async function keluarkanSemuaLain(): Promise<HasilProfil> {
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) {
    return { ok: false, pesan: "Perangkat gagal dikeluarkan. Coba lagi." };
  }
  return { ok: true, pesan: "Semua perangkat lain dikeluarkan" };
}
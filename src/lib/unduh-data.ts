import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { SITUS } from "./situs";
import { supabase } from "./supabase";

export async function unduhData(): Promise<{ ok: boolean; pesan: string }> {
  const { data: sesi } = await supabase.auth.getSession();
  const token = sesi.session?.access_token;
  if (!token) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };

  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), 60000);
  try {
    const res = await fetch(`${SITUS}/api/ekspor`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: pengendali.signal,
    });
    if (!res.ok) return { ok: false, pesan: "Ekspor gagal. Coba lagi." };
    const isi = await res.text();

    const berkas = new File(Paths.cache, "avelsia-data.json");
    await berkas.create({ overwrite: true });
    await berkas.write(isi);

    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, pesan: "Membagikan berkas tidak tersedia di perangkat ini." };
    }
    await Sharing.shareAsync(berkas.uri, {
      mimeType: "application/json",
      dialogTitle: "Simpan data Avelsia",
    });
    return { ok: true, pesan: "Data siap disimpan." };
  } catch (e) {
    if (__DEV__) console.log("unduh data gagal:", e);
    return { ok: false, pesan: "Data belum bisa diunduh. Coba lagi." };
  } finally {
    clearTimeout(waktu);
  }
}
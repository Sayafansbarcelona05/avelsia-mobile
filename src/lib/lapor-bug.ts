import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { SITUS } from "./situs";
import { supabase } from "./supabase";

export type Gambar = { isi: ArrayBuffer; tipe: string; uri: string };

const MAKS_GAMBAR = 2 * 1024 * 1024;

// null berarti pengguna batal memilih
export async function pilihGambar(): Promise<
  { ok: true; gambar: Gambar } | { ok: false; pesan: string } | null
> {
  try {
    const h = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (h.canceled) return null;
    const a = h.assets[0];
    const tipe = a.mimeType ?? "image/jpeg";
    if (!["image/png", "image/jpeg", "image/webp"].includes(tipe)) {
      return { ok: false, pesan: "Tangkapan layar harus PNG, JPG, atau WebP." };
    }
    const isi = await new File(a.uri).arrayBuffer();
    if (isi.byteLength > MAKS_GAMBAR) {
      return { ok: false, pesan: "Ukuran tangkapan layar maksimal 2 MB." };
    }
    return { ok: true, gambar: { isi, tipe, uri: a.uri } };
  } catch {
    return { ok: false, pesan: "Gambar belum bisa dibuka. Coba lagi." };
  }
}

async function unggahGambar(
  tujuan: { path: string; token: string },
  gambar: Gambar,
): Promise<boolean> {
  const url = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/upload/sign/bug-screenshots/${tujuan.path}?token=${encodeURIComponent(tujuan.token)}`;
  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), 60000);
  try {
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": gambar.tipe, "cache-control": "max-age=3600" },
      body: gambar.isi,
      signal: pengendali.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(waktu);
  }
}

export async function kirimLaporan(
  isian: { judul: string; kategori: string; deskripsi: string; langkah: string },
  gambar: Gambar | null,
): Promise<{ ok: true; gambarGagal: boolean } | { ok: false; pesan: string }> {
  const { data: sesi } = await supabase.auth.getSession();
  const token = sesi.session?.access_token;
  if (!token) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };

  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), 30000);
  try {
    const res = await fetch(`${SITUS}/api/mobile/lapor-bug`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...isian,
        gambar_tipe: gambar?.tipe ?? "",
        gambar_ukuran: gambar?.isi.byteLength ?? 0,
      }),
      signal: pengendali.signal,
    });
    const d = (await res.json().catch(() => null)) as {
      ok?: boolean;
      upload?: { path: string; token: string } | null;
      error?: { message?: string };
    } | null;
    if (!res.ok || !d?.ok) {
      return { ok: false, pesan: d?.error?.message ?? "Laporan gagal dikirim. Coba lagi." };
    }

    let gambarGagal = false;
    if (d.upload && gambar) {
      gambarGagal = !(await unggahGambar(d.upload, gambar));
    }
    return { ok: true, gambarGagal };
  } catch {
    return { ok: false, pesan: "Tidak bisa terhubung ke server. Periksa koneksi internetmu." };
  } finally {
    clearTimeout(waktu);
  }
}
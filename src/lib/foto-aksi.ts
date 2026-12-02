import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { segarkanProfil } from "./profil";
import type { HasilProfil } from "./profil-aksi";
import { SITUS } from "./situs";
import { supabase } from "./supabase";

const SISI = 256; // sama dengan web: persegi 256 x 256

async function panggilFoto(
  metode: "POST" | "DELETE",
  token: string,
  body?: string,
): Promise<HasilProfil> {
  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), 30000);
  try {
    const res = await fetch(`${SITUS}/api/mobile/foto`, {
      method: metode,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body,
      signal: pengendali.signal,
    });
    const data: unknown = await res.json().catch(() => null);
    if (typeof data !== "object" || data === null) {
      return { ok: false, pesan: "Jawaban server tidak bisa dibaca." };
    }
    const d = data as Record<string, unknown>;
    const pesan =
      typeof d.pesan === "string" && d.pesan
        ? d.pesan
        : d.ok === true
          ? "Tersimpan"
          : "Foto belum tersimpan. Coba lagi.";
    if (d.ok === true) segarkanProfil();
    return { ok: d.ok === true, pesan };
  } catch (e) {
    if (__DEV__) console.log("foto gagal:", e);
    return {
      ok: false,
      pesan: pengendali.signal.aborted
        ? "Server terlalu lama menjawab."
        : "Tidak bisa terhubung ke server.",
    };
  } finally {
    clearTimeout(waktu);
  }
}

// Pilih foto dari galeri, potong persegi di tengah, kecilkan, lalu kirim.
// Hasil null = dibatalkan di galeri.
export async function gantiFoto(): Promise<HasilProfil | null> {
  const { data: sesi } = await supabase.auth.getSession();
  const token = sesi.session?.access_token;
  if (!token) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };

  let pilihan: ImagePicker.ImagePickerResult;
  try {
    pilihan = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
  } catch {
    return { ok: false, pesan: "Galeri tidak bisa dibuka." };
  }
  const aset = pilihan.canceled ? null : pilihan.assets?.[0];
  if (!aset) return null;

  let hasil: { base64?: string };
  try {
    const sisi = Math.min(aset.width, aset.height);
    if (!sisi) throw new Error("gambar kosong");
    hasil = await manipulateAsync(
      aset.uri,
      [
        {
          crop: {
            originX: Math.floor((aset.width - sisi) / 2),
            originY: Math.floor((aset.height - sisi) / 2),
            width: sisi,
            height: sisi,
          },
        },
        { resize: { width: SISI, height: SISI } },
      ],
      { compress: 0.85, format: SaveFormat.JPEG, base64: true },
    );
  } catch {
    return {
      ok: false,
      pesan: "Foto tidak bisa diproses. Coba pilih foto lain.",
    };
  }

  if (!hasil.base64) {
    return {
      ok: false,
      pesan: "Foto tidak bisa diproses. Coba pilih foto lain.",
    };
  }
  return panggilFoto(
    "POST",
    token,
    JSON.stringify({ base64: hasil.base64, jenis: "image/jpeg" }),
  );
}

export async function hapusFotoSaya(): Promise<HasilProfil> {
  const { data: sesi } = await supabase.auth.getSession();
  const token = sesi.session?.access_token;
  if (!token) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };
  return panggilFoto("DELETE", token);
}
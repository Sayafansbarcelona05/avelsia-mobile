import { SITUS_AI } from "./situs";
import { supabase } from "./supabase";

export type HasilKurs = { ok: boolean; pesan: string };

// Sama seperti PanelKurs di web: kurs dianggap basi kalau lebih dari 60 menit
const BASI_MENIT = 60;

// Route hanya mengambil kurs dari pasar, tidak ada Gemini, jadi batasnya pendek
const BATAS_MS = 20000;

export function kursBasi(diperbarui: string | null): boolean {
  if (!diperbarui) return true;
  const waktu = new Date(diperbarui).getTime();
  if (Number.isNaN(waktu)) return true;
  return Date.now() - waktu > BASI_MENIT * 60 * 1000;
}

export async function ambilKursPasar(): Promise<HasilKurs> {
  const { data: sesi } = await supabase.auth.getSession();
  const token = sesi.session?.access_token;
  if (!token) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };

  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), BATAS_MS);
  try {
    const res = await fetch(`${SITUS_AI}/api/mobile/kurs`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: pengendali.signal,
    });
    const data: unknown = await res.json().catch(() => null);
    if (typeof data !== "object" || data === null) {
      return { ok: false, pesan: "Jawaban server tidak bisa dibaca." };
    }
    const d = data as Record<string, unknown>;
    return {
      ok: d.ok === true,
      pesan:
        typeof d.pesan === "string" && d.pesan
          ? d.pesan
          : d.ok === true
            ? "Kurs diperbarui."
            : "Gagal memperbarui kurs.",
    };
  } catch {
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
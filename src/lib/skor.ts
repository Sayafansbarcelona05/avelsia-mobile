import { SITUS } from "./situs";
import { supabase } from "./supabase";

// Bentuk data sama dengan route web /api/mobile/skor
export type KomponenSkor = {
  kunci: string;
  label: string;
  bobot: number;
  skor: number | null;
  alasan: string | null;
  detail: string | null;
};

export type HasilSkor = {
  status: string;
  skor: number | null;
  cakupan: number;
  komponen: KomponenSkor[];
};

export type PenjelasanSkor = { teks: string; basi: boolean };

export type DataSkor = {
  bulan: string; // YYYY-MM-01
  skor: HasilSkor | null;
  sidik: string | null;
  penjelasan: PenjelasanSkor | null;
};

export type HasilAmbilSkor =
  | { ok: true; data: DataSkor }
  | { ok: false; pesan: string };

export type HasilJelaskan =
  | { ok: true; teks: string }
  | { ok: false; pesan: string };

type Jawaban =
  | { galat: string }
  | { status: number; body: Record<string, unknown> | null };

async function panggil(
  jalur: string,
  init: RequestInit,
  batasMs: number,
): Promise<Jawaban> {
  const { data: sesi } = await supabase.auth.getSession();
  const token = sesi.session?.access_token;
  if (!token) return { galat: "Sesi berakhir. Silakan masuk lagi." };

  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), batasMs);
  try {
    const res = await fetch(`${SITUS}${jalur}`, {
      ...init,
      headers: {
        ...((init.headers as Record<string, string> | undefined) ?? {}),
        Authorization: `Bearer ${token}`,
      },
      signal: pengendali.signal,
    });
    const d: unknown = await res.json().catch(() => null);
    return {
      status: res.status,
      body:
        typeof d === "object" && d !== null
          ? (d as Record<string, unknown>)
          : null,
    };
  } catch {
    return {
      galat: pengendali.signal.aborted
        ? "Server terlalu lama menjawab."
        : "Tidak bisa terhubung ke server.",
    };
  } finally {
    clearTimeout(waktu);
  }
}

function pesanDari(o: Record<string, unknown> | null, cadangan: string) {
  return o && typeof o.pesan === "string" && o.pesan ? o.pesan : cadangan;
}

// bulan: YYYY-MM-01; hari: YYYY-MM-DD (hari ini menurut zona pengguna)
export async function ambilSkor(
  bulan: string,
  hari: string,
): Promise<HasilAmbilSkor> {
  const qs = `hari=${encodeURIComponent(hari)}&bulan=${encodeURIComponent(bulan)}`;
  const h = await panggil(`/api/mobile/skor?${qs}`, {}, 30000);
  if ("galat" in h) return { ok: false, pesan: h.galat };

  const o = h.body;
  if (h.status !== 200) {
    return { ok: false, pesan: pesanDari(o, "Skor gagal dimuat.") };
  }
  if (!o || typeof o.bulan !== "string") {
    return { ok: false, pesan: "Data skor tidak lengkap." };
  }

  const s = o.skor;
  const skorValid =
    s === null ||
    (typeof s === "object" &&
      s !== null &&
      Array.isArray((s as HasilSkor).komponen));
  if (!skorValid) return { ok: false, pesan: "Data skor tidak lengkap." };

  const p = o.penjelasan as Record<string, unknown> | null | undefined;
  const penjelasan: PenjelasanSkor | null =
    p && typeof p === "object" && typeof p.teks === "string"
      ? { teks: p.teks, basi: p.basi === true }
      : null;

  return {
    ok: true,
    data: {
      bulan: o.bulan,
      skor: s as HasilSkor | null,
      sidik: typeof o.sidik === "string" ? o.sidik : null,
      penjelasan,
    },
  };
}

// Aturan kuota, pengaturan AI, dan cache penjelasan ditentukan server
export async function jelaskanSkor(bulan: string): Promise<HasilJelaskan> {
  const h = await panggil(
    "/api/mobile/skor/penjelasan",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bulan }),
    },
    60000,
  );
  if ("galat" in h) return { ok: false, pesan: h.galat };

  const o = h.body;
  if (o && o.ok === true && typeof o.teks === "string") {
    return { ok: true, teks: o.teks };
  }
  return { ok: false, pesan: pesanDari(o, "Penjelasan belum bisa dibuat.") };
}
import { supabase } from "./supabase";

export type JenisSesi = "morning" | "afternoon" | "evening";

export type DefSesi = {
  jenis: JenisSesi;
  label: string;
  fokus: string;
  pertanyaan: { kunci: string; teks: string }[];
};

export const MAKS_JAWABAN = 1500;

// Disalin dari web: dashboard/jurnal/pertanyaan.ts (kunci harus sama persis)
export const SESI: DefSesi[] = [
  {
    jenis: "morning",
    label: "Refleksi Pagi",
    fokus: "Niat untuk hari ini",
    pertanyaan: [
      { kunci: "q1", teks: "Ceritakan apa yang kamu rasakan hari ini." },
      { kunci: "q2", teks: "Apa yang ingin kamu kerjakan atau lakukan hari ini?" },
    ],
  },
  {
    jenis: "afternoon",
    label: "Refleksi Siang",
    fokus: "Cek posisi di tengah hari",
    pertanyaan: [
      { kunci: "q1", teks: "Apa yang sudah kamu lakukan atau kamu kerjakan sejauh ini?" },
      { kunci: "q2", teks: "Apa yang menghambatmu?" },
    ],
  },
  {
    jenis: "evening",
    label: "Refleksi Malam",
    fokus: "Menutup hari",
    pertanyaan: [
      { kunci: "q1", teks: "Apa hal paling berharga yang kamu pelajari hari ini?" },
      { kunci: "q2", teks: "Apa yang sudah kamu lakukan dengan baik?" },
      { kunci: "q3", teks: "Apa yang ingin kamu perbaiki besok?" },
      { kunci: "q4", teks: "Apa yang kamu syukuri?" },
    ],
  },
];

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

// Selisih jam dari UTC. Selain WITA dan WIT dianggap WIB.
const SELISIH: Record<string, number> = {
  "Asia/Makassar": 8,
  "Asia/Jayapura": 9,
};

export function tanggalLokal(zona: string): string {
  const jam = SELISIH[zona] ?? 7;
  return new Date(Date.now() + jam * 3600_000).toISOString().slice(0, 10);
}

export function tanggalPanjang(t: string): string {
  const d = new Date(`${t}T00:00:00Z`);
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function tambahHari(t: string, n: number): string {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type DataJurnal = {
  hari: string; // hari ini
  terpilih: string;
  zona: string;
  jawaban: Partial<Record<JenisSesi, Record<string, string>>>;
  strip: { tgl: string; n: number }[];
  total: number | null;
  terisiBulan: number;
};

export async function ambilJurnal(
  userId: string,
  pilihan: string | null,
): Promise<DataJurnal> {
  const { data: pref, error: galatPref } = await supabase
    .from("user_preferences")
    .select("timezone")
    .eq("user_id", userId)
    .maybeSingle();
  if (galatPref) throw galatPref;
  const zona = pref?.timezone ?? "Asia/Jakarta";
  const hari = tanggalLokal(zona);
  const terpilih = pilihan ?? hari;

  const mulaiStrip = tambahHari(hari, -6);
  const awalBulan = `${hari.slice(0, 7)}-01`;
  const dari = mulaiStrip < awalBulan ? mulaiStrip : awalBulan;

  const [rpc, hariRes] = await Promise.all([
    supabase.rpc("total_hari_jurnal"),
    supabase
      .from("journal_days")
      .select("id, local_date")
      .eq("user_id", userId)
      .or(`local_date.gte.${dari},local_date.eq.${terpilih}`),
  ]);
  if (hariRes.error) throw hariRes.error;
  const daftar = hariRes.data ?? [];

  let sesi: { day_id: string; session_type: string; answers: unknown }[] = [];
  if (daftar.length) {
    const { data, error } = await supabase
      .from("journal_sessions")
      .select("day_id, session_type, answers")
      .eq("user_id", userId)
      .in("day_id", daftar.map((h) => h.id));
    if (error) throw error;
    sesi = data ?? [];
  }

  const jumlah = (tgl: string) => {
    const h = daftar.find((x) => x.local_date === tgl);
    return h ? sesi.filter((x) => x.day_id === h.id).length : 0;
  };

  const jawaban: DataJurnal["jawaban"] = {};
  const idPilih = daftar.find((x) => x.local_date === terpilih)?.id;
  for (const s of sesi) {
    if (s.day_id === idPilih) {
      jawaban[s.session_type as JenisSesi] = (s.answers ?? {}) as Record<string, string>;
    }
  }

  return {
    hari,
    terpilih,
    zona,
    jawaban,
    strip: Array.from({ length: 7 }, (_, i) => {
      const tgl = tambahHari(mulaiStrip, i);
      return { tgl, n: jumlah(tgl) };
    }),
    total: typeof rpc.data === "number" ? rpc.data : null,
    terisiBulan: daftar.filter((h) => h.local_date >= awalBulan && jumlah(h.local_date) > 0)
      .length,
  };
}

type Hasil = { ok: boolean; pesan: string };

const GAGAL: Hasil = { ok: false, pesan: "Belum bisa menyimpan. Coba lagi." };

export async function simpanSesi(
  userId: string,
  def: DefSesi,
  mentah: Record<string, string>,
  hariTampil: string,
  zona: string,
): Promise<Hasil> {
  const jawaban: Record<string, string> = {};
  for (const p of def.pertanyaan) {
    const teks = (mentah[p.kunci] ?? "").trim().slice(0, MAKS_JAWABAN);
    if (teks) jawaban[p.kunci] = teks;
  }
  if (Object.keys(jawaban).length === 0) {
    return { ok: false, pesan: "Isi minimal satu jawaban dulu." };
  }
  if (tanggalLokal(zona) !== hariTampil) {
    return {
      ok: false,
      pesan: "Hari sudah berganti. Salin tulisanmu, tutup form, lalu muat ulang.",
    };
  }

  // Hari jurnal: ambil, atau buat kalau belum ada
  let hariId: string | undefined;
  for (let coba = 0; coba < 2 && !hariId; coba++) {
    const { data: ada, error } = await supabase
      .from("journal_days")
      .select("id")
      .eq("user_id", userId)
      .eq("local_date", hariTampil)
      .maybeSingle();
    if (error) return GAGAL;
    if (ada) {
      hariId = ada.id;
      break;
    }
    const { data: baru, error: galatBuat } = await supabase
      .from("journal_days")
      .insert({ user_id: userId, local_date: hariTampil, timezone: zona })
      .select("id")
      .single();
    if (baru) hariId = baru.id;
    else if (galatBuat?.code !== "23505") return GAGAL;
  }
  if (!hariId) return GAGAL;

  const { data: sesiAda, error: galatBaca } = await supabase
    .from("journal_sessions")
    .select("id, answers")
    .eq("user_id", userId)
    .eq("day_id", hariId)
    .eq("session_type", def.jenis)
    .maybeSingle();
  if (galatBaca) return GAGAL;

  if (sesiAda) {
    // Jawaban pertanyaan lama (ide versi dulu) dipertahankan
    const dikenal = new Set(def.pertanyaan.map((p) => p.kunci));
    const sisa = Object.fromEntries(
      Object.entries((sesiAda.answers ?? {}) as Record<string, string>).filter(
        ([k]) => !dikenal.has(k),
      ),
    );
    const { error } = await supabase
      .from("journal_sessions")
      .update({ answers: { ...sisa, ...jawaban } })
      .eq("id", sesiAda.id);
    if (error) return GAGAL;
  } else {
    const { error } = await supabase
      .from("journal_sessions")
      .insert({ user_id: userId, day_id: hariId, session_type: def.jenis, answers: jawaban });
    if (error) return GAGAL;
  }
  return { ok: true, pesan: `${def.label} tersimpan.` };
}
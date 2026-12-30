import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { SITUS_AI } from "./situs";
import { supabase } from "./supabase";

/* ====== Tipe ====== */

export type Dok = {
  document_id: string;
  goal_id: string | null;
  filename: string;
  size_bytes: number;
  page_count: number | null;
  status: string;
  status_reason: string | null;
  created_at: string;
};

export type KuotaDok = {
  used: number;
  limit: number;
  remaining: number;
  resets_at: string;
};

export type TopikDok = {
  title: string;
  description: string;
  source_pages: number[];
};

export type AnalisisDok = {
  subject: string;
  topics: TopikDok[];
  capaian: string[];
  tanggal: { date: string; description: string }[];
  konsep: string[];
  catatan: string;
  peringatan: string[];
  cakupan: string;
};

export type Berkas = { uri: string; nama: string; tipe: string };

export type Gagal = { ok: false; pesan: string; perluAktif?: boolean };

/* ====== Aturan berkas (sama dengan web) ====== */

const BATAS_BYTE = 10 * 1024 * 1024;

const TIPE_EKSTENSI: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};

/* ====== Pemanggil server ====== */

type Balasan = { status: number; json: Record<string, unknown> };

function objek(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}
function larik(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function teks(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function galatBalasan(r: Balasan, cadangan: string): Gagal {
  const e = objek(r.json.error);
  return {
    ok: false,
    pesan: teks(e.message) || cadangan,
    perluAktif: teks(e.code) === "AI_DISABLED",
  };
}

async function api(
  method: string,
  jalur: string,
  badan?: unknown,
  batasMs = 45000,
): Promise<Balasan> {
  const gagal = (status: number, message: string): Balasan => ({
    status,
    json: { error: { message } },
  });

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return gagal(401, "Sesi berakhir. Silakan masuk lagi.");

  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), batasMs);
  try {
    const res = await fetch(`${SITUS_AI}/api/mobile/dokumen${jalur}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(badan === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: badan === undefined ? undefined : JSON.stringify(badan),
      signal: pengendali.signal,
    });
    const json: unknown = await res.json().catch(() => null);
    return { status: res.status, json: objek(json) };
  } catch {
    return gagal(
      0,
      pengendali.signal.aborted
        ? "Server terlalu lama menjawab. Coba lagi."
        : "Tidak bisa terhubung ke server. Periksa koneksi internetmu.",
    );
  } finally {
    clearTimeout(waktu);
  }
}

/* ====== Daftar dan hapus ====== */

export async function muatDokumen(
  goalId: string | null,
): Promise<{ ok: true; daftar: Dok[]; kuota: KuotaDok | null } | Gagal> {
  const q = goalId ? `?goal_id=${encodeURIComponent(goalId)}&limit=50` : "?limit=50";
  const r = await api("GET", q);
  if (r.status !== 200 || !Array.isArray(r.json.items)) {
    return galatBalasan(r, "Daftar dokumen belum bisa dimuat.");
  }
  const semua = r.json.items as Dok[];
  return {
    ok: true,
    daftar: goalId ? semua : semua.filter((d) => d.goal_id === null),
    kuota: r.json.quota ? (r.json.quota as KuotaDok) : null,
  };
}

export async function hapusDokumen(docId: string): Promise<{ ok: true } | Gagal> {
  const r = await api("DELETE", `/${docId}`);
  return r.status === 200 ? { ok: true } : galatBalasan(r, "Dokumen belum bisa dihapus.");
}

/* ====== Pilih dan unggah ====== */

// null berarti pengguna batal memilih
export async function pilihBerkas(): Promise<{ ok: true; berkas: Berkas } | Gagal | null> {
  try {
    const h = await DocumentPicker.getDocumentAsync({
      type: Object.values(TIPE_EKSTENSI),
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (h.canceled) return null;
    const a = h.assets[0];
    const tipe = TIPE_EKSTENSI[a.name.split(".").pop()?.toLowerCase() ?? ""];
    if (!tipe) return { ok: false, pesan: "Format belum didukung. Pakai PDF, DOCX, atau TXT." };
    return { ok: true, berkas: { uri: a.uri, nama: a.name, tipe } };
  } catch {
    return { ok: false, pesan: "Berkas belum bisa dibuka. Coba lagi." };
  }
}

export async function unggahBerkas(
  berkas: Berkas,
  goalId: string | null,
): Promise<{ ok: true; docId: string } | Gagal> {
  let isi: ArrayBuffer;
  try {
    isi = await new File(berkas.uri).arrayBuffer();
  } catch {
    return { ok: false, pesan: "Berkas belum bisa dibaca. Coba pilih ulang." };
  }
  if (isi.byteLength < 1 || isi.byteLength > BATAS_BYTE) {
    return { ok: false, pesan: "Ukuran berkas harus lebih dari 0 dan maksimal 10 MB." };
  }

  const r = await api("POST", "", {
    filename: berkas.nama,
    mime_type: berkas.tipe,
    size_bytes: isi.byteLength,
    goal_id: goalId,
  });
  const docId = teks(r.json.document_id);
  const url = teks(r.json.upload_url);
  if (r.status !== 201 || !docId || !url) {
    return galatBalasan(r, "Unggahan belum bisa disiapkan.");
  }

  // Dikirim sebagai isi mentah, bukan multipart
  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), 120000);
  try {
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": berkas.tipe, "cache-control": "max-age=3600" },
      body: isi,
      signal: pengendali.signal,
    });
    if (res.ok) return { ok: true, docId };
  } catch {
    // ditangani di bawah
  } finally {
    clearTimeout(waktu);
  }
  return {
    ok: false,
    pesan: "Berkas gagal terunggah. Hapus entri yang belum selesai di daftar, lalu coba lagi.",
  };
}

/* ====== Proses: periksa, baca, analisis ====== */

export async function prosesDokumen(
  docId: string,
  dari: "selesai" | "ekstrak" | "analisis",
  onTahap: (tahap: string) => void,
): Promise<{ ok: true } | Gagal> {
  if (dari === "selesai") {
    onTahap("Memeriksa berkas...");
    const r = await api("POST", `/${docId}/complete-upload`);
    if (r.status !== 200) return galatBalasan(r, "Berkas belum bisa diperiksa. Coba lagi.");
  }
  if (dari !== "analisis") {
    onTahap("Membaca isi dokumen...");
    const r = await api("POST", `/${docId}/extract`);
    if (r.status !== 200 || r.json.status !== "extracted") {
      return galatBalasan(r, "Isi dokumen belum bisa dibaca.");
    }
  }
  onTahap("AI sedang membaca dokumenmu. Tunggu sebentar, jangan tutup layar ini.");
  const r = await api("POST", `/${docId}/analyze`, undefined, 90000);
  if (r.status !== 200 || r.json.status !== "awaiting_review") {
    return galatBalasan(r, "Dokumen belum bisa dianalisis.");
  }
  return { ok: true };
}

/* ====== Tinjau dan konfirmasi ====== */

export async function muatAnalisis(
  docId: string,
): Promise<{ ok: true; hasil: AnalisisDok } | Gagal> {
  const r = await api("GET", `/${docId}/extraction`);
  if (r.status !== 200 || !r.json.result) {
    return galatBalasan(r, "Hasil analisis belum bisa dimuat.");
  }
  const h = objek(r.json.result);
  const c = objek(r.json.coverage);
  return {
    ok: true,
    hasil: {
      subject: teks(h.subject).slice(0, 120),
      topics: larik(h.topics).map((m) => {
        const o = objek(m);
        return {
          title: teks(o.title),
          description: teks(o.description),
          source_pages: larik(o.source_pages).filter((x): x is number => typeof x === "number"),
        };
      }),
      capaian: larik(h.learning_outcomes).map((m) => teks(objek(m).text)).filter(Boolean),
      tanggal: larik(h.important_dates)
        .map((m) => {
          const o = objek(m);
          return { date: teks(o.date), description: teks(o.description) };
        })
        .filter((x) => x.date && x.description),
      konsep: larik(h.key_concepts).map(teks).filter(Boolean),
      catatan: teks(h.notes),
      peringatan: larik(r.json.warnings).map(teks).filter(Boolean),
      cakupan:
        typeof c.pages_total === "number" && typeof c.pages_extracted === "number"
          ? `Terbaca ${c.pages_extracted} dari ${c.pages_total} halaman.`
          : "",
    },
  };
}

export async function simpanKoreksi(
  docId: string,
  subject: string,
  topics: TopikDok[],
): Promise<{ ok: true } | Gagal> {
  const r = await api("PATCH", `/${docId}/extraction`, { subject, topics });
  return r.status === 200 ? { ok: true } : galatBalasan(r, "Koreksi belum bisa disimpan.");
}

export type TujuanDok =
  | { goal_id: string }
  | { new_goal_title: string; new_goal_target: string };

export async function konfirmasiDokumen(
  docId: string,
  tujuan: TujuanDok,
): Promise<
  | { ok: true; masuk: number; lewat: number; sudah: boolean; goalId: string | null }
  | Gagal
> {
  const r = await api("POST", `/${docId}/confirm`, tujuan);
  if (r.status !== 200) return galatBalasan(r, "Dokumen belum bisa dikonfirmasi.");
  return {
    ok: true,
    masuk: typeof r.json.inserted === "number" ? r.json.inserted : 0,
    lewat: typeof r.json.skipped === "number" ? r.json.skipped : 0,
    sudah: r.json.already === true,
    goalId: teks(r.json.goal_id) || null,
  };
}
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { aktifkanAI } from "../../lib/ai-tugas";
import type { PengaturanJadwalEd } from "../../lib/belajar-ai-ed";
import {
  hapusDokumen,
  muatDokumen,
  pilihBerkas,
  prosesDokumen,
  unggahBerkas,
  type Dok,
  type KuotaDok,
} from "../../lib/dokumen";
import { C } from "../dashboard/panel-kartu";
import { toast } from "../toast";
import TinjauDokumen from "./tinjau-dokumen";

const LABEL: Record<string, string> = {
  awaiting_upload: "Unggahan belum selesai",
  uploaded: "Siap dibaca",
  validating: "Diproses",
  queued: "Diproses",
  extracting: "Diproses",
  extracted: "Siap dianalisis",
  awaiting_review: "Perlu ditinjau",
  confirmed: "Dikonfirmasi",
  analyzed: "Dikonfirmasi",
  ready: "Dikonfirmasi",
  rejected: "Ditolak",
  failed: "Gagal",
  quarantined: "Dikarantina",
};

function ukuran(b: number) {
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

function Kecil({
  label,
  onPress,
  nonaktif,
}: {
  label: string;
  onPress: () => void;
  nonaktif?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={nonaktif}
      accessibilityRole="button"
      style={[s.tombolKecil, nonaktif && { opacity: 0.6 }]}
    >
      <Text style={s.teksKecil}>{label}</Text>
    </Pressable>
  );
}

export default function TabDokumen({
  goalId,
  onBerubah,
  ringkas = false,
  jadwal,
}: {
  jadwal?: PengaturanJadwalEd;
  goalId: string | null;
  onBerubah: (goalIdBaru: string | null) => void | Promise<unknown>;
  ringkas?: boolean;
}) {
  const [daftar, setDaftar] = useState<Dok[] | null>(null);
  const [kuota, setKuota] = useState<KuotaDok | null>(null);
  const [galatMuat, setGalatMuat] = useState("");
  const [pesan, setPesan] = useState("");
  const [tahap, setTahap] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [perluAktif, setPerluAktif] = useState<string | null>(null);
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [tinjau, setTinjau] = useState<{ id: string; nama: string } | null>(null);
  const [namaTinjau, setNamaTinjau] = useState("");

  const muat = useCallback(async () => {
    const r = await muatDokumen(goalId);
    if (!r.ok) {
      setGalatMuat(r.pesan);
      return;
    }
    setGalatMuat("");
    setDaftar(r.daftar);
    setKuota(r.kuota);
  }, [goalId]);

  useEffect(() => {
    void muat();
  }, [muat]);

  async function alur(docId: string, dari: "selesai" | "ekstrak" | "analisis") {
    setSibuk(true);
    setPesan("");
    const r = await prosesDokumen(docId, dari, setTahap);
    if (r.ok) toast.sukses("Dokumen siap ditinjau");
    else if (r.perluAktif) setPerluAktif(docId);
    else setPesan(r.pesan);
    await muat();
    setTahap("");
    setSibuk(false);
  }

  async function unggah() {
    setPesan("");
    const p = await pilihBerkas();
    if (!p) return;
    if (!p.ok) {
      setPesan(p.pesan);
      return;
    }
    setSibuk(true);
    setTahap("Mengunggah berkas...");
    const u = await unggahBerkas(p.berkas, goalId);
    if (!u.ok) {
      setPesan(u.pesan);
      await muat();
      setTahap("");
      setSibuk(false);
      return;
    }
    await alur(u.docId, "selesai");
  }

  async function aktifkan() {
    const id = perluAktif;
    if (!id) return;
    setSibuk(true);
    setTahap("Mengaktifkan AI...");
    const a = await aktifkanAI();
    if (!a.ok) {
      setPesan(a.pesan);
      setTahap("");
      setSibuk(false);
      return;
    }
    setPerluAktif(null);
    await alur(id, "analisis");
  }

  async function hapus(id: string) {
    setHapusId(null);
    setPesan("");
    setSibuk(true);
    setTahap("Menghapus dokumen...");
    const r = await hapusDokumen(id);
    if (r.ok) toast.sukses("Dokumen dihapus");
    else setPesan(r.pesan);
    await muat();
    setTahap("");
    setSibuk(false);
  }

  const habis = kuota !== null && kuota.remaining <= 0;

  return (
    <View style={ringkas ? { gap: 8 } : s.panel}>
      <Text style={s.judul}>
        {ringkas ? "Atau buat dari dokumen" : "Dokumen belajar"}
      </Text>
      <Text style={s.kecil}>
        Unggah silabus atau modul (PDF, DOCX, atau TXT, maksimal 10 MB). AI menganalisisnya,
        lalu kamu memeriksa hasilnya sebelum ada topik yang disimpan.
      </Text>
      {kuota ? (
        <Text style={s.kecil}>
          Jatah unggah hari ini: {kuota.remaining} dari {kuota.limit} tersisa. Dokumen yang
          dihapus tetap dihitung.
        </Text>
      ) : null}

      <Pressable
        onPress={unggah}
        disabled={sibuk || habis}
        accessibilityRole="button"
        style={[s.tombolUtama, (sibuk || habis) && { opacity: 0.6 }]}
      >
        <Text style={s.teksUtama}>{sibuk ? "Memproses..." : "Unggah dokumen"}</Text>
      </Pressable>

      {tahap ? <Text style={s.kotak}>{tahap}</Text> : null}
      {pesan ? <Text accessibilityRole="alert" style={s.kotak}>{pesan}</Text> : null}
      {galatMuat ? (
        <>
          <Text accessibilityRole="alert" style={s.kotak}>{galatMuat}</Text>
          <Kecil label="Coba lagi" onPress={() => void muat()} />
        </>
      ) : null}

      {perluAktif ? (
        <View style={s.kartu}>
          <Text style={s.nama}>Aktifkan AI untuk menganalisis dokumen</Text>
          <Text style={s.kecil}>
            Fitur ini memakai Google Gemini. Yang dikirim: teks hasil bacaan dokumen (sampai
            100.000 karakter pertama), tanpa nama berkas.
          </Text>
          <View style={s.aksi}>
            <Kecil label="Batal" nonaktif={sibuk} onPress={() => setPerluAktif(null)} />
            <Kecil label="Aktifkan AI" nonaktif={sibuk} onPress={aktifkan} />
          </View>
        </View>
      ) : null}

      {daftar === null ? (
        galatMuat ? null : <Text style={s.kecil}>Memuat dokumen...</Text>
      ) : daftar.length === 0 ? (
        ringkas ? null : <Text style={s.kotak}>Belum ada dokumen.</Text>
      ) : (
        daftar.map((d) => (
          <View key={d.document_id} style={s.kartu}>
            <Text style={s.nama}>{d.filename}</Text>
            <Text style={s.kecil}>
              {ukuran(d.size_bytes)}
              {d.page_count ? ` · ${d.page_count} halaman` : ""}
              {` · ${LABEL[d.status] ?? d.status}`}
            </Text>
            {["rejected", "failed", "quarantined"].includes(d.status) && d.status_reason ? (
              <Text style={s.kecil}>Alasan: {d.status_reason}</Text>
            ) : null}
            <View style={s.aksi}>
              {d.status === "awaiting_review" ? (
                <Kecil
                  label="Tinjau hasil"
                  nonaktif={sibuk}
                  onPress={() => {
                    setNamaTinjau(d.filename);
                    setTinjau({ id: d.document_id, nama: d.filename });
                  }}
                />
              ) : null}
              {d.status === "uploaded" ? (
                <Kecil label="Lanjutkan" nonaktif={sibuk} onPress={() => void alur(d.document_id, "ekstrak")} />
              ) : null}
              {d.status === "extracted" ? (
                <Kecil label="Analisis dengan AI" nonaktif={sibuk} onPress={() => void alur(d.document_id, "analisis")} />
              ) : null}
              {hapusId === d.document_id ? (
                <>
                  <Kecil label="Ya, hapus" nonaktif={sibuk} onPress={() => void hapus(d.document_id)} />
                  <Kecil label="Batal" onPress={() => setHapusId(null)} />
                </>
              ) : (
                <Kecil label="Hapus" nonaktif={sibuk} onPress={() => setHapusId(d.document_id)} />
              )}
            </View>
          </View>
        ))
      )}

      <TinjauDokumen
        docId={tinjau?.id ?? null}
        namaFile={namaTinjau}
        goalId={goalId}
        jadwal={jadwal}
        onTutup={() => setTinjau(null)}
        onTersimpan={async (id) => {
          void muat();
          await onBerubah(id);
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  panel: {
    padding: 14,
    gap: 8,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  judul: { fontSize: 16, fontWeight: "600", color: C.snow },
  kecil: { fontSize: 12, lineHeight: 17, color: C.mist },
  nama: { fontSize: 14, fontWeight: "500", color: C.snow },
  kotak: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.line, fontSize: 13, color: C.snow },
  kartu: { gap: 6, padding: 12, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.04)" },
  aksi: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tombolKecil: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksKecil: { fontSize: 12, fontWeight: "600", color: C.snow },
  tombolUtama: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: C.aqua,
  },
  teksUtama: { fontSize: 14, fontWeight: "600", color: C.ink },
});
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { formatTanggalPendek } from "../../lib/belajar";
import {
    JADWAL_AWAL,
    periksaPengaturan,
    type PengaturanJadwalEd,
} from "../../lib/belajar-ai-ed";
import { C } from "../dashboard/panel-kartu";
import { toast } from "../toast";
import { LembarBawah } from "../tugas/lembar-bawah";
import { kolom } from "./editor-topik";
import LangkahRencana from "./langkah-rencana";

const ISIAN = [
  { kunci: "jamMulai", label: "Jam belajar dari (JJ:MM)", maks: 5 },
  { kunci: "jamSelesai", label: "Sampai jam (JJ:MM)", maks: 5 },
  { kunci: "durasi", label: "Durasi tiap sesi (menit, 15 sampai 240)", maks: 3 },
  { kunci: "maksHari", label: "Maksimal belajar per hari (menit)", maks: 3 },
] as const;

export default function PanelRencanaAI({
  terbuka,
  goalId,
  targetDate,
  menitMingguan,
  onTutup,
  onTersimpan,
}: {
  terbuka: boolean;
  goalId: string;
  targetDate: string | null;
  menitMingguan: number | null;
  onTutup: () => void;
  onTersimpan: () => void | Promise<unknown>;
}) {
  const [jadwal, setJadwal] = useState<PengaturanJadwalEd>(JADWAL_AWAL);
  const [jalan, setJalan] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");
  const hasil = useRef<string | null>(null);

  function tutup() {
    if (!sibuk) onTutup();
  }

  // Dijalankan setelah panel selesai menutup
  function reset() {
    const h = hasil.current;
    hasil.current = null;
    setJalan(false);
    setSibuk(false);
    setPesan("");
    if (h) {
      toast.sukses(h);
      Promise.resolve(onTersimpan()).catch(() => {});
    }
  }

  function susun() {
    const salah = periksaPengaturan(jadwal);
    if (salah) {
      setPesan(salah);
      return;
    }
    setPesan("");
    setJalan(true);
  }

  return (
    <LembarBawah terbuka={terbuka} onTutup={tutup} onSelesaiTutup={reset}>
      <View style={s.kepala}>
        <Text style={s.judul}>Susun rencana dengan AI</Text>
        <Text style={s.ket}>
          {jalan
            ? "Cek dan ubah dulu sebelum disimpan."
            : "AI menyusun topik dan jadwal belajar untuk tujuan ini."}
        </Text>
      </View>

      {jalan ? (
        <LangkahRencana
          goalId={goalId}
          jadwal={jadwal}
          pengantar="Jadwal dicek lagi saat disimpan."
          labelBatal="Batal"
          onSibuk={setSibuk}
          onSelesai={(p) => {
            hasil.current = p ?? null;
            onTutup();
          }}
        />
      ) : (
        <>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={s.isi}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            <Text style={s.ket}>
              {targetDate
                ? `Jadwal disusun sampai tanggal target (${formatTanggalPendek(targetDate)}).`
                : "Tujuan ini belum punya tanggal target, jadi jadwal disusun untuk 60 hari ke depan."}
              {menitMingguan != null
                ? ` Total per minggu dibatasi ${menitMingguan} menit.`
                : ""}
            </Text>
            <Text style={s.ket}>
              Yang dikirim ke Google Gemini: judul, target, dan kriteria tujuan,
              daftar topik beserta estimasinya, dan jam kosongmu.
            </Text>
            {ISIAN.map((x) => (
              <View key={x.kunci}>
                <Text style={s.ket}>{x.label}</Text>
                <TextInput
                  value={jadwal[x.kunci]}
                  onChangeText={(v) => setJadwal((a) => ({ ...a, [x.kunci]: v }))}
                  maxLength={x.maks}
                  keyboardType={
                    x.maks === 5 ? "numbers-and-punctuation" : "number-pad"
                  }
                  style={[kolom, { marginTop: 4 }]}
                />
              </View>
            ))}
            {pesan ? (
              <Text accessibilityRole="alert" style={s.galat}>
                {pesan}
              </Text>
            ) : null}
          </ScrollView>

          <View style={s.kaki}>
            <Pressable onPress={tutup} accessibilityRole="button" style={[s.tombol, s.garis]}>
              <Text style={s.teksGaris}>Batal</Text>
            </Pressable>
            <Pressable onPress={susun} accessibilityRole="button" style={[s.tombol, s.utama]}>
              <Text style={s.teksUtama}>Susun rencana</Text>
            </Pressable>
          </View>
        </>
      )}
    </LembarBawah>
  );
}

const s = StyleSheet.create({
  kepala: {
    gap: 2,
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  judul: { fontSize: 18, fontWeight: "600", color: C.snow },
  ket: { fontSize: 12, lineHeight: 17, color: C.mist },
  isi: { padding: 20, gap: 12 },
  galat: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.line, fontSize: 13, color: C.snow },
  kaki: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  tombol: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 999 },
  garis: { borderWidth: 1, borderColor: C.line },
  utama: { backgroundColor: C.aqua },
  teksGaris: { fontSize: 14, fontWeight: "600", color: C.snow },
  teksUtama: { fontSize: 14, fontWeight: "600", color: C.ink },
});
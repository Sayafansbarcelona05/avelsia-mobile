import { useRouter } from "expo-router";
import { useState } from "react";
import {
    Image,
    KeyboardAvoidingView,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { C } from "../components/dashboard/panel-kartu";
import { kirimLaporan, pilihGambar, type Gambar } from "../lib/lapor-bug";

const KATEGORI = [
  { nilai: "jadwal", label: "Jadwal" },
  { nilai: "tugas", label: "Tugas" },
  { nilai: "keuangan", label: "Keuangan" },
  { nilai: "lainnya", label: "Lainnya" },
];

const KOSONG = { judul: "", kategori: "", deskripsi: "", langkah: "" };

export default function LaporBug() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [f, setF] = useState(KOSONG);
  const [gambar, setGambar] = useState<Gambar | null>(null);
  const [pesan, setPesan] = useState("");
  const [sukses, setSukses] = useState("");
  const [sibuk, setSibuk] = useState(false);

  const ubah = (p: Partial<typeof KOSONG>) => setF((a) => ({ ...a, ...p }));

  async function pilih() {
    setPesan("");
    const h = await pilihGambar();
    if (!h) return;
    if (h.ok) setGambar(h.gambar);
    else setPesan(h.pesan);
  }

  async function kirim() {
    if (sibuk) return;
    setPesan("");
    setSibuk(true);
    const h = await kirimLaporan(f, gambar);
    setSibuk(false);
    if (!h.ok) {
      setPesan(h.pesan);
      return;
    }
    setF(KOSONG);
    setGambar(null);
    setSukses(
      h.gambarGagal
        ? "Laporan tersimpan, tetapi tangkapan layarnya gagal terunggah."
        : "Laporan terkirim. Terima kasih sudah membantu memperbaiki Avelsia.",
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[s.layar, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          style={s.tombolKembali}
          hitSlop={8}
        >
          <Svg
            width={18}
            height={18}
            viewBox="0 0 24 24"
            fill="none"
            stroke={C.snow}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="m15 18-6-6 6-6" />
          </Svg>
        </Pressable>
        <Text style={s.judul}>Lapor bug</Text>
      </View>

      <ScrollView
        contentContainerStyle={[s.isi, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        {sukses ? (
          <>
            <Text style={s.kotak}>{sukses}</Text>
            <Pressable onPress={() => setSukses("")} accessibilityRole="button" style={s.tombolGaris}>
              <Text style={s.teks}>Kirim laporan lain</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={s.label}>Masalahnya di bagian mana?</Text>
            <View style={s.baris}>
              {KATEGORI.map((k) => {
                const aktif = f.kategori === k.nilai;
                return (
                  <Pressable
                    key={k.nilai}
                    onPress={() => ubah({ kategori: k.nilai })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: aktif }}
                    style={[s.tombolGaris, aktif && s.aktif]}
                  >
                    <Text style={[s.teks, aktif && { color: C.ink }]}>{k.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={s.label}>Judul singkat</Text>
            <TextInput
              value={f.judul}
              onChangeText={(v) => ubah({ judul: v })}
              editable={!sibuk}
              maxLength={120}
              placeholder="Misalnya: Tugas tidak tersimpan"
              placeholderTextColor={C.mist}
              style={s.input}
            />

            <Text style={s.label}>Apa yang terjadi?</Text>
            <TextInput
              value={f.deskripsi}
              onChangeText={(v) => ubah({ deskripsi: v })}
              editable={!sibuk}
              maxLength={3000}
              multiline
              textAlignVertical="top"
              style={[s.input, { minHeight: 120 }]}
            />

            <Text style={s.label}>Langkah mengulang masalah (opsional)</Text>
            <TextInput
              value={f.langkah}
              onChangeText={(v) => ubah({ langkah: v })}
              editable={!sibuk}
              maxLength={2000}
              multiline
              textAlignVertical="top"
              style={[s.input, { minHeight: 80 }]}
            />

            {gambar ? <Image source={{ uri: gambar.uri }} style={s.pratinjau} resizeMode="contain" /> : null}
            <View style={s.baris}>
              <Pressable onPress={pilih} disabled={sibuk} accessibilityRole="button" style={s.tombolGaris}>
                <Text style={s.teks}>{gambar ? "Ganti gambar" : "Tambah tangkapan layar"}</Text>
              </Pressable>
              {gambar ? (
                <Pressable onPress={() => setGambar(null)} disabled={sibuk} accessibilityRole="button" style={s.tombolGaris}>
                  <Text style={s.teks}>Hapus gambar</Text>
                </Pressable>
              ) : null}
            </View>

            {pesan ? <Text accessibilityRole="alert" style={s.kotak}>{pesan}</Text> : null}

            <Pressable
              onPress={kirim}
              disabled={sibuk}
              accessibilityRole="button"
              style={[s.tombolUtama, sibuk && { opacity: 0.6 }]}
            >
              <Text style={s.teksUtama}>{sibuk ? "Mengirim..." : "Kirim laporan"}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  layar: { flex: 1, backgroundColor: C.ink },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  judul: { fontSize: 16, fontWeight: "600", color: C.snow },
  tombolKembali: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  isi: { paddingHorizontal: 20, paddingTop: 8, gap: 10 },
  label: { marginTop: 6, fontSize: 13, fontWeight: "600", color: C.snow },
  teks: { fontSize: 13, fontWeight: "600", color: C.snow },
  baris: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  input: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    fontSize: 14,
    color: C.snow,
  },
  tombolGaris: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  aktif: { backgroundColor: C.aqua, borderColor: C.aqua },
  kotak: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.line, fontSize: 13, color: C.snow },
  pratinjau: { width: "100%", height: 180, borderRadius: 12, backgroundColor: C.surface },
  tombolUtama: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: C.aqua },
  teksUtama: { fontSize: 14, fontWeight: "600", color: C.ink },
});
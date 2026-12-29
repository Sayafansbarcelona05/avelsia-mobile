import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { tanggalLokal } from "../../lib/jurnal";
import { supabase } from "../../lib/supabase";
import { C } from "../dashboard/panel-kartu";
import { toast } from "../toast";
import { LembarBawah } from "../tugas/lembar-bawah";

export default function TulisBebas({
  userId,
  tanggal,
  hari,
  zona,
  onTersimpan,
}: {
  userId: string;
  tanggal: string;
  hari: string;
  zona: string;
  onTersimpan: () => void;
}) {
  const [simpanan, setSimpanan] = useState<{ tgl: string; teks: string } | null>(null);
  const [teks, setTeks] = useState("");
  const [terbuka, setTerbuka] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");

  const muat = useCallback(async () => {
    const { data, error } = await supabase
      .from("journal_days")
      .select("catatan_bebas")
      .eq("user_id", userId)
      .eq("local_date", tanggal)
      .maybeSingle();
    if (!error) setSimpanan({ tgl: tanggal, teks: data?.catatan_bebas ?? "" });
  }, [userId, tanggal]);

  useFocusEffect(
    useCallback(() => {
      muat();
    }, [muat]),
  );

  // null = belum termuat, supaya tulisan lama tidak tertimpa isian kosong
  const awal = simpanan?.tgl === tanggal ? simpanan.teks : null;
  const bisaIsi = tanggal === hari;

  async function simpan() {
    if (sibuk || awal === null) return;
    const isi = teks.trim();
    if (isi === awal) return setTerbuka(false);
    if (tanggalLokal(zona) !== tanggal) {
      return setPesan("Hari sudah berganti. Salin tulisanmu lalu muat ulang.");
    }
    setSibuk(true);
    setPesan("");

    const { data: ada, error: galatBaca } = await supabase
      .from("journal_days")
      .select("id")
      .eq("user_id", userId)
      .eq("local_date", tanggal)
      .maybeSingle();

    let gagal = !!galatBaca;
    if (!gagal && ada) {
      // Tulisan berubah, kesimpulan lama dikosongkan (sama seperti web)
      const { error } = await supabase
        .from("journal_days")
        .update({ catatan_bebas: isi || null, conclusion: null, conclusion_at: null })
        .eq("id", ada.id);
      gagal = !!error;
    } else if (!gagal) {
      const { error } = await supabase
        .from("journal_days")
        .insert({ user_id: userId, local_date: tanggal, timezone: zona, catatan_bebas: isi });
      gagal = !!error;
    }

    setSibuk(false);
    if (gagal) return setPesan("Belum bisa menyimpan. Coba lagi.");
    setSimpanan({ tgl: tanggal, teks: isi });
    setTerbuka(false);
    toast.sukses("Tulisan tersimpan.");
    onTersimpan();
  }

  return (
    <View style={s.kartu}>
      <View style={{ flex: 1 }}>
        <Text style={s.judul}>Tulis bebas</Text>
        <Text style={s.kecil} numberOfLines={1}>
          {awal || "Tulis apa saja yang ada di pikiranmu"}
        </Text>
      </View>
      {awal !== null && (bisaIsi || awal) ? (
        <Pressable
          onPress={() => {
            setTeks(awal);
            setPesan("");
            setTerbuka(true);
          }}
          style={s.tombol}
        >
          <Text style={s.teksTombol}>{!bisaIsi ? "Lihat" : awal ? "Ubah" : "Tulis"}</Text>
        </Pressable>
      ) : null}

      <LembarBawah
        terbuka={terbuka}
        onTutup={() => {
          if (!sibuk) setTerbuka(false);
        }}
        onSelesaiTutup={() => setPesan("")}
      >
        <ScrollView
          style={{ flexShrink: 1 }}
          contentContainerStyle={s.isi}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={s.judulForm}>Tulis bebas</Text>
          {bisaIsi ? (
            <>
              <TextInput
                value={teks}
                onChangeText={setTeks}
                maxLength={5000}
                multiline
                editable={!sibuk}
                textAlignVertical="top"
                accessibilityLabel="Tulis bebas"
                style={s.input}
              />
              <Text style={s.kecil}>Ikut dibaca AI saat kamu membuat kesimpulan harian.</Text>
              {pesan ? <Text style={s.galat}>{pesan}</Text> : null}
              <Pressable
                onPress={simpan}
                disabled={sibuk}
                style={[s.utama, sibuk && { opacity: 0.6 }]}
              >
                <Text style={s.teksUtama}>{sibuk ? "Menyimpan..." : "Simpan"}</Text>
              </Pressable>
            </>
          ) : (
            <Text style={s.baca}>{awal}</Text>
          )}
        </ScrollView>
      </LembarBawah>
    </View>
  );
}

const s = StyleSheet.create({
  kartu: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  judul: { fontSize: 15, fontWeight: "600", color: C.snow },
  kecil: { marginTop: 4, fontSize: 12, color: C.mist },
  tombol: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksTombol: { fontSize: 12, fontWeight: "600", color: C.snow },
  isi: { padding: 20, gap: 12 },
  judulForm: { fontSize: 18, fontWeight: "600", color: C.snow },
  input: {
    height: 220,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.ink,
    padding: 14,
    fontSize: 14,
    color: C.snow,
  },
  galat: { fontSize: 13, color: C.lilac },
  utama: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: C.aqua,
  },
  teksUtama: { fontSize: 14, fontWeight: "600", color: C.ink },
  baca: { fontSize: 14, lineHeight: 21, color: C.snow },
});
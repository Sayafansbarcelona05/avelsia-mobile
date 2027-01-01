import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SITUS } from "../../lib/situs";
import { supabase } from "../../lib/supabase";

type Penggunaan = {
  periode: "day" | "month";
  batas: number | null;
  terpakai: number;
  sisa: number | null;
  reset: string;
};

export default function KartuPenggunaan() {
  const [data, setData] = useState<Penggunaan | null>(null);
  const [galat, setGalat] = useState(false);

  const muat = useCallback(async () => {
    setGalat(false);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch(`${SITUS}/api/mobile/penggunaan`, {
        headers: { Authorization: `Bearer ${session?.access_token ?? ""}` },
      });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as Penggunaan);
    } catch {
      setGalat(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      muat();
    }, [muat]),
  );

  const persen =
    data && data.batas !== null
      ? data.batas > 0
        ? Math.min(100, (data.terpakai / data.batas) * 100)
        : 100
      : 0;

  return (
    <View style={{ gap: 8 }}>
      <Text style={s.judul}>Penggunaan</Text>
      <View style={s.kartu}>
        {data ? (
          <>
            <Text style={s.isi}>
              Unggah dokumen {data.periode === "month" ? "bulan" : "hari"} ini:{" "}
              {data.batas === null
                ? `${data.terpakai} terpakai (tanpa batas)`
                : `${data.terpakai} dari ${data.batas} terpakai, sisa ${data.sisa}`}
            </Text>
            {data.batas !== null ? (
              <View style={s.jalur}>
                <View style={[s.terisi, { width: `${persen}%` }]} />
              </View>
            ) : null}
            <Text style={s.kecil}>Jatah direset {data.reset}.</Text>
          </>
        ) : galat ? (
          <Pressable onPress={muat} accessibilityRole="button">
            <Text style={s.kecil}>
              Data penggunaan gagal dimuat. Ketuk untuk coba lagi.
            </Text>
          </Pressable>
        ) : (
          <Text style={s.kecil}>Memuat...</Text>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  judul: {
    fontSize: 13,
    fontWeight: "600",
    color: "#AAB4D0",
    paddingHorizontal: 4,
  },
  kartu: {
    gap: 8,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#1B2440",
    backgroundColor: "#0F1527",
  },
  isi: { fontSize: 14, lineHeight: 20, color: "#F5F7FF" },
  kecil: { fontSize: 12, color: "#AAB4D0" },
  jalur: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    backgroundColor: "#080B16",
  },
  terisi: { height: 8, borderRadius: 4, backgroundColor: "#32D9FF" },
});
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { C } from "../dashboard/panel-kartu";

const LANGKAH = [
  {
    judul: "Pecah tujuan jadi topik",
    isi: "Tekan “Tambah topik” untuk menulis sendiri, atau “Tambah topik dengan AI” supaya dibuatkan otomatis. Topik yang besar bisa dipecah lagi jadi sub topik lewat “Kelola topik”.",
  },
  {
    judul: "Buat sesi belajar",
    isi: "Buka tab “Sesi belajar” untuk menjadwalkan kapan kamu belajar tiap topik.",
  },
  {
    judul: "Jalankan timer",
    isi: "Saat mulai belajar, jalankan timer pada sesi. Waktu belajarmu terhitung otomatis dan progres topik ikut naik.",
  },
  {
    judul: "Selesaikan, lalu tes",
    isi: "Setelah sesi selesai, tombol tes muncul di “Kelola topik” untuk topik itu, supaya kamu bisa mengecek apakah sudah paham.",
  },
];

export default function PanduanSingkat({
  topikKosong,
}: {
  topikKosong: boolean;
}) {
  // Terbuka otomatis selama belum ada topik, seperti di web
  const [buka, setBuka] = useState(topikKosong);
  useEffect(() => {
    setBuka(topikKosong);
  }, [topikKosong]);

  return (
    <View style={s.kotak}>
      <Pressable
        onPress={() => setBuka(!buka)}
        accessibilityRole="button"
        accessibilityState={{ expanded: buka }}
        style={s.kepala}
      >
        <View style={s.ikon}>
          <Svg
            width={16}
            height={16}
            viewBox="0 0 24 24"
            fill="none"
            stroke={C.aqua}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Circle cx="12" cy="12" r="9" />
            <Path d="M12 11v5M12 8h.01" />
          </Svg>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.judul}>Panduan singkat: cara belajar di sini</Text>
          <Text style={s.sub}>Bingung mulai dari mana? Ikuti 4 langkah ini.</Text>
        </View>
        <Svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="none"
          stroke={C.mist}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transform: [{ rotate: buka ? "180deg" : "0deg" }] }}
        >
          <Path d="M6 9l6 6 6-6" />
        </Svg>
      </Pressable>

      {buka ? (
        <View style={s.isi}>
          {LANGKAH.map((l, i) => (
            <View key={l.judul} style={s.langkah}>
              <View style={s.nomor}>
                <Text style={s.teksNomor}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.judulLangkah}>{l.judul}</Text>
                <Text style={s.teksLangkah}>{l.isi}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  kotak: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    backgroundColor: "rgba(255,255,255,0.04)",
    overflow: "hidden",
  },
  kepala: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  ikon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(50,217,255,0.15)",
  },
  judul: { fontSize: 14, fontWeight: "600", color: C.snow },
  sub: { fontSize: 12, color: C.mist, marginTop: 2 },
  isi: {
    gap: 12,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  langkah: { flexDirection: "row", gap: 12 },
  nomor: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(50,217,255,0.15)",
  },
  teksNomor: { fontSize: 12, fontWeight: "700", color: C.aqua },
  judulLangkah: { fontSize: 13, fontWeight: "600", color: C.snow },
  teksLangkah: { fontSize: 12, lineHeight: 18, color: C.mist, marginTop: 2 },
});
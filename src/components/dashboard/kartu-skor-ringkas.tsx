import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import type { DataDashboard } from "../../lib/dashboard";
import { ambilSkor, type HasilSkor } from "../../lib/skor";
import { C, PanelKartu } from "./panel-kartu";

function labelSkor(skor: number) {
  if (skor >= 80) return "Sangat baik";
  if (skor >= 60) return "Baik";
  if (skor >= 40) return "Cukup";
  return "Perlu perhatian";
}

export default function KartuSkorRingkas({ data }: { data: DataDashboard }) {
  const [hasil, setHasil] = useState<HasilSkor | null>(null);
  const [status, setStatus] = useState<"memuat" | "siap" | "galat">("memuat");

  useEffect(() => {
    let aktif = true;
    ambilSkor(`${data.hariIni.slice(0, 7)}-01`, data.hariIni).then((h) => {
      if (!aktif) return;
      if (!h.ok || !h.data.skor) return setStatus("galat");
      setHasil(h.data.skor);
      setStatus("siap");
    });
    return () => {
      aktif = false;
    };
  }, [data]);

  const skor = hasil?.skor ?? null;

  return (
    <PanelKartu judul="Skor Keuangan" sub="Bulan ini" rute="/keuangan">
      {status === "memuat" ? (
        <ActivityIndicator color={C.aqua} />
      ) : status === "galat" || !hasil ? (
        <Text style={s.galat}>Skor gagal dimuat. Tarik layar ke bawah untuk memuat ulang.</Text>
      ) : skor !== null ? (
        <View style={s.kotakSkor}>
          <Svg width={144} height={144} viewBox="0 0 120 120" style={s.dekor} opacity={0.2}>
            {[50, 32, 14].map((r) => (
              <Circle key={r} cx={60} cy={60} r={r} fill="none" stroke={C.ink} strokeWidth={3} />
            ))}
          </Svg>
          <View>
            <Text style={s.angka}>
              {skor}
              <Text style={s.seratus}> /100</Text>
            </Text>
            <Text style={s.label}>{labelSkor(skor)}</Text>
          </View>
          <View>
            <View style={s.barisCakupan}>
              <Text style={s.cakupan}>Cakupan data</Text>
              <Text style={[s.cakupan, { fontWeight: "600" }]}>{hasil.cakupan}%</Text>
            </View>
            <View style={s.trek}>
              <View style={[s.isiTrek, { width: `${hasil.cakupan}%` }]} />
            </View>
          </View>
        </View>
      ) : (
        <View style={s.kosong}>
          <Text style={s.judulKosong}>Data belum cukup</Text>
          <Text style={s.deskKosong}>
            Catat lebih banyak transaksi agar skor bisa dihitung. Cakupan data baru {hasil.cakupan}%.
          </Text>
        </View>
      )}
    </PanelKartu>
  );
}

const s = StyleSheet.create({
  galat: { fontSize: 14, color: C.snow },
  kotakSkor: {
    gap: 20,
    padding: 20,
    borderRadius: 16,
    backgroundColor: C.lilac,
    overflow: "hidden",
  },
  dekor: { position: "absolute", right: -32, bottom: -32 },
  angka: { fontSize: 48, fontWeight: "600", color: C.ink },
  seratus: { fontSize: 14, fontWeight: "500", color: C.ink },
  label: { marginTop: 4, fontSize: 14, fontWeight: "600", color: C.ink },
  barisCakupan: { flexDirection: "row", justifyContent: "space-between" },
  cakupan: { fontSize: 11, color: C.ink },
  trek: {
    height: 6,
    marginTop: 6,
    borderRadius: 3,
    backgroundColor: "rgba(8,11,22,0.15)",
    overflow: "hidden",
  },
  isiTrek: { height: 6, borderRadius: 3, backgroundColor: C.ink },
  kosong: { padding: 20, borderRadius: 16, backgroundColor: C.baris },
  judulKosong: { fontSize: 20, fontWeight: "600", color: C.snow },
  deskKosong: { marginTop: 6, fontSize: 12, lineHeight: 18, color: C.mist },
});
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { namaBulan } from "../../lib/keuangan";
import { ambilSkor, jelaskanSkor, type DataSkor, type KomponenSkor } from "../../lib/skor";
import { C } from "../dashboard/panel-kartu";

type Tahap =
  | { tahap: "memuat" }
  | { tahap: "galat"; pesan: string }
  | { tahap: "siap"; data: DataSkor };

const R = 52;
const KELILING = 2 * Math.PI * R;

function Cincin({ skor }: { skor: number | null }) {
  return (
    <View style={s.cincin}>
      <Svg width={112} height={112} viewBox="0 0 120 120" style={s.putar}>
        <Circle cx={60} cy={60} r={R} fill="none" stroke={C.line} strokeWidth={10} />
        {skor !== null && skor > 0 ? (
          <Circle
            cx={60}
            cy={60}
            r={R}
            fill="none"
            stroke={C.lilac}
            strokeWidth={10}
            strokeLinecap="round"
            strokeDasharray={`${(Math.min(skor, 100) / 100) * KELILING} ${KELILING}`}
          />
        ) : null}
      </Svg>
      <View style={s.tengahCincin}>
        <Text style={s.angkaCincin}>{skor ?? "–"}</Text>
        <Text style={s.catat}>dari 100</Text>
      </View>
    </View>
  );
}

function Baris({ k }: { k: KomponenSkor }) {
  const [buka, setBuka] = useState(false);
  const ada = k.skor !== null;
  return (
    <Pressable onPress={() => setBuka(!buka)} accessibilityRole="button" style={s.komponen}>
      <View style={s.barisSpasi}>
        <Text style={[s.teksKomponen, !ada && { color: C.mist }]}>{k.label}</Text>
        <Text style={[s.nilaiKomponen, !ada && { color: C.mist, fontWeight: "400" }]}>
          {ada ? k.skor : "Belum dihitung"} {buka ? "⌄" : "›"}
        </Text>
      </View>
      <View style={s.trek}>
        <View style={[s.isiTrek, { width: `${k.skor ?? 0}%` }]} />
      </View>
      {buka ? (
        <Text style={s.catat}>
          Bobot {k.bobot}%. {ada ? k.detail : k.alasan}
        </Text>
      ) : null}
    </Pressable>
  );
}

// bulan: YYYY-MM-01 yang sedang tampil; hariIni: YYYY-MM-DD menurut zona pengguna
// pemicu: nilai apa pun yang berubah setiap data Keuangan dimuat ulang
export default function KartuSkor({
  bulan,
  hariIni,
  pemicu,
}: {
  bulan: string;
  hariIni: string;
  pemicu?: unknown;
}) {
  const [buka, setBuka] = useState(false);
  const [muat, setMuat] = useState<Tahap>({ tahap: "memuat" });
  const [coba, setCoba] = useState(0);
  const [teks, setTeks] = useState<string | null>(null);
  const [basi, setBasi] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;
    // Tetap tampilkan isi lama saat segar ulang bulan yang sama
    setMuat((m) =>
      m.tahap === "siap" && m.data.bulan === bulan ? m : { tahap: "memuat" },
    );
    ambilSkor(bulan, hariIni).then((h) => {
      if (batal) return;
      if (!h.ok) {
        setMuat({ tahap: "galat", pesan: h.pesan });
        return;
      }
      setMuat({ tahap: "siap", data: h.data });
      setTeks(h.data.penjelasan?.teks ?? null);
      setBasi(h.data.penjelasan?.basi ?? false);
      setPesan(null);
    });
    return () => {
      batal = true;
    };
  }, [bulan, hariIni, pemicu, coba]);

  async function jelaskan() {
    if (sibuk) return;
    setSibuk(true);
    setPesan(null);
    const h = await jelaskanSkor(bulan);
    setSibuk(false);
    if (h.ok) {
      setTeks(h.teks);
      setBasi(false);
    } else {
      setPesan(h.pesan);
    }
  }

  const hasil = muat.tahap === "siap" ? muat.data.skor : null;
  const skor = hasil?.skor ?? null;

  return (
    <View style={s.kartu}>
      <Pressable
        onPress={() => setBuka(!buka)}
        accessibilityRole="button"
        accessibilityState={{ expanded: buka }}
        style={s.barisSpasi}
      >
        <View style={{ flex: 1 }}>
          <Text style={s.labelTebal}>Skor Keuangan</Text>
          <Text style={s.kecil}>{namaBulan(bulan)}</Text>
        </View>
        {muat.tahap === "memuat" ? (
          <ActivityIndicator size="small" color={C.aqua} />
        ) : (
          <Text style={s.skorRingkas}>{skor ?? "–"}</Text>
        )}
        <Text style={s.panah}>{buka ? "⌄" : "›"}</Text>
      </Pressable>

      {buka && muat.tahap === "galat" ? (
        <View style={{ gap: 8 }}>
          <Text style={s.redup}>{muat.pesan}</Text>
          <Pressable onPress={() => setCoba((n) => n + 1)} style={s.tombol}>
            <Text style={s.teksTombol}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : null}

      {buka && muat.tahap === "siap" && !hasil ? (
        <Text style={s.redup}>Skor belum bisa dihitung untuk bulan ini.</Text>
      ) : null}

      {buka && hasil ? (
        <View style={{ gap: 14 }}>
          <View style={s.ringkasan}>
            <Cincin skor={skor} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.labelTebal}>
                {skor === null
                  ? "Data belum cukup"
                  : skor >= 80
                    ? "Sangat baik"
                    : skor >= 60
                      ? "Baik"
                      : skor >= 40
                        ? "Cukup"
                        : "Perlu perhatian"}
              </Text>
              <Text style={s.kecil}>Cakupan data {hasil.cakupan}%</Text>
              {skor === null ? (
                <Text style={s.catat}>Catat lebih banyak transaksi.</Text>
              ) : null}
            </View>
          </View>

          <View>
            {hasil.komponen.map((k) => (
              <Baris key={k.kunci} k={k} />
            ))}
          </View>

          {skor !== null ? (
            <View style={s.blokAi}>
              <View style={s.ikonAi}>
                <Text style={s.teksIkonAi}>✦</Text>
              </View>
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={teks ? s.teksAi : s.redup}>
                  {teks ??
                    "Mau penjelasan singkat tentang angka-angka ini? AI menjelaskannya dari skor di atas, tanpa mengubah hasil hitungannya."}
                </Text>
                {teks ? (
                  <Text style={s.catat}>
                    Dibuat AI dari skor di atas.
                    {basi ? " Data berubah sejak penjelasan ini dibuat." : ""}
                  </Text>
                ) : null}
                {pesan ? <Text style={s.kecil}>{pesan}</Text> : null}
                {!teks || basi ? (
                  <Pressable onPress={jelaskan} disabled={sibuk} style={s.tombolAi}>
                    <Text style={s.teksTombolAi}>
                      {sibuk ? "Menyusun…" : teks ? "Perbarui" : "Jelaskan skor ini"}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          <Text style={s.catat}>
            Dihitung dari catatanmu saja. Ini bukan nasihat keuangan atau investasi.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  kartu: {
    padding: 16,
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  barisSpasi: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  labelTebal: { fontSize: 14, fontWeight: "600", color: C.snow },
  kecil: { fontSize: 12, color: C.mist },
  redup: { fontSize: 13, lineHeight: 19, color: C.mist },
  catat: { fontSize: 11, lineHeight: 16, color: C.mist },
  skorRingkas: { fontSize: 24, fontWeight: "700", color: C.lilac },
  panah: { fontSize: 20, color: C.mist },
  ringkasan: { flexDirection: "row", alignItems: "center", gap: 16 },
  cincin: { width: 112, height: 112 },
  putar: { transform: [{ rotate: "-90deg" }] },
  tengahCincin: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  angkaCincin: { fontSize: 30, fontWeight: "700", color: C.snow },
  komponen: {
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  teksKomponen: { flex: 1, fontSize: 12, color: C.snow },
  nilaiKomponen: { fontSize: 12, fontWeight: "600", color: C.snow },
  trek: { height: 4, borderRadius: 999, backgroundColor: C.line, overflow: "hidden" },
  isiTrek: { height: 4, borderRadius: 999, backgroundColor: C.brand },
  blokAi: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: C.ink,
  },
  ikonAi: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.lilac,
    alignItems: "center",
    justifyContent: "center",
  },
  teksIkonAi: { fontSize: 16, color: C.ink },
  teksAi: { fontSize: 13, lineHeight: 20, color: C.snow },
  tombol: {
    alignSelf: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksTombol: { fontSize: 13, fontWeight: "600", color: C.snow },
  tombolAi: {
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: C.snow,
  },
  teksTombolAi: { fontSize: 12, fontWeight: "600", color: C.ink },
});
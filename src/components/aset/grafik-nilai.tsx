import { useState } from "react";
import {
    Pressable,
    StyleSheet,
    Text,
    View,
    type GestureResponderEvent,
} from "react-native";
import Svg, {
    Circle,
    Defs,
    Line,
    LinearGradient,
    Path,
    Stop,
} from "react-native-svg";
import type { TitikNilai } from "../../lib/aset";
import { buatFormatUang } from "../../lib/format";
import { C } from "../dashboard/panel-kartu";

const uang = buatFormatUang("IDR");
const TINGGI = 180;
const PAD = 10;

const RENTANG: { k: string; label: string; hari: number | null }[] = [
  { k: "1", label: "1 bln", hari: 30 },
  { k: "3", label: "3 bln", hari: 91 },
  { k: "6", label: "6 bln", hari: 182 },
  { k: "semua", label: "Semua", hari: null },
];

const BULAN = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

// "2026-11-29" -> "29 Nov 2026" (dipecah manual supaya tidak bergeser hari)
function tgl(t: string) {
  const [y, m, d] = t.split("-").map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
}

const tanda = (n: number) => (n >= 0 ? "+" : "\u2212");

export default function GrafikNilai({ data }: { data: TitikNilai[] }) {
  const [rentang, setRentang] = useState("1");
  const [lebar, setLebar] = useState(0);
  const [aktif, setAktif] = useState<number | null>(null);

  const pilihan = RENTANG.find((r) => r.k === rentang) ?? RENTANG[0];
  let titik = data;
  if (pilihan.hari !== null && data.length > 0) {
    const akhirTgl = data[data.length - 1].tanggal;
    const batas = new Date(
      new Date(`${akhirTgl}T00:00:00Z`).getTime() - pilihan.hari * 86_400_000
    )
      .toISOString()
      .slice(0, 10);
    titik = data.filter((d) => d.tanggal >= batas);
  }

  const ada = titik.length >= 2;
  const semua = titik.flatMap((t) => [t.nilai, t.modal]);
  const min = ada ? Math.min(...semua) : 0;
  const rentangY = ada ? Math.max(...semua) - min || 1 : 1;
  const x = (i: number) => (i / Math.max(titik.length - 1, 1)) * lebar;
  const y = (v: number) =>
    TINGGI - PAD - ((v - min) / rentangY) * (TINGGI - 2 * PAD);

  const jalur = (ambil: (t: TitikNilai) => number) =>
    titik
      .map(
        (t, i) =>
          `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(ambil(t)).toFixed(1)}`
      )
      .join(" ");

  const garisNilai = ada && lebar > 0 ? jalur((t) => t.nilai) : "";
  const garisModal = ada && lebar > 0 ? jalur((t) => t.modal) : "";
  const area = garisNilai ? `${garisNilai} L${lebar} ${TINGGI} L0 ${TINGGI} Z` : "";

  // Perubahan untung/rugi selama rentang yang dipilih
  const awal = titik[0];
  const akhir = titik[titik.length - 1];
  const perubahan = ada
    ? akhir.nilai - akhir.modal - (awal.nilai - awal.modal)
    : 0;

  function sentuh(e: GestureResponderEvent) {
    if (!ada || lebar <= 0) return;
    const i = Math.round(
      (e.nativeEvent.locationX / lebar) * (titik.length - 1)
    );
    setAktif(Math.min(Math.max(i, 0), titik.length - 1));
  }

  const dipilih = aktif !== null ? titik[aktif] : null;

  return (
    <View style={s.panel}>
      <View style={s.barisJudul}>
        <Text style={s.judul}>Perkembangan Nilai</Text>
        <View style={s.segmen}>
          {RENTANG.map((r) => {
            const hidup = r.k === rentang;
            return (
              <Pressable
                key={r.k}
                onPress={() => {
                  setRentang(r.k);
                  setAktif(null);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: hidup }}
                style={[s.tombol, hidup ? s.tombolAktif : null]}
              >
                <Text style={[s.teksTombol, hidup ? s.teksTombolAktif : null]}>
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {!ada ? (
        <Text style={s.redup}>
          Grafik muncul setelah ada cukup riwayat nilai portofolio.
        </Text>
      ) : (
        <>
          {/* Keterangan: berubah saat grafik disentuh */}
          <View style={s.info}>
            {dipilih ? (
              <>
                <Text style={s.tanggalInfo}>{tgl(dipilih.tanggal)}</Text>
                <Text style={s.kecil}>
                  Nilai{" "}
                  <Text style={s.tebal}>{uang(dipilih.nilai)}</Text>
                  {"  \u00b7  "}Modal{" "}
                  <Text style={s.tebal}>{uang(dipilih.modal)}</Text>
                </Text>
              </>
            ) : (
              <Text style={s.kecil}>
                Perubahan untung/rugi {pilihan.label.toLowerCase()} terakhir:{" "}
                <Text
                  style={{
                    color: perubahan >= 0 ? C.aqua : C.lilac,
                    fontWeight: "600",
                  }}
                >
                  {tanda(perubahan)}
                  {uang(Math.abs(perubahan))}
                </Text>
                {" \u00b7 "}sentuh grafik untuk melihat nilai per hari
              </Text>
            )}
          </View>

          <View
            style={{ height: TINGGI }}
            onLayout={(e) => setLebar(e.nativeEvent.layout.width)}
            onTouchStart={sentuh}
            onTouchMove={sentuh}
            onTouchEnd={() => setAktif(null)}
            onTouchCancel={() => setAktif(null)}
          >
            {lebar > 0 ? (
              <Svg width={lebar} height={TINGGI} pointerEvents="none">
                <Defs>
                  <LinearGradient id="area-nilai" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={C.aqua} stopOpacity={0.3} />
                    <Stop offset="1" stopColor={C.aqua} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Path d={area} fill="url(#area-nilai)" />
                <Path
                  d={garisModal}
                  fill="none"
                  stroke={C.mist}
                  strokeWidth={1.2}
                  strokeDasharray="4 4"
                />
                <Path
                  d={garisNilai}
                  fill="none"
                  stroke={C.aqua}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {aktif !== null && dipilih ? (
                  <>
                    <Line
                      x1={x(aktif)}
                      x2={x(aktif)}
                      y1={0}
                      y2={TINGGI}
                      stroke={C.mist}
                      strokeOpacity={0.5}
                      strokeWidth={1}
                    />
                    <Circle
                      cx={x(aktif)}
                      cy={y(dipilih.nilai)}
                      r={4.5}
                      fill={C.aqua}
                    />
                  </>
                ) : (
                  <Circle
                    cx={x(titik.length - 1)}
                    cy={y(akhir.nilai)}
                    r={4}
                    fill={C.aqua}
                  />
                )}
              </Svg>
            ) : null}
          </View>

          <View style={s.barisTanggal}>
            <Text style={s.kecil}>{tgl(awal.tanggal)}</Text>
            <Text style={s.kecil}>{tgl(akhir.tanggal)}</Text>
          </View>

          <View style={s.legenda}>
            <View style={s.itemLegenda}>
              <View style={[s.garisLegenda, { backgroundColor: C.aqua }]} />
              <Text style={s.kecil}>Nilai pasar</Text>
            </View>
            <View style={s.itemLegenda}>
              <View style={[s.garisLegenda, { backgroundColor: C.mist }]} />
              <Text style={s.kecil}>Modal</Text>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  panel: {
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    gap: 14,
  },
  barisJudul: { gap: 12 },
  judul: { fontSize: 16, fontWeight: "600", color: C.snow },
  segmen: {
    flexDirection: "row",
    alignSelf: "flex-start",
    padding: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.5)",
  },
  tombol: {
    paddingHorizontal: 14,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  tombolAktif: { backgroundColor: C.aqua },
  teksTombol: { fontSize: 12, fontWeight: "600", color: C.mist },
  teksTombolAktif: { color: C.ink },
  redup: { fontSize: 14, lineHeight: 20, color: C.mist },
  kecil: { fontSize: 12, lineHeight: 18, color: C.mist },
  tebal: { fontWeight: "600", color: C.snow },
  info: { minHeight: 40, justifyContent: "center", gap: 2 },
  tanggalInfo: { fontSize: 13, fontWeight: "600", color: C.snow },
  barisTanggal: { flexDirection: "row", justifyContent: "space-between" },
  legenda: { flexDirection: "row", gap: 16 },
  itemLegenda: { flexDirection: "row", alignItems: "center", gap: 6 },
  garisLegenda: { width: 16, height: 2, borderRadius: 1 },
});
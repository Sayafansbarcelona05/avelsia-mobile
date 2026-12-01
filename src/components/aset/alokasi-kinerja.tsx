import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import type { KelasAset } from "../../lib/aset";
import { useUangIdr } from "../../lib/privasi";
import { C } from "../dashboard/panel-kartu";
import { URUTAN, WARNA_KELAS } from "./daftar-aset";

const warna = (k: string) => WARNA_KELAS[k] ?? C.mist;
const koma = (n: number, d: number) =>
  Math.abs(n).toFixed(d).replace(".", ",");
const tanda = (n: number) => (n >= 0 ? "+" : "−");

// Urutan tetap, sama dengan web
const urut = (kelas: KelasAset[]) =>
  [...kelas].sort((a, b) => URUTAN.indexOf(a.kelas) - URUTAN.indexOf(b.kelas));

function Bar({ lebar, warna: w }: { lebar: number; warna: string }) {
  return (
    <View style={s.jalur}>
      <View
        style={[
          s.isiBar,
          {
            width: `${Math.min(Math.max(lebar, 0), 100)}%`,
            backgroundColor: w,
          },
        ]}
      />
    </View>
  );
}

/* ---------- Alokasi Portofolio ---------- */

function Donat({ kelas }: { kelas: KelasAset[] }) {
  const U = 220;
  const R = 90;
  const TEBAL = 26;
  const P = U / 2;
  const keliling = 2 * Math.PI * R;

  let awal = 0;
  const bagian = kelas.map((k) => {
    const panjang = (k.persenAlokasi / 100) * keliling;
    const b = { kelas: k.kelas, panjang, awal };
    awal += panjang;
    return b;
  });

  const terbesar = [...kelas].sort(
    (a, b) => b.persenAlokasi - a.persenAlokasi
  )[0];

  return (
    <View style={s.donat}>
      <Svg width={U} height={U}>
        <Circle
          cx={P}
          cy={P}
          r={R}
          fill="none"
          stroke={C.line}
          strokeWidth={TEBAL}
        />
        {bagian.map((b) => (
          <Circle
            key={b.kelas}
            cx={P}
            cy={P}
            r={R}
            fill="none"
            stroke={warna(b.kelas)}
            strokeWidth={TEBAL}
            strokeDasharray={`${Math.max(b.panjang - 2, 0)} ${keliling}`}
            strokeDashoffset={-b.awal}
            rotation={-90}
            origin={`${P}, ${P}`}
          />
        ))}
      </Svg>
      {terbesar ? (
        <View style={s.pusatDonat} pointerEvents="none">
          <Text style={s.persenDonat}>
            {Math.round(terbesar.persenAlokasi)}%
          </Text>
          <Text style={s.kecil}>{terbesar.label}</Text>
          <Text style={s.kecil}>terbesar</Text>
        </View>
      ) : null}
    </View>
  );
}

export function AlokasiPortofolio({ kelas }: { kelas: KelasAset[] }) {
  const uang = useUangIdr();
  if (kelas.length === 0) return null;
  const daftar = urut(kelas);
  return (
    <View style={s.panel}>
      <View style={s.barisJudul}>
        <Text style={s.judul}>Alokasi Portofolio</Text>
        <View style={s.pil}>
          <Text style={s.teksPil}>{daftar.length} kelas</Text>
        </View>
      </View>

      <Donat kelas={daftar} />

      <View style={{ gap: 14 }}>
        {daftar.map((k) => (
          <View key={k.kelas} style={{ gap: 6 }}>
            <View style={s.barisLegenda}>
              <View style={[s.titik, { backgroundColor: warna(k.kelas) }]} />
              <Text style={s.namaLegenda} numberOfLines={1}>
                {k.label}
              </Text>
              <Text style={s.kecil}>{uang(k.nilai)}</Text>
              <Text style={s.persenLegenda}>
                {koma(k.persenAlokasi, 1)}%
              </Text>
            </View>
            <Bar lebar={k.persenAlokasi} warna={warna(k.kelas)} />
          </View>
        ))}
      </View>
    </View>
  );
}

/* ---------- Kinerja per Kelas Aset ---------- */

export function KinerjaKelas({ kelas }: { kelas: KelasAset[] }) {
  const uang = useUangIdr();
  if (kelas.length === 0) return null;
  const daftar = urut(kelas);
  // Semua batang memakai skala yang sama, supaya antar kelas bisa dibandingkan
  const maks = Math.max(...daftar.flatMap((k) => [k.modal, k.nilai]), 1);

  return (
    <View style={s.panel}>
      <View style={s.barisJudul}>
        <Text style={s.judul}>Kinerja per Kelas Aset</Text>
        <Text style={s.kecil}>Modal vs nilai pasar</Text>
      </View>

      <View style={{ gap: 20 }}>
        {daftar.map((k) => {
          const warnaUntung = k.untung < 0 ? C.lilac : C.aqua;
          return (
            <View key={k.kelas} style={{ gap: 10 }}>
              <View style={s.barisLegenda}>
                <Text style={s.namaKelas} numberOfLines={1}>
                  {k.label}
                  <Text style={s.kecil}>{`  ${k.jumlahAset} aset`}</Text>
                </Text>
                <View style={{ flex: 1 }} />
                <Text style={[s.untung, { color: warnaUntung }]}>
                  {tanda(k.untung)}
                  {uang(Math.abs(k.untung))}
                </Text>
                {k.persenUntung !== null ? (
                  <View style={s.chip}>
                    <Text style={[s.teksChip, { color: warnaUntung }]}>
                      {k.untung >= 0 ? "▲" : "▼"} {koma(k.persenUntung, 1)}%
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={s.barisBar}>
                <Text style={s.labelBar}>Modal</Text>
                <View style={{ flex: 1 }}>
                  <Bar lebar={(k.modal / maks) * 100} warna="#6B7390" />
                </View>
                <Text style={s.nilaiBar}>{uang(k.modal)}</Text>
              </View>
              <View style={s.barisBar}>
                <Text style={s.labelBar}>Nilai</Text>
                <View style={{ flex: 1 }}>
                  <Bar lebar={(k.nilai / maks) * 100} warna={C.lilac} />
                </View>
                <Text style={s.nilaiBar}>{uang(k.nilai)}</Text>
              </View>
            </View>
          );
        })}
      </View>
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
    gap: 18,
  },
  barisJudul: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  judul: { fontSize: 16, fontWeight: "600", color: C.snow },
  kecil: { fontSize: 12, color: C.mist },
  pil: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksPil: { fontSize: 12, color: C.mist },
  donat: { alignSelf: "center", alignItems: "center", justifyContent: "center" },
  pusatDonat: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  persenDonat: { fontSize: 34, fontWeight: "700", color: C.snow },
  barisLegenda: { flexDirection: "row", alignItems: "center", gap: 8 },
  titik: { width: 10, height: 10, borderRadius: 5 },
  namaLegenda: { flex: 1, fontSize: 14, color: C.snow },
  persenLegenda: {
    width: 52,
    textAlign: "right",
    fontSize: 14,
    fontWeight: "700",
    color: C.snow,
  },
  jalur: {
    height: 6,
    borderRadius: 3,
    backgroundColor: C.line,
    overflow: "hidden",
  },
  isiBar: { height: 6, borderRadius: 3 },
  namaKelas: { fontSize: 15, fontWeight: "600", color: C.snow },
  untung: { fontSize: 12, fontWeight: "600" },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  teksChip: { fontSize: 11, fontWeight: "600" },
  barisBar: { flexDirection: "row", alignItems: "center", gap: 10 },
  labelBar: { width: 40, fontSize: 12, color: C.mist },
  nilaiBar: {
    width: 84,
    textAlign: "right",
    fontSize: 12,
    color: C.snow,
  },
});
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { namaBulan } from "../../lib/keuangan";
import { ambilSkor, jelaskanSkor, type DataSkor } from "../../lib/skor";
import { C } from "../dashboard/panel-kartu";

type Tahap =
  | { tahap: "memuat" }
  | { tahap: "galat"; pesan: string }
  | { tahap: "siap"; data: DataSkor };

function Batang({ persen, warna }: { persen: number; warna: string }) {
  return (
    <View style={s.trek}>
      <View
        style={[
          s.isiTrek,
          {
            width: `${Math.min(Math.max(persen, 0), 100)}%`,
            backgroundColor: warna,
          },
        ]}
      />
    </View>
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
  const [muat, setMuat] = useState<Tahap>({ tahap: "memuat" });
  const [coba, setCoba] = useState(0);
  const [teks, setTeks] = useState<string | null>(null);
  const [basi, setBasi] = useState(false);
  const [sedangJelaskan, setSedangJelaskan] = useState(false);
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
    if (sedangJelaskan) return;
    setSedangJelaskan(true);
    setPesan(null);
    const h = await jelaskanSkor(bulan);
    setSedangJelaskan(false);
    if (h.ok) {
      setTeks(h.teks);
      setBasi(false);
    } else {
      setPesan(h.pesan);
    }
  }

  return (
    <View style={s.kartu}>
      <View style={s.barisSpasi}>
        <Text style={s.labelTebal}>Skor Keuangan</Text>
        <Text style={s.kecil}>{namaBulan(bulan)}</Text>
      </View>

      {muat.tahap === "memuat" ? (
        <View style={s.tengah}>
          <ActivityIndicator color={C.aqua} />
        </View>
      ) : null}

      {muat.tahap === "galat" ? (
        <View style={{ gap: 8 }}>
          <Text style={s.redup}>{muat.pesan}</Text>
          <Pressable
            onPress={() => setCoba((n) => n + 1)}
            accessibilityRole="button"
            style={({ pressed }) => [s.tombol, pressed && { opacity: 0.8 }]}
          >
            <Text style={s.teksTombol}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : null}

      {muat.tahap === "siap" ? (
        <Isi
          data={muat.data}
          teks={teks}
          basi={basi}
          sedangJelaskan={sedangJelaskan}
          pesan={pesan}
          onJelaskan={jelaskan}
        />
      ) : null}
    </View>
  );
}

function Isi({
  data,
  teks,
  basi,
  sedangJelaskan,
  pesan,
  onJelaskan,
}: {
  data: DataSkor;
  teks: string | null;
  basi: boolean;
  sedangJelaskan: boolean;
  pesan: string | null;
  onJelaskan: () => void;
}) {
  const hasil = data.skor;
  if (!hasil) {
    return <Text style={s.redup}>Skor belum bisa dihitung untuk bulan ini.</Text>;
  }
  const nilai = hasil.skor;
  const adaSkor = nilai !== null;

  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 6 }}>
        {adaSkor ? (
          <Text style={s.angkaBesar}>
            {nilai}
            <Text style={s.dari}> / 100</Text>
          </Text>
        ) : (
          <Text style={s.angkaBesar}>Data belum cukup</Text>
        )}
        <Text style={s.kecil}>Cakupan data {hasil.cakupan}%</Text>
        <Batang persen={hasil.cakupan} warna={adaSkor ? C.aqua : C.lilac} />
      </View>

      <View style={s.rincian}>
        {hasil.komponen.map((k) => (
          <View key={k.kunci} style={{ gap: 4 }}>
            <View style={s.barisSpasi}>
              <Text style={[s.teksKomponen, { flex: 1 }]} numberOfLines={2}>
                {k.label} ({k.bobot}%)
              </Text>
              <Text style={s.nilaiKomponen}>
                {k.skor !== null ? k.skor : "Belum dihitung"}
              </Text>
            </View>
            {k.skor !== null ? <Batang persen={k.skor} warna={C.brand} /> : null}
            {k.skor !== null && k.detail ? (
              <Text style={s.catat}>{k.detail}</Text>
            ) : null}
            {k.skor === null && k.alasan ? (
              <Text style={s.catat}>{k.alasan}</Text>
            ) : null}
          </View>
        ))}
      </View>

      {adaSkor ? (
        <View style={s.blokPenjelasan}>
          {teks ? <Text style={s.teksPenjelasan}>{teks}</Text> : null}
          {teks && basi ? (
            <Text style={s.catat}>
              Data berubah sejak penjelasan ini dibuat.
            </Text>
          ) : null}
          {!teks || basi ? (
            <Pressable
              onPress={onJelaskan}
              disabled={sedangJelaskan}
              accessibilityRole="button"
              style={({ pressed }) => [
                s.tombol,
                (pressed || sedangJelaskan) && { opacity: 0.7 },
              ]}
            >
              {sedangJelaskan ? (
                <ActivityIndicator size="small" color={C.snow} />
              ) : (
                <Text style={s.teksTombol}>
                  {teks ? "Perbarui penjelasan" : "Jelaskan skor ini"}
                </Text>
              )}
            </Pressable>
          ) : null}
          {pesan ? <Text style={s.redup}>{pesan}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  kartu: {
    padding: 16,
    gap: 12,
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
  tengah: { paddingVertical: 20, alignItems: "center" },
  labelTebal: { fontSize: 14, fontWeight: "600", color: C.snow },
  kecil: { fontSize: 12, color: C.mist },
  redup: { fontSize: 13, lineHeight: 19, color: C.mist },
  angkaBesar: { fontSize: 28, fontWeight: "700", color: C.snow },
  dari: { fontSize: 14, fontWeight: "500", color: C.mist },
  trek: {
    height: 6,
    borderRadius: 999,
    backgroundColor: C.line,
    overflow: "hidden",
  },
  isiTrek: { height: 6, borderRadius: 999 },
  rincian: {
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  teksKomponen: { fontSize: 13, color: C.mist },
  nilaiKomponen: { fontSize: 13, fontWeight: "600", color: C.snow },
  catat: { fontSize: 11, lineHeight: 16, color: C.mist },
  blokPenjelasan: {
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  teksPenjelasan: { fontSize: 13, lineHeight: 20, color: C.snow },
  tombol: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  teksTombol: { fontSize: 13, fontWeight: "600", color: C.snow },
});
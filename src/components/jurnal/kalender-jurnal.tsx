import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";
import { C } from "../dashboard/panel-kartu";

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const geser = (bulan: string, n: number) => {
  const [y, m] = bulan.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

export default function KalenderJurnal({
  userId,
  hari,
  terpilih,
  pemicu,
  onPilih,
}: {
  userId: string;
  hari: string;
  terpilih: string;
  pemicu: unknown; // berubah = muat ulang tanda hari
  onPilih: (tgl: string) => void;
}) {
  const [bulan, setBulan] = useState(terpilih.slice(0, 7));
  const [jumlah, setJumlah] = useState<Record<string, number>>({});

  useEffect(() => {
    setBulan(terpilih.slice(0, 7));
  }, [terpilih]);

  const [y, m] = bulan.split("-").map(Number);
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();

  useEffect(() => {
    let batal = false;
    (async () => {
      const { data: daftar } = await supabase
        .from("journal_days")
        .select("id, local_date")
        .eq("user_id", userId)
        .gte("local_date", `${bulan}-01`)
        .lte("local_date", `${bulan}-${total}`);
      const hasil: Record<string, number> = {};
      if (daftar?.length) {
        const { data: sesi } = await supabase
          .from("journal_sessions")
          .select("day_id")
          .eq("user_id", userId)
          .in("day_id", daftar.map((d) => d.id));
        for (const d of daftar) {
          hasil[d.local_date] = (sesi ?? []).filter((x) => x.day_id === d.id).length;
        }
      }
      if (!batal) setJumlah(hasil);
    })();
    return () => {
      batal = true;
    };
  }, [userId, bulan, total, pemicu]);

  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const sel: (string | null)[] = [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: total }, (_, i) => `${bulan}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (sel.length % 7) sel.push(null);
  const minggu = Array.from({ length: sel.length / 7 }, (_, i) => sel.slice(i * 7, i * 7 + 7));
  const bulanTerakhir = bulan >= hari.slice(0, 7);

  return (
    <View style={s.kartu}>
      <View style={s.kepala}>
        <Text style={s.judul}>
          {BULAN[m - 1]} {y}
        </Text>
        <Pressable onPress={() => setBulan(geser(bulan, -1))} style={s.panah}>
          <Text style={s.teksPanah}>‹</Text>
        </Pressable>
        <Pressable
          onPress={() => setBulan(geser(bulan, 1))}
          disabled={bulanTerakhir}
          style={[s.panah, bulanTerakhir && { opacity: 0.3 }]}
        >
          <Text style={s.teksPanah}>›</Text>
        </Pressable>
      </View>

      <View style={s.baris}>
        {HARI.map((h) => (
          <Text key={h} style={s.namaHari}>
            {h}
          </Text>
        ))}
      </View>

      {minggu.map((baris, i) => (
        <View key={i} style={s.baris}>
          {baris.map((tgl, j) => {
            if (!tgl) return <View key={j} style={s.sel} />;
            const n = jumlah[tgl] ?? 0;
            const depan = tgl > hari;
            return (
              <Pressable
                key={j}
                onPress={() => onPilih(tgl)}
                disabled={depan}
                style={[
                  s.sel,
                  n >= 3 ? { backgroundColor: C.aqua } : n > 0 ? { backgroundColor: C.lilac } : null,
                  tgl === terpilih && { borderColor: C.snow },
                ]}
              >
                <Text
                  style={[s.angka, n > 0 && { color: C.ink, fontWeight: "600" }, depan && { opacity: 0.4 }]}
                >
                  {Number(tgl.slice(8))}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}

      <View style={s.legenda}>
        <View style={[s.titik, { backgroundColor: C.aqua }]} />
        <Text style={s.teksLegenda}>Penuh</Text>
        <View style={[s.titik, { backgroundColor: C.lilac, marginLeft: 10 }]} />
        <Text style={s.teksLegenda}>Sebagian</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  kartu: {
    padding: 16,
    gap: 4,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  kepala: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  judul: { flex: 1, fontSize: 14, fontWeight: "600", color: C.snow },
  panah: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  teksPanah: { fontSize: 22, color: C.mist },
  baris: { flexDirection: "row", gap: 4 },
  namaHari: { flex: 1, textAlign: "center", fontSize: 11, color: C.mist },
  sel: {
    flex: 1,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "transparent",
  },
  angka: { fontSize: 13, color: C.mist },
  legenda: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  titik: { width: 8, height: 8, borderRadius: 4 },
  teksLegenda: { fontSize: 11, color: C.mist },
});
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";
import { C } from "../dashboard/panel-kartu";
import { toast } from "../toast";

type Ide = { id: string; teks: string; selesai: boolean; sesi: string; tanggal: string };
type Filter = "semua" | "belum" | "sudah";

const SESI: Record<string, { nama: string; warna: string }> = {
  morning: { nama: "Pagi", warna: C.brand },
  afternoon: { nama: "Siang", warna: C.aqua },
  evening: { nama: "Malam", warna: C.lilac },
};
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function TabJurnal({
  tab,
  onPilih,
}: {
  tab: "jurnal" | "ide";
  onPilih: (t: "jurnal" | "ide") => void;
}) {
  return (
    <View style={s.tab}>
      {(["jurnal", "ide"] as const).map((t) => (
        <Pressable
          key={t}
          onPress={() => onPilih(t)}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === t }}
          style={[s.tombolTab, tab === t && { backgroundColor: C.aqua }]}
        >
          <Text style={[s.teksTab, tab === t && { color: C.ink }]}>
            {t === "jurnal" ? "Jurnal" : "Ide"}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function KoleksiIde({ userId }: { userId: string }) {
  const [daftar, setDaftar] = useState<Ide[] | null>(null);
  const [galat, setGalat] = useState(false);
  const [filter, setFilter] = useState<Filter>("semua");

  const muat = useCallback(async () => {
    const { data, error } = await supabase
      .from("ideas")
      .select("id, content, status, source_question, journal_date")
      .eq("user_id", userId)
      .neq("status", "archived")
      .order("created_at", { ascending: false })
      .limit(300);
    setGalat(!!error);
    if (error) return;
    setDaftar(
      (data ?? []).map((r) => {
        const tgl: string = r.journal_date ?? "";
        return {
          id: r.id,
          teks: r.content,
          selesai: r.status === "done",
          sesi: String(r.source_question ?? "").replace(/\.ide$/, ""),
          tanggal: tgl ? `${Number(tgl.slice(8))} ${BULAN[Number(tgl.slice(5, 7)) - 1]}` : "",
        };
      }),
    );
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      muat();
    }, [muat]),
  );

  async function ubah(id: string, selesai: boolean) {
    const tandai = (v: boolean) =>
      setDaftar((d) => d && d.map((x) => (x.id === id ? { ...x, selesai: v } : x)));
    tandai(selesai);
    const { data, error } = await supabase
      .from("ideas")
      .update({ status: selesai ? "done" : "open" })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id");
    if (error || !data?.length) {
      tandai(!selesai);
      toast.sukses("Status ide belum berubah. Coba lagi.");
    }
  }

  if (!daftar) {
    return galat ? (
      <Pressable onPress={muat}>
        <Text style={s.kecil}>Ide belum bisa dimuat. Ketuk untuk coba lagi.</Text>
      </Pressable>
    ) : (
      <ActivityIndicator color={C.aqua} />
    );
  }

  if (daftar.length === 0) {
    return (
      <View style={s.kartu}>
        <Text style={s.kecil}>Belum ada ide.</Text>
      </View>
    );
  }

  const belum = daftar.filter((x) => !x.selesai).length;
  const sudah = daftar.length - belum;
  const tampil = daftar.filter((x) => filter === "semua" || x.selesai === (filter === "sudah"));

  return (
    <View style={{ gap: 12 }}>
      <View style={s.kartu}>
        <Text style={s.persen}>{Math.round((sudah / daftar.length) * 100)}%</Text>
        <Text style={[s.judul, { flex: 1 }]}>
          {sudah} dari {daftar.length} ide sudah diterapkan
        </Text>
      </View>

      <View style={{ flexDirection: "row", gap: 12 }}>
        {(
          [
            ["belum", belum, "Belum diterapkan", C.brand, C.snow],
            ["sudah", sudah, "Sudah diterapkan", C.aqua, C.ink],
          ] as const
        ).map(([kunci, n, label, latar, warna]) => (
          <Pressable
            key={kunci}
            onPress={() => setFilter(filter === kunci ? "semua" : kunci)}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === kunci }}
            style={[s.kotak, { backgroundColor: latar }, filter === kunci && { borderColor: C.snow }]}
          >
            <Text style={[s.angka, { color: warna }]}>{n}</Text>
            <Text style={[s.labelKotak, { color: warna }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {tampil.map((x) => (
        <Pressable
          key={x.id}
          onPress={() => ubah(x.id, !x.selesai)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: x.selesai }}
          style={s.baris}
        >
          <View style={[s.ceklis, x.selesai && s.ceklisAktif]}>
            {x.selesai ? <Text style={s.tanda}>✓</Text> : null}
          </View>
          <View style={{ flex: 1 }}>
            <Text
              key={x.selesai ? "coret" : "biasa"}
              style={[s.isi, x.selesai ? s.coret : s.tanpaCoret]}
            >
              {x.teks}
            </Text>
            <View style={s.meta}>
              <View style={[s.titik, { backgroundColor: SESI[x.sesi]?.warna ?? C.mist }]} />
              <Text style={s.kecil}>
                {[SESI[x.sesi]?.nama ?? "Versi lama", x.tanggal].filter(Boolean).join(" · ")}
              </Text>
            </View>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  tab: {
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  tombolTab: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: 999 },
  teksTab: { fontSize: 14, fontWeight: "600", color: C.mist },
  kartu: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  persen: { fontSize: 22, fontWeight: "700", color: C.aqua },
  judul: { fontSize: 14, fontWeight: "600", color: C.snow },
  kecil: { fontSize: 12, color: C.mist },
  kotak: { flex: 1, padding: 14, borderRadius: 16, borderWidth: 2, borderColor: "transparent" },
  angka: { fontSize: 32, fontWeight: "700" },
  labelKotak: { marginTop: 4, fontSize: 12, fontWeight: "600" },
  baris: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  ceklis: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: C.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  ceklisAktif: { borderColor: C.aqua, backgroundColor: C.aqua },
  tanda: { fontSize: 14, fontWeight: "700", color: C.ink },
  isi: { fontSize: 14, lineHeight: 20, color: C.snow },
  coret: { color: C.mist, textDecorationLine: "line-through" },
  tanpaCoret: { textDecorationLine: "none" },
  meta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  titik: { width: 8, height: 8, borderRadius: 4 },
});
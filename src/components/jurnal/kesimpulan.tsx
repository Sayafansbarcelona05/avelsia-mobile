import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SITUS_AI } from "../../lib/situs";
import { supabase } from "../../lib/supabase";
import { C } from "../dashboard/panel-kartu";
import { toast } from "../toast";

const PEMISAH = "\n\nFokus besok: ";

export default function KartuKesimpulan({
  userId,
  tanggal,
  hari,
  jumlah,
  pemicu,
}: {
  userId: string;
  tanggal: string;
  hari: string;
  jumlah: number;
  pemicu: unknown; // berubah = muat ulang kesimpulan
}) {
  const [isi, setIsi] = useState<{ tgl: string; teks: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");

  const muat = useCallback(async () => {
    const { data, error } = await supabase
      .from("journal_days")
      .select("conclusion")
      .eq("user_id", userId)
      .eq("local_date", tanggal)
      .maybeSingle();
    if (!error) setIsi({ tgl: tanggal, teks: data?.conclusion ?? "" });
  }, [userId, tanggal]);

  useEffect(() => {
    setPesan("");
    muat();
  }, [muat, pemicu]);

  async function buat() {
    if (sibuk) return;
    setSibuk(true);
    setPesan("");
    const pengendali = new AbortController();
    const waktu = setTimeout(() => pengendali.abort(), 70000);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(`${SITUS_AI}/api/mobile/jurnal`, {
        method: "POST",
        headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
        signal: pengendali.signal,
      });
      const h = (await res.json()) as { ok?: boolean; pesan?: string };
      if (h.ok) {
        await muat();
        toast.sukses(h.pesan ?? "Kesimpulan sudah dibuat.");
      } else {
        setPesan(h.pesan ?? "Belum bisa membuat kesimpulan.");
      }
    } catch {
      setPesan("Tidak bisa terhubung ke server. Coba lagi.");
    } finally {
      clearTimeout(waktu);
      setSibuk(false);
    }
  }

  const teks = isi?.tgl === tanggal ? isi.teks : null;
  const [ringkasan, fokus] = (teks ?? "").split(PEMISAH);
  const hariIni = tanggal === hari;

  return (
    <View style={s.kartu}>
      <Text style={s.judul}>✦ {hariIni ? "Kesimpulan hari ini" : "Kesimpulan"}</Text>
      {teks === null ? (
        <Text style={s.redup}>Memuat...</Text>
      ) : teks ? (
        <>
          <Text style={s.isi}>{ringkasan}</Text>
          {fokus ? (
            <View style={s.fokus}>
              <Text style={s.labelFokus}>FOKUS BESOK</Text>
              <Text style={s.isi}>{fokus}</Text>
            </View>
          ) : null}
        </>
      ) : !hariIni ? (
        <Text style={s.redup}>Belum ada kesimpulan untuk hari ini.</Text>
      ) : jumlah < 3 ? (
        <Text style={s.redup}>Muncul setelah ketiga sesi terisi ({jumlah} dari 3).</Text>
      ) : (
        <>
          <Text style={s.redup}>Ketiga sesi sudah terisi. Buat kesimpulan untuk harimu.</Text>
          <Pressable onPress={buat} disabled={sibuk} style={[s.tombol, sibuk && { opacity: 0.6 }]}>
            <Text style={s.teksTombol}>{sibuk ? "Membuat kesimpulan..." : "Buat kesimpulan"}</Text>
          </Pressable>
        </>
      )}
      {pesan ? <Text style={s.galat}>{pesan}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  kartu: {
    padding: 16,
    gap: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  judul: { fontSize: 14, fontWeight: "600", color: C.snow },
  redup: { fontSize: 13, lineHeight: 19, color: C.mist },
  isi: { fontSize: 13, lineHeight: 20, color: C.snow },
  fokus: { gap: 4, padding: 12, borderRadius: 16, backgroundColor: C.ink },
  labelFokus: { fontSize: 11, fontWeight: "600", color: C.lilac },
  tombol: {
    alignSelf: "flex-start",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: C.aqua,
  },
  teksTombol: { fontSize: 13, fontWeight: "600", color: C.ink },
  galat: { fontSize: 12, color: C.lilac },
});
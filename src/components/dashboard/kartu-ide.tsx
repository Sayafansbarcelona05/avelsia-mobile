import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAuth } from "../../lib/auth";
import type { DataDashboard } from "../../lib/dashboard";
import { supabase } from "../../lib/supabase";
import { C, KondisiKosong, PanelKartu } from "./panel-kartu";

const BATAS = 4;
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const SESI: Record<string, { nama: string; warna: string }> = {
  morning: { nama: "Pagi", warna: C.brand },
  afternoon: { nama: "Siang", warna: C.aqua },
  evening: { nama: "Malam", warna: C.lilac },
};

type Ide = { id: string; content: string; source_question: string | null; journal_date: string | null };

export default function KartuIde({ data }: { data: DataDashboard }) {
  const { session } = useAuth();
  const idUser = session?.user.id;
  const [hasil, setHasil] = useState<{ daftar: Ide[]; total: number } | null>(null);
  const [galat, setGalat] = useState(false);

  useEffect(() => {
    if (!idUser) return;
    let aktif = true;
    (async () => {
      const { data: baris, count, error } = await supabase
        .from("ideas")
        .select("id, content, source_question, journal_date", { count: "exact" })
        .eq("user_id", idUser)
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(BATAS);
      if (!aktif) return;
      setGalat(!!error);
      if (error) return;
      const daftar = (baris ?? []) as Ide[];
      setHasil({ daftar, total: count ?? daftar.length });
    })();
    return () => {
      aktif = false;
    };
  }, [idUser, data]);

  return (
    <PanelKartu
      judul="Ide"
      sub={hasil ? `${hasil.total} belum diterapkan` : "Ide yang menunggu"}
      rute="/jurnal?tab=ide"
    >
      {galat ? (
        <Text style={s.galat}>Ide gagal dimuat. Tarik layar ke bawah untuk memuat ulang.</Text>
      ) : !hasil ? (
        <Text style={s.kecil}>Memuat…</Text>
      ) : hasil.daftar.length === 0 ? (
        <KondisiKosong
          warna="rgba(167,139,250,0.3)"
          judul="Tidak ada ide yang menunggu"
          deskripsi="Tulis ide baru lewat sesi Pagi, Siang, atau Malam di Jurnal."
        />
      ) : (
        <>
          {hasil.daftar.map((x) => {
            const info = SESI[String(x.source_question ?? "").replace(/\.ide$/, "")];
            const t = x.journal_date;
            const tanggal = t ? `${Number(t.slice(8))} ${BULAN[Number(t.slice(5, 7)) - 1]}` : null;
            return (
              <View key={x.id} style={s.baris}>
                <Text style={s.isi} numberOfLines={2}>
                  {x.content}
                </Text>
                <View style={s.meta}>
                  <View style={[s.titik, { backgroundColor: info?.warna ?? C.mist }]} />
                  <Text style={s.kecil}>
                    {[info?.nama ?? "Versi lama", tanggal].filter(Boolean).join(" · ")}
                  </Text>
                </View>
              </View>
            );
          })}
          {hasil.total > hasil.daftar.length ? (
            <Text style={s.kecil}>+{hasil.total - hasil.daftar.length} ide lainnya</Text>
          ) : null}
        </>
      )}
    </PanelKartu>
  );
}

const s = StyleSheet.create({
  galat: { fontSize: 14, color: C.snow },
  kecil: { fontSize: 12, color: C.mist },
  baris: { padding: 12, borderRadius: 16, backgroundColor: C.baris },
  isi: { fontSize: 13, lineHeight: 20, color: C.snow },
  meta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  titik: { width: 8, height: 8, borderRadius: 4 },
});
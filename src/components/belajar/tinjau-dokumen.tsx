import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { JADWAL_AWAL, type PengaturanJadwalEd } from "../../lib/belajar-ai-ed";
import {
  konfirmasiDokumen,
  muatAnalisis,
  simpanKoreksi,
  type AnalisisDok,
  type TopikDok,
} from "../../lib/dokumen";
import { C } from "../dashboard/panel-kartu";
import { toast } from "../toast";
import { LembarBawah } from "../tugas/lembar-bawah";
import { kolom } from "./editor-topik";
import LangkahRencana from "./langkah-rencana";

const MAKS_TOPIK = 30;

type TopikEdit = TopikDok & { kid: number };

export default function TinjauDokumen({
  docId,
  namaFile,
  goalId,
  jadwal = JADWAL_AWAL,
  onTutup,
  onTersimpan,
}: {
  jadwal?: PengaturanJadwalEd;
  docId: string | null; // null = panel tertutup
  namaFile: string;
  goalId: string | null; // null = buat tujuan baru
  onTutup: () => void;
  onTersimpan: (goalId: string | null) => void | Promise<unknown>;
}) {
  const [info, setInfo] = useState<AnalisisDok | null>(null);
  const [subject, setSubject] = useState("");
  const [target, setTarget] = useState("");
  const [topik, setTopik] = useState<TopikEdit[]>([]);
  const [galatMuat, setGalatMuat] = useState("");
  const [pesan, setPesan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const kidBerikut = useRef(1);
  const hasilSimpan = useRef<{ pesan: string; goalId: string | null } | null>(null);
  const [rencanaGoal, setRencanaGoal] = useState<string | null>(null);
  const [sibukRencana, setSibukRencana] = useState(false);

  useEffect(() => {
    if (!docId) return;
    let batal = false;
    setInfo(null);
    setGalatMuat("");
    setPesan("");
    (async () => {
      const r = await muatAnalisis(docId);
      if (batal) return;
      if (!r.ok) {
        setGalatMuat(r.pesan);
        return;
      }
      setSubject(r.hasil.subject);
      setTarget(r.hasil.capaian.slice(0, 3).join("; ").slice(0, 500));
      setTopik(r.hasil.topics.map((t) => ({ ...t, kid: kidBerikut.current++ })));
      setInfo(r.hasil);
    })();
    return () => {
      batal = true;
    };
  }, [docId]);

  function tutup() {
    if (!sibuk && !sibukRencana) onTutup();
  }

  // Dijalankan setelah panel selesai menutup
  function selesai() {
    const h = hasilSimpan.current;
    hasilSimpan.current = null;
    setInfo(null);
    setSibuk(false);
    setRencanaGoal(null);
    setSibukRencana(false);
    if (h) {
      toast.sukses(h.pesan);
      Promise.resolve(onTersimpan(h.goalId)).catch(() => {});
    }
  }

  async function simpan() {
    if (sibuk || !docId) return;
    const judul = topik.map((t) => t.title.trim());
    if (judul.length === 0) {
      setPesan("Belum ada topik. Tambahkan minimal satu topik.");
      return;
    }
    if (judul.some((j) => j.length < 1 || j.length > 120)) {
      setPesan("Judul topik wajib diisi, maksimal 120 karakter.");
      return;
    }
    if (new Set(judul.map((j) => j.toLowerCase())).size !== judul.length) {
      setPesan("Ada judul topik yang kembar. Ubah atau hapus salah satunya.");
      return;
    }
    if (goalId === null && !subject.trim()) {
      setPesan("Nama tujuan wajib diisi.");
      return;
    }
    setPesan("");
    setSibuk(true);
    const k = await simpanKoreksi(
      docId,
      subject.trim(),
      topik.map((t) => ({
        title: t.title.trim(),
        description: t.description,
        source_pages: t.source_pages,
      })),
    );
    if (!k.ok) {
      setPesan(k.pesan);
      setSibuk(false);
      return;
    }
    const r = await konfirmasiDokumen(
      docId,
      goalId !== null
        ? { goal_id: goalId }
        : { new_goal_title: subject.trim(), new_goal_target: target.trim() },
    );
    if (!r.ok) {
      setPesan(r.pesan);
      setSibuk(false);
      return;
    }
    hasilSimpan.current = {
      pesan: r.sudah
        ? "Dokumen ini sudah dikonfirmasi sebelumnya"
        : r.lewat > 0
          ? `${r.masuk} topik ditambahkan, ${r.lewat} dilewati karena judulnya sudah ada`
          : `${r.masuk} topik ditambahkan`,
      goalId: r.goalId ?? goalId,
    };
    setSibuk(false);
    const tujuanId = r.goalId ?? goalId;
    if (tujuanId && !r.sudah) {
      setRencanaGoal(tujuanId);
      return;
    }
    onTutup();
  }

  return (
    <LembarBawah terbuka={docId !== null} onTutup={tutup} onSelesaiTutup={selesai}>
      <View style={s.kepala}>
        <Text style={s.judul}>
          {rencanaGoal ? "Periksa rencana belajar" : "Periksa hasilnya"}
        </Text>
        <Text style={s.redup} numberOfLines={2}>{namaFile}</Text>
      </View>

      {rencanaGoal ? (
        <LangkahRencana
          goalId={rencanaGoal}
          jadwal={jadwal}
          onSibuk={setSibukRencana}
          onSelesai={(p) => {
            if (p && hasilSimpan.current) hasilSimpan.current.pesan = p;
            onTutup();
          }}
        />
      ) : (
        <>
      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={s.isi}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {galatMuat ? (
          <Text accessibilityRole="alert" style={s.galat}>{galatMuat}</Text>
        ) : !info ? (
          <ActivityIndicator color={C.aqua} />
        ) : (
          <>
            {info.cakupan ? <Text style={s.kecil}>{info.cakupan}</Text> : null}
            {info.peringatan.map((w, i) => (
              <Text key={i} style={s.kecil}>{w}</Text>
            ))}
            {info.catatan ? <Text style={s.redup}>Catatan AI: {info.catatan}</Text> : null}

            <Text style={s.label}>
              {goalId === null ? "Nama tujuan" : "Mata kuliah atau subjek"}
            </Text>
            <TextInput
              value={subject}
              onChangeText={setSubject}
              editable={!sibuk}
              maxLength={120}
              style={kolom}
            />
            {goalId === null ? (
              <TextInput
                value={target}
                onChangeText={setTarget}
                editable={!sibuk}
                maxLength={500}
                multiline
                placeholder="Target hasil (boleh dikosongkan)"
                placeholderTextColor={C.mist}
                style={kolom}
              />
            ) : null}

            <Text style={s.label}>Topik ({topik.length})</Text>
            {topik.map((t) => (
              <View key={t.kid} style={s.kartu}>
                <TextInput
                  value={t.title}
                  onChangeText={(v) =>
                    setTopik((a) => a.map((x) => (x.kid === t.kid ? { ...x, title: v } : x)))
                  }
                  editable={!sibuk}
                  maxLength={120}
                  accessibilityLabel="Judul topik"
                  style={kolom}
                />
                {t.description ? (
                  <Text style={s.kecil} numberOfLines={2}>{t.description}</Text>
                ) : null}
                <View style={s.baris}>
                  <Text style={s.kecil}>
                    {t.source_pages.length ? `Hlm. ${t.source_pages.join(", ")}` : ""}
                  </Text>
                  <Pressable
                    onPress={() => setTopik((a) => a.filter((x) => x.kid !== t.kid))}
                    disabled={sibuk}
                    accessibilityRole="button"
                    hitSlop={8}
                  >
                    <Text style={s.hapus}>Hapus</Text>
                  </Pressable>
                </View>
              </View>
            ))}
            <Pressable
              onPress={() =>
                setTopik((a) => [
                  ...a,
                  { kid: kidBerikut.current++, title: "", description: "", source_pages: [] },
                ])
              }
              disabled={sibuk || topik.length >= MAKS_TOPIK}
              accessibilityRole="button"
              style={s.tombolGaris}
            >
              <Text style={s.teksGaris}>Tambah topik</Text>
            </Pressable>

            {info.capaian.length > 0 ? (
              <>
                <Text style={s.label}>Capaian pembelajaran</Text>
                {info.capaian.map((c, i) => (
                  <Text key={i} style={s.kecil}>{"\u2022"} {c}</Text>
                ))}
              </>
            ) : null}
            {info.tanggal.length > 0 ? (
              <>
                <Text style={s.label}>Tanggal penting</Text>
                {info.tanggal.map((x, i) => (
                  <Text key={i} style={s.kecil}>{x.date}: {x.description}</Text>
                ))}
              </>
            ) : null}
            {info.konsep.length > 0 ? (
              <>
                <Text style={s.label}>Konsep kunci</Text>
                <Text style={s.kecil}>{info.konsep.join(", ")}</Text>
              </>
            ) : null}
          </>
        )}
        {pesan ? <Text accessibilityRole="alert" style={s.galat}>{pesan}</Text> : null}
      </ScrollView>

      <View style={s.kaki}>
        <Pressable onPress={tutup} disabled={sibuk} accessibilityRole="button" style={[s.tombolGaris, s.lebar]}>
          <Text style={s.teksGaris}>Batal</Text>
        </Pressable>
        {info ? (
          <Pressable
            onPress={simpan}
            disabled={sibuk || topik.length === 0}
            accessibilityRole="button"
            style={[s.tombolUtama, s.lebar, (sibuk || topik.length === 0) && { opacity: 0.6 }]}
          >
            <Text style={s.teksUtama}>
              {sibuk ? "Menyimpan..." : `Simpan ${topik.length} topik`}
            </Text>
          </Pressable>
        ) : null}
      </View>
        </>
      )}
    </LembarBawah>
  );
}

const s = StyleSheet.create({
  kepala: {
    gap: 2,
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  judul: { fontSize: 18, fontWeight: "600", color: C.snow },
  isi: { padding: 20, gap: 10 },
  redup: { fontSize: 14, lineHeight: 20, color: C.mist },
  kecil: { fontSize: 12, lineHeight: 17, color: C.mist },
  label: { marginTop: 6, fontSize: 13, fontWeight: "600", color: C.snow },
  kartu: { gap: 6, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: C.line },
  baris: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  hapus: { fontSize: 12, fontWeight: "600", color: C.snow },
  galat: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.line, fontSize: 13, color: C.snow },
  kaki: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  lebar: { flex: 1 },
  tombolGaris: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksGaris: { fontSize: 14, fontWeight: "600", color: C.snow },
  tombolUtama: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: C.aqua,
  },
  teksUtama: { fontSize: 14, fontWeight: "600", color: C.ink },
});
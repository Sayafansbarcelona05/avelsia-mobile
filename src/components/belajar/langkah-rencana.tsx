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
import {
  simpanRencanaAI,
  susunRencanaAI,
  type PayloadSimpanRencana,
  type RencanaUsulan,
} from "../../lib/belajar-ai";
import {
  bangunSub,
  bangunTopik,
  periksaPengaturan,
  sesiKeEd,
  subKeEd,
  tglId,
  topikKeEd,
  type PengaturanJadwalEd,
  type SesiEd,
  type SubEd,
  type TopikEd,
} from "../../lib/belajar-ai-ed";
import { C } from "../dashboard/panel-kartu";
import { Centang, EditorTopik, kolom } from "./editor-topik";

type TambahEd = {
  kid: string;
  indukId: string;
  indukJudul: string;
  sub: SubEd[];
};

export default function LangkahRencana({
  goalId,
  jadwal,
  onSibuk,
  onSelesai,
  pengantar = "Topik sudah tersimpan.",
  labelBatal = "Lewati",
}: {
  pengantar?: string;
  labelBatal?: string;
  goalId: string;
  jadwal: PengaturanJadwalEd;
  onSibuk: (v: boolean) => void;
  onSelesai: (pesan?: string) => void;
}) {
  const [rencana, setRencana] = useState<RencanaUsulan | null>(null);
  const [topik, setTopik] = useState<TopikEd[]>([]);
  const [tambah, setTambah] = useState<TambahEd[]>([]);
  const [sesi, setSesi] = useState<SesiEd[]>([]);
  const [pesan, setPesan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const sudahMulai = useRef(false);

  function tandaiSibuk(v: boolean) {
    setSibuk(v);
    onSibuk(v);
  }

  async function susun() {
    setPesan("");
    const salah = periksaPengaturan(jadwal);
    if (salah) {
      setPesan(salah);
      return;
    }
    tandaiSibuk(true);
    const h = await susunRencanaAI(goalId, {
      jamMulai: jadwal.jamMulai,
      jamSelesai: jadwal.jamSelesai,
      durasi: Number(jadwal.durasi),
      maksHari: Number(jadwal.maksHari),
    });
    tandaiSibuk(false);
    if (!h.ok) {
      setPesan(
        h.perluAktif
          ? "AI belum diaktifkan. Aktifkan dulu di Pengaturan."
          : h.pesan
      );
      return;
    }
    const r = h.rencana;
    setRencana(r);
    setTopik(
      topikKeEd(
        r.topikBaru.map((t) => ({
          ...t,
          ref: [],
          sub: t.sub.map((x) => ({ ...x, ref: [] })),
        }))
      )
    );
    setTambah(r.tambahan.map((x) => ({ ...x, sub: x.sub.map((s) => subKeEd(s)) })));
    setSesi(sesiKeEd(r.sesi).map((x) => ({ ...x, pilih: jadwal.sekalian })));
  }

  // Langsung disusun begitu langkah ini muncul, cukup satu kali
  useEffect(() => {
    if (sudahMulai.current) return;
    sudahMulai.current = true;
    void susun();
  }, []);

  const ubahTopik = (kid: string, p: Partial<TopikEd>) =>
    setTopik((a) => a.map((t) => (t.kid === kid ? { ...t, ...p } : t)));
  const ubahSub = (kid: string, ks: string, p: Partial<SubEd>) =>
    setTopik((a) =>
      a.map((t) =>
        t.kid === kid
          ? { ...t, sub: t.sub.map((x) => (x.kid === ks ? { ...x, ...p } : x)) }
          : t
      )
    );
  const ubahSubTambah = (kid: string, ks: string, p: Partial<SubEd>) =>
    setTambah((a) =>
      a.map((t) =>
        t.kid === kid
          ? { ...t, sub: t.sub.map((x) => (x.kid === ks ? { ...x, ...p } : x)) }
          : t
      )
    );
  const ubahSesi = (kid: string, p: Partial<SesiEd>) =>
    setSesi((a) => a.map((x) => (x.kid === kid ? { ...x, ...p } : x)));

  // Sesi hanya berlaku kalau topik atau sub topiknya ikut dipilih
  const targetAktif = new Set<string>();
  for (const t of topik) {
    if (!t.pilih) continue;
    if (t.sub.length === 0) targetAktif.add(t.kid);
    for (const x of t.sub) if (x.pilih) targetAktif.add(x.kid);
  }
  for (const t of tambah) {
    for (const x of t.sub) if (x.pilih) targetAktif.add(x.kid);
  }
  const berlaku = (x: SesiEd) =>
    x.target.startsWith("e:") || targetAktif.has(x.target);
  const sesiAktif = sesi.filter((x) => x.pilih && !x.masalah && berlaku(x));

  async function simpan() {
    if (sibuk || !rencana) return;
    const topikBaru = bangunTopik(topik);
    if (typeof topikBaru === "string") {
      setPesan(topikBaru);
      return;
    }
    const tambahan: PayloadSimpanRencana["tambahan"] = [];
    for (const x of tambah) {
      const sub = bangunSub(x.sub);
      if (typeof sub === "string") {
        setPesan(sub);
        return;
      }
      if (sub.length > 0) {
        tambahan.push({ kid: x.kid, indukId: x.indukId, sub });
      }
    }
    const kirimSesi: PayloadSimpanRencana["sesi"] = [];
    for (const x of sesiAktif) {
      const m = Number(x.menit);
      if (!Number.isInteger(m) || m < 5 || m > rencana.form.durasi) {
        setPesan(
          `Durasi sesi harus angka bulat 5 sampai ${rencana.form.durasi} menit.`
        );
        return;
      }
      kirimSesi.push({
        kid: x.kid,
        target: x.target,
        tanggal: x.tanggal,
        jam: x.jam,
        menit: m,
      });
    }
    if (!topikBaru.length && !tambahan.length && !kirimSesi.length) {
      setPesan("Belum ada yang dipilih untuk disimpan.");
      return;
    }

    setPesan("");
    tandaiSibuk(true);
    const h = await simpanRencanaAI({
      goalId,
      durasi: rencana.form.durasi,
      maksHari: rencana.form.maksHari,
      topikBaru,
      tambahan,
      sesi: kirimSesi,
    });
    tandaiSibuk(false);
    if (h.ok) {
      onSelesai(`Rencana tersimpan: ${h.topik} topik, ${h.sesi} sesi`);
      return;
    }
    if (h.masalah?.length) {
      const peta = new Map(h.masalah.map((m) => [m.kid, m.pesan] as const));
      setSesi((a) =>
        a.map((x) =>
          peta.has(x.kid) ? { ...x, masalah: peta.get(x.kid) ?? null } : x
        )
      );
    }
    setPesan(h.pesan);
  }

  return (
    <>
      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={s.isi}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={s.ket}>
          {pengantar} Jam belajar {jadwal.jamMulai} sampai{" "}
          {jadwal.jamSelesai}, {jadwal.durasi} menit per sesi.
        </Text>

        {sibuk && !rencana ? (
          <>
            <ActivityIndicator color={C.aqua} />
            <Text style={s.ket}>
              AI sedang menyusun sub topik dan jadwal. Jangan tutup layar ini.
            </Text>
          </>
        ) : null}

        {rencana ? (
          <>
            {rencana.catatan ? (
              <Text style={s.ket}>Catatan AI: {rencana.catatan}</Text>
            ) : null}

            {topik.length > 0 ? (
              <>
                <Text style={s.judul}>Topik baru</Text>
                <EditorTopik topik={topik} onTopik={ubahTopik} onSub={ubahSub} />
              </>
            ) : null}

            {tambah.length > 0 ? (
              <Text style={s.judul}>Sub topik</Text>
            ) : null}
            {tambah.map((t) => (
              <View key={t.kid} style={s.kartu}>
                <Text style={s.nama}>{t.indukJudul}</Text>
                {t.sub.map((x) => (
                  <View key={x.kid} style={s.baris}>
                    <Centang
                      nilai={x.pilih}
                      nonaktif={sibuk}
                      onUbah={(v) => ubahSubTambah(t.kid, x.kid, { pilih: v })}
                      label={`Simpan sub topik ${x.judul}`}
                    />
                    <TextInput
                      value={x.judul}
                      editable={!sibuk && x.pilih}
                      maxLength={120}
                      multiline
                      onChangeText={(v) =>
                        ubahSubTambah(t.kid, x.kid, { judul: v })
                      }
                      style={[kolom, { flex: 1 }]}
                    />
                    <TextInput
                      value={x.menit}
                      editable={!sibuk && x.pilih}
                      keyboardType="number-pad"
                      maxLength={6}
                      onChangeText={(v) =>
                        ubahSubTambah(t.kid, x.kid, { menit: v })
                      }
                      style={[kolom, s.angka]}
                    />
                  </View>
                ))}
              </View>
            ))}

            {sesi.length > 0 ? (
              <Text style={s.judul}>
                Jadwal sesi ({sesiAktif.length} dari {sesi.length} dipilih)
              </Text>
            ) : null}
            {sesi.map((x) => (
              <View key={x.kid} style={s.kartu}>
                <View style={s.baris}>
                  <Centang
                    nilai={x.pilih && berlaku(x)}
                    nonaktif={!berlaku(x) || sibuk}
                    onUbah={(v) => ubahSesi(x.kid, { pilih: v })}
                    label={`Simpan sesi ${x.namaTarget} ${tglId(x.tanggal)} ${x.jam}`}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={s.nama} numberOfLines={1}>
                      {x.namaTarget}
                    </Text>
                    <Text style={s.ket}>
                      {tglId(x.tanggal)}, jam {x.jam}
                    </Text>
                  </View>
                  <TextInput
                    value={x.menit}
                    editable={!sibuk && x.pilih && berlaku(x)}
                    keyboardType="number-pad"
                    maxLength={3}
                    onChangeText={(v) => ubahSesi(x.kid, { menit: v })}
                    style={[kolom, s.angka]}
                  />
                </View>
                {x.masalah ? <Text style={s.ket}>{x.masalah}</Text> : null}
              </View>
            ))}

            {rencana.belumTerjadwal.map((b, i) => (
              <Text key={i} style={s.ket}>
                Belum terjadwal: {b.nama} ({b.menit} mnt)
              </Text>
            ))}
          </>
        ) : null}

        {pesan ? (
          <Text accessibilityRole="alert" style={s.galat}>
            {pesan}
          </Text>
        ) : null}
      </ScrollView>

      <View style={s.kaki}>
        <Pressable
          onPress={() => onSelesai()}
          disabled={sibuk}
          accessibilityRole="button"
          style={[s.tombol, s.garis, sibuk && { opacity: 0.6 }]}
        >
          <Text style={s.teksGaris}>{labelBatal}</Text>
        </Pressable>
        <Pressable
          onPress={rencana ? simpan : susun}
          disabled={sibuk}
          accessibilityRole="button"
          style={[s.tombol, s.utama, sibuk && { opacity: 0.6 }]}
        >
          <Text style={s.teksUtama}>
            {sibuk ? "Memproses..." : rencana ? "Simpan rencana" : "Coba lagi"}
          </Text>
        </Pressable>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  isi: { padding: 20, gap: 10 },
  judul: { marginTop: 6, fontSize: 13, fontWeight: "600", color: C.snow },
  nama: { fontSize: 14, fontWeight: "500", color: C.snow },
  ket: { fontSize: 12, lineHeight: 17, color: C.mist },
  kartu: { gap: 8, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: C.line },
  baris: { flexDirection: "row", alignItems: "center", gap: 8 },
  angka: { width: 60, textAlign: "center" },
  galat: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.line, fontSize: 13, color: C.snow },
  kaki: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  tombol: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 999 },
  garis: { borderWidth: 1, borderColor: C.line },
  utama: { backgroundColor: C.aqua },
  teksGaris: { fontSize: 14, fontWeight: "600", color: C.snow },
  teksUtama: { fontSize: 14, fontWeight: "600", color: C.ink },
});
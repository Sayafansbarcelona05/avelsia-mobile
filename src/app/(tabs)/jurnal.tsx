import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { C } from "../../components/dashboard/panel-kartu";
import IdeSesi, { type AksiIde } from "../../components/jurnal/ide-sesi";
import KalenderJurnal from "../../components/jurnal/kalender-jurnal";
import KartuKesimpulan from "../../components/jurnal/kesimpulan";
import KoleksiIde, { TabJurnal } from "../../components/jurnal/koleksi-ide";
import TulisBebas from "../../components/jurnal/tulis-bebas";
import { toast, WadahToast } from "../../components/toast";
import { LembarBawah } from "../../components/tugas/lembar-bawah";
import { useAuth } from "../../lib/auth";
import {
  ambilJurnal,
  MAKS_JAWABAN,
  SESI,
  simpanSesi,
  tanggalPanjang,
  type DataJurnal,
  type DefSesi,
  type JenisSesi,
} from "../../lib/jurnal";

const BULAT = {
  morning: { latar: C.brand, warna: C.snow },
  afternoon: { latar: C.aqua, warna: C.ink },
  evening: { latar: C.lilac, warna: C.ink },
};
const HARI_PENDEK = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"];

function Garis({ children, warna, ukuran }: { children: ReactNode; warna: string; ukuran: number }) {
  return (
    <Svg
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      fill="none"
      stroke={warna}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  );
}

function IkonSesi({ jenis, warna }: { jenis: JenisSesi; warna: string }) {
  return (
    <Garis warna={warna} ukuran={20}>
      {jenis === "morning" ? (
        <>
          <Circle cx={12} cy={12} r={4} />
          <Path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      ) : jenis === "afternoon" ? (
        <Path d="M12 9a4 4 0 0 1 4 4H8a4 4 0 0 1 4-4zM12 3v2M4.2 7.2l1.4 1.4M19.8 7.2l-1.4 1.4M2 17h20" />
      ) : (
        <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
      )}
    </Garis>
  );
}

function Chip({
  nilai,
  label,
  warna,
  d,
}: {
  nilai: string;
  label: string;
  warna: string;
  d: string;
}) {
  return (
    <View style={s.chip}>
      <View style={s.ikonChip}>
        <Garis warna={warna} ukuran={14}>
          <Path d={d} />
        </Garis>
      </View>
      <Text style={s.nilaiChip}>{nilai}</Text>
      <Text style={s.labelChip}>{label}</Text>
    </View>
  );
}

export default function Jurnal() {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const [pilihan, setPilihan] = useState<string | null>(null); // null = hari ini
  const [data, setData] = useState<DataJurnal | null>(null);
  const [galat, setGalat] = useState(false);
  const [segar, setSegar] = useState(false);
  const [aktif, setAktif] = useState<DefSesi>(SESI[0]);
  const [terbuka, setTerbuka] = useState(false);
  const [isian, setIsian] = useState<Record<string, string>>({});
  const [pesan, setPesan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const nomor = useRef(0);
  const ideRef = useRef<AksiIde>(null);
  const [tab, setTab] = useState<"jurnal" | "ide">("jurnal");
  const router = useRouter();
  const { tab: tabAwal } = useLocalSearchParams<{ tab?: string }>();

  useEffect(() => {
    if (tabAwal !== "ide") return;
    setTab("ide");
    router.setParams({ tab: undefined });
  }, [tabAwal, router]);

  const muat = useCallback(async () => {
    if (!userId) return;
    const ke = ++nomor.current;
    try {
      const hasil = await ambilJurnal(userId, pilihan);
      if (ke !== nomor.current) return;
      setData(hasil);
      setGalat(false);
    } catch {
      if (ke === nomor.current) setGalat(true);
    }
  }, [userId, pilihan]);

  useFocusEffect(
    useCallback(() => {
      muat();
    }, [muat]),
  );

  if (!data) {
    return (
      <View style={s.tengah}>
        {galat ? (
          <>
            <Text style={s.redup}>Jurnal belum bisa dimuat. Periksa koneksimu.</Text>
            <Pressable onPress={muat} style={s.tombolUtama}>
              <Text style={s.teksUtama}>Coba lagi</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator color={C.aqua} />
        )}
      </View>
    );
  }

  const terpilih = pilihan ?? data.hari;
  const pindah = data.terpilih !== terpilih;
  const hariIni = data.terpilih === data.hari;
  const berikut = SESI.find((x) => !data.jawaban[x.jenis])?.jenis;
  const [y, m] = data.hari.split("-").map(Number);
  const hariSebulan = new Date(Date.UTC(y, m, 0)).getUTCDate();

  function buka(def: DefSesi) {
    setAktif(def);
    setIsian({ ...(data?.jawaban[def.jenis] ?? {}) });
    setPesan("");
    setTerbuka(true);
  }

  async function simpan() {
    if (!data || sibuk) return;
    setSibuk(true);
    setPesan("");
    const adaJawaban = aktif.pertanyaan.some((p) => isian[p.kunci]?.trim());
    const hanyaIde = !adaJawaban && !data.jawaban[aktif.jenis] && !!ideRef.current?.ubah();
    let sukses = "Ide tersimpan.";
    if (!hanyaIde) {
      const h = await simpanSesi(userId, aktif, isian, data.terpilih, data.zona);
      if (!h.ok) {
        setSibuk(false);
        setPesan(h.pesan);
        return;
      }
      sukses = h.pesan;
    }
    const galatIde = await ideRef.current?.simpan();
    setSibuk(false);
    if (galatIde) {
      setPesan(galatIde);
      muat();
      return;
    }
    setTerbuka(false);
    toast.sukses(sukses);
    muat();
  }

  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={s.isi}
        refreshControl={
          <RefreshControl
            refreshing={segar}
            onRefresh={async () => {
              setSegar(true);
              await muat();
              setSegar(false);
            }}
            tintColor={C.aqua}
            colors={[C.aqua]}
          />
        }
      >
        <View>
          <Text style={s.judul}>Jurnal</Text>
          <Text style={s.redup}>{tanggalPanjang(terpilih)}</Text>
          {terpilih !== data.hari ? (
            <Pressable onPress={() => setPilihan(null)}>
              <Text style={s.tautan}>Kembali ke hari ini</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={s.barisChip}>
          <Chip
            nilai={data.total === null ? "–" : String(data.total)}
            label="hari total"
            warna={C.aqua}
            d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6zM6 3v18M10 8h5"
          />
          <Chip
            nilai={`${data.terisiBulan}/${hariSebulan}`}
            label="bulan ini"
            warna={C.lilac}
            d="M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4"
          />
        </View>

        <TabJurnal tab={tab} onPilih={setTab} />

        {tab === "ide" ? (
          <KoleksiIde userId={userId} />
        ) : (
          <>
        <View style={s.strip}>
          {data.strip.map(({ tgl, n }) => {
            const dipilih = tgl === terpilih;
            return (
              <Pressable
                key={tgl}
                onPress={() => setPilihan(tgl === data.hari ? null : tgl)}
                accessibilityRole="button"
                accessibilityLabel={`${tanggalPanjang(tgl)}, ${n} dari 3 sesi terisi`}
                accessibilityState={{ selected: dipilih }}
                style={[s.hariStrip, dipilih && s.hariDipilih]}
              >
                <Text style={s.namaHari}>
                  {HARI_PENDEK[new Date(`${tgl}T00:00:00Z`).getUTCDay()]}
                </Text>
                <Text style={s.angkaHari}>{Number(tgl.slice(8, 10))}</Text>
                <View style={s.deretTitik}>
                  {[0, 1, 2].map((i) => (
                    <View
                      key={i}
                      style={[
                        s.titik,
                        n > 0 && { backgroundColor: i < n ? (n === 3 ? C.aqua : C.lilac) : C.line },
                      ]}
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>

        {galat ? <Text style={s.kecil}>Gagal memuat. Tarik untuk coba lagi.</Text> : null}

        <View style={[s.kartu, pindah && { opacity: 0.4 }]}>
          {SESI.map((def, i) => {
            const jawaban = data.jawaban[def.jenis];
            const pratinjau = def.pertanyaan.map((p) => jawaban?.[p.kunci]).find(Boolean);
            const sorot = hariIni && def.jenis === berikut;
            const bisaBuka = hariIni || !!jawaban;
            return (
              <View key={def.jenis} style={[s.baris, i > 0 && s.garisAtas]}>
                <View style={[s.bulat, { backgroundColor: BULAT[def.jenis].latar }]}>
                  <IkonSesi jenis={def.jenis} warna={BULAT[def.jenis].warna} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.namaSesi}>{def.label}</Text>
                  <Text style={s.kecil} numberOfLines={1}>
                    <Text style={[s.status, jawaban && { color: C.aqua }]}>
                      {jawaban ? "Selesai" : hariIni ? "Belum diisi" : "Tidak ada catatan"}
                    </Text>
                    {" · "}
                    {jawaban ? (pratinjau ?? "Catatan versi lama") : def.fokus}
                  </Text>
                </View>
                {bisaBuka ? (
                  <Pressable
                    onPress={() => buka(def)}
                    disabled={pindah}
                    accessibilityRole="button"
                    accessibilityLabel={def.label}
                    style={sorot ? s.tombolUtama : s.tombolGaris}
                  >
                    <Text style={sorot ? s.teksUtama : s.teksGaris}>
                      {!hariIni ? "Lihat" : jawaban ? "Ubah" : "Isi"}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
        <TulisBebas
          userId={userId}
          tanggal={terpilih}
          hari={data.hari}
          zona={data.zona}
          onTersimpan={muat}
        />
        <KartuKesimpulan
          userId={userId}
          tanggal={terpilih}
          hari={data.hari}
          jumlah={Object.keys(data.jawaban).length}
          pemicu={data}
        />
        <KalenderJurnal
          userId={userId}
          hari={data.hari}
          terpilih={terpilih}
          pemicu={data}
          onPilih={(t) => setPilihan(t === data.hari ? null : t)}
        />
          </>
        )}
      </ScrollView>

      <LembarBawah
        terbuka={terbuka}
        onTutup={() => {
          if (!sibuk) setTerbuka(false);
        }}
        onSelesaiTutup={() => setPesan("")}
      >
        <View style={s.kepala}>
          <Text style={s.judulForm}>{aktif.label}</Text>
          <Text style={s.redup}>{aktif.fokus}</Text>
        </View>
        <ScrollView
          style={{ flexShrink: 1 }}
          contentContainerStyle={s.isiForm}
          keyboardShouldPersistTaps="handled"
        >
          {aktif.pertanyaan.map((p) => (
            <View key={p.kunci} style={{ gap: 6 }}>
              <Text style={hariIni ? s.tanya : s.redup}>{p.teks}</Text>
              {hariIni ? (
                <TextInput
                  value={isian[p.kunci] ?? ""}
                  onChangeText={(v) => setIsian((a) => ({ ...a, [p.kunci]: v }))}
                  maxLength={MAKS_JAWABAN}
                  multiline
                  editable={!sibuk}
                  textAlignVertical="top"
                  accessibilityLabel={p.teks}
                  style={s.input}
                />
              ) : (
                <Text style={s.tanya}>{isian[p.kunci] || "-"}</Text>
              )}
            </View>
          ))}
          <IdeSesi
            ref={ideRef}
            terbuka={terbuka}
            userId={userId}
            jenis={aktif.jenis}
            tanggal={data.terpilih}
            hari={data.hari}
            zona={data.zona}
          />
          {pesan ? (
            <Text accessibilityRole="alert" style={s.galat}>
              {pesan}
            </Text>
          ) : null}
        </ScrollView>
        <View style={s.kaki}>
          <Pressable
            onPress={() => setTerbuka(false)}
            disabled={sibuk}
            style={[s.tombolGaris, s.lebar]}
          >
            <Text style={s.teksGaris}>{hariIni ? "Batal" : "Tutup"}</Text>
          </Pressable>
          {hariIni ? (
            <Pressable
              onPress={simpan}
              disabled={sibuk}
              style={[s.tombolUtama, s.lebar, sibuk && { opacity: 0.6 }]}
            >
              <Text style={s.teksUtama}>{sibuk ? "Menyimpan..." : "Simpan"}</Text>
            </Pressable>
          ) : null}
        </View>
      </LembarBawah>
      <WadahToast />
    </>
  );
}

const s = StyleSheet.create({
  tengah: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  isi: { padding: 16, paddingBottom: 130, gap: 16 },
  judul: { fontSize: 24, fontWeight: "600", color: C.snow },
  redup: { marginTop: 4, fontSize: 14, lineHeight: 20, color: C.mist },
  tautan: { marginTop: 4, fontSize: 13, fontWeight: "600", color: C.aqua },
  kecil: { marginTop: 4, fontSize: 12, color: C.mist },
  barisChip: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  ikonChip: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: C.baris,
    alignItems: "center",
    justifyContent: "center",
  },
  nilaiChip: { fontSize: 14, fontWeight: "600", color: C.snow },
  labelChip: { fontSize: 12, color: C.mist },
  strip: { flexDirection: "row", gap: 6 },
  hariStrip: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  hariDipilih: { borderColor: C.aqua, backgroundColor: C.ink },
  namaHari: { fontSize: 10, fontWeight: "500", color: C.mist },
  angkaHari: { fontSize: 17, fontWeight: "600", color: C.snow },
  deretTitik: { flexDirection: "row", gap: 3 },
  titik: { width: 6, height: 6, borderRadius: 3 },
  kartu: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  baris: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  garisAtas: { borderTopWidth: 1, borderTopColor: C.line },
  bulat: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  namaSesi: { fontSize: 15, fontWeight: "600", color: C.snow },
  status: { fontWeight: "600" },
  tombolUtama: {
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: C.aqua,
  },
  tombolGaris: {
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksUtama: { fontSize: 12, fontWeight: "600", color: C.ink },
  teksGaris: { fontSize: 12, fontWeight: "600", color: C.snow },
  lebar: { flex: 1 },
  kepala: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  judulForm: { fontSize: 18, fontWeight: "600", color: C.snow },
  isiForm: { padding: 20, gap: 16 },
  tanya: { fontSize: 14, lineHeight: 20, color: C.snow },
  input: {
    minHeight: 100,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.6)",
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: C.snow,
  },
  galat: { fontSize: 13, color: C.lilac },
  kaki: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
});
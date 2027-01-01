import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import {
  AlokasiPortofolio,
  KinerjaKelas,
} from "../components/aset/alokasi-kinerja";
import DaftarAset, { lalu } from "../components/aset/daftar-aset";
import FormBeliAset from "../components/aset/form-beli-aset";
import GrafikNilai from "../components/aset/grafik-nilai";
import { C } from "../components/dashboard/panel-kartu";
import IkonMata from "../components/ikon-mata";
import DialogHapus, {
  type TargetHapus,
} from "../components/keuangan/dialog-hapus";
import { toast, WadahToast } from "../components/toast";
import { useAset } from "../lib/aset";
import { hapusTransaksi } from "../lib/aset-aksi";
import { buatFormatUang } from "../lib/format";
import { useHargaLive } from "../lib/harga-live";
import { ambilKursPasar, kursBasi } from "../lib/kurs";
import { usePrivasi } from "../lib/privasi";

const formatRp = buatFormatUang("IDR");
const TOPENG = "Rp ••••••••";
const tanda = (n: number) => (n >= 0 ? "+" : "−");
const persen2 = (n: number) =>
  `${Math.abs(n).toFixed(2).replace(".", ",")}%`;

export default function Aset() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { sembunyi, ganti } = usePrivasi();
  const uang = (n: number) => (sembunyi ? TOPENG : formatRp(n));
  const { data, memuat, menyegarkan, galat, muat, segarkan } = useAset();
  const [beli, setBeli] = useState(false);
  const [targetHapus, setTargetHapus] = useState<TargetHapus | null>(null);

  // Setelah jual, ubah, atau hapus: muat ulang dan tampilkan pesan sebentar
  function selesai(pesan: string) {
    muat();
    toast.sukses(pesan);
  }

  // Muat ulang setiap layar ini terbuka kembali
  useFocusEffect(
    useCallback(() => {
      muat();
    }, [muat])
  );

  // Harga berubah sendiri selama layar ini terbuka
  const live = useHargaLive(muat);
  // Kurs otomatis: kalau lebih dari 60 menit, ambil dari pasar lewat web
  const [kursMemuat, setKursMemuat] = useState(false);
  const [kursGagal, setKursGagal] = useState(false);
  const kursJalan = useRef(false);

  async function perbaruiKurs() {
    if (kursJalan.current) return;
    kursJalan.current = true;
    setKursMemuat(true);
    setKursGagal(false);
    const h = await ambilKursPasar();
    kursJalan.current = false;
    setKursMemuat(false);
    if (h.ok) muat();
    else setKursGagal(true);
  }

  const adaData = data !== null;
  const kursTerakhir = data?.kursDiperbarui ?? null;
  useEffect(() => {
    if (adaData && kursBasi(kursTerakhir)) perbaruiKurs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adaData, kursTerakhir]);

  function kembali() {
    if (router.canGoBack()) router.back();
    else router.replace("/" as never);
  }

  const r = data?.ringkasan;
  const adaIsi = r ? r.jumlahAset > 0 || r.adaPenjualan : false;
  const belumDinilai = r ? r.jumlahAset - r.jumlahDinilai : 0;

  // Waktu pembaruan harga paling baru, untuk badge Live
  const terbaru =
    data?.posisi.reduce<string | null>(
      (t, p) =>
        p.hargaDiperbarui && (!t || p.hargaDiperbarui > t)
          ? p.hargaDiperbarui
          : t,
      null
    ) ?? null;

  return (
    <View style={[s.layar, { paddingTop: insets.top }]}>
      {/* Header: tombol kembali bulat */}
      <View style={s.header}>
        <Pressable
          onPress={kembali}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          style={s.tombolKembali}
          hitSlop={8}
        >
          <Svg
            width={18}
            height={18}
            viewBox="0 0 24 24"
            fill="none"
            stroke={C.snow}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="m15 18-6-6 6-6" />
          </Svg>
        </Pressable>
        <Pressable
          onPress={ganti}
          accessibilityRole="button"
          accessibilityLabel={sembunyi ? "Tampilkan nominal" : "Sembunyikan nominal"}
          style={s.tombolKembali}
          hitSlop={8}
        >
          <IkonMata coret={sembunyi} warna={C.snow} />
        </Pressable>
      </View>

      <WadahToast atas={insets.top + 8} />

      <DialogHapus
        target={targetHapus}
        onTutup={() => setTargetHapus(null)}
        onHapus={async (id) => {
          const h = await hapusTransaksi(id);
          if (h.ok) selesai(h.pesan);
          return h;
        }}
        tajuk="Yakin ingin menghapus transaksi?"
        deskripsi={(d) =>
          `Transaksi "${d.judul}" sebesar ${d.nominal} akan dihapus dan posisi aset dihitung ulang. Tindakan ini tidak bisa dikembalikan.`
        }
      />

      {beli && data ? (
        <FormBeliAset
          posisi={data.posisi}
          kursAcuan={data.kurs}
          onTutup={() => setBeli(false)}
          onSelesai={(pesan) => {
            setBeli(false);
            selesai(pesan);
          }}
        />
      ) : null}

      {memuat && !data ? (
        <View style={s.tengah}>
          <ActivityIndicator color={C.aqua} />
        </View>
      ) : galat && !data ? (
        <View style={s.tengah}>
          <Text style={s.redup}>Aset belum bisa dimuat.</Text>
          <Pressable onPress={muat} style={s.tombolUlang}>
            <Text style={s.teksTombolUlang}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : r && data ? (
        <ScrollView
          contentContainerStyle={[
            s.isi,
            { paddingBottom: insets.bottom + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={menyegarkan}
              onRefresh={segarkan}
              tintColor={C.aqua}
            />
          }
        >
          {/* Judul */}
          <View style={{ gap: 6 }}>
            <View style={s.barisLive}>
              <View style={[s.titikLive, !live && s.titikMati]} />
              <Text style={s.teksLive}>{live ? "Live" : "Menyambung…"}</Text>
              {terbaru ? (
                <Text style={s.kecil}>· harga terakhir {lalu(terbaru)}</Text>
              ) : null}
            </View>
            {data.kurs || kursMemuat || kursGagal ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                <Text style={s.kecil}>
                  {data.kurs ? `1 USD = ${formatRp(data.kurs)}` : "Kurs USD"}
                  {data.kursDiperbarui
                    ? ` · diperbarui ${lalu(data.kursDiperbarui)}`
                    : ""}
                  {kursMemuat ? " · memperbarui…" : ""}
                  {kursGagal ? " · gagal memperbarui. " : ""}
                </Text>
                {kursGagal ? (
                  <Pressable onPress={perbaruiKurs} hitSlop={8}>
                    <Text style={[s.kecil, { textDecorationLine: "underline" }]}>
                      Coba lagi
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            <Text style={s.judul}>Tabungan & Aset</Text>
            <Text style={s.redup}>
              Pantau nilai, alokasi, dan untung rugi investasimu.
            </Text>
            <Pressable
              onPress={() => setBeli(true)}
              accessibilityRole="button"
              accessibilityLabel="Beli aset"
              style={s.tombolBeli}
            >
              <Text style={s.teksTombolBeli}>+ Beli aset</Text>
            </Pressable>
          </View>

          {!adaIsi ? (
            <View style={s.kartuPolos}>
              <Text style={s.labelTebal}>Belum ada aset</Text>
              <Text style={s.redup}>
                Catat pembelian aset lewat web, nanti tampil di sini.
              </Text>
            </View>
          ) : (
            <>
              {/* Kartu nilai portofolio */}
              <LinearGradient
                colors={["rgba(50,217,255,0.16)", "rgba(15,21,39,1)"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={s.hero}
              >
                <View style={s.barisLabel}>
                  <View style={s.titikLive} />
                  <Text style={s.kecil}>Nilai portofolio</Text>
                </View>
                <Text style={s.angkaBesar}>{uang(r.nilai)}</Text>

                {r.jumlahDinilai > 0 ? (
                  <View style={s.barisChip}>
                    <View style={s.chip}>
                      <Text
                        style={[
                          s.teksChip,
                          { color: r.untung >= 0 ? C.aqua : C.lilac },
                        ]}
                      >
                        {r.untung >= 0 ? "▲" : "▼"} {tanda(r.untung)}
                        {uang(Math.abs(r.untung))}
                        {r.persenUntung !== null
                          ? ` (${tanda(r.untung)}${persen2(r.persenUntung)})`
                          : ""}
                      </Text>
                    </View>
                    <Text style={s.kecil}>sejak pembelian</Text>
                  </View>
                ) : null}

                <View style={s.barisKotak}>
                  <View style={s.kotak}>
                    <Text style={s.kecil}>Total modal</Text>
                    <Text style={s.nilaiKotak}>{uang(r.modal)}</Text>
                  </View>
                  <View style={s.kotak}>
                    <Text style={s.kecil}>Aset dipegang</Text>
                    <Text style={s.nilaiKotak}>
                      {r.jumlahAset}
                      <Text style={s.kecil}> di {data.kelas.length} kelas</Text>
                    </Text>
                  </View>
                </View>

                {r.adaPenjualan ? (
                  <Text style={s.kecil}>
                    Terealisasi{" "}
                    <Text
                      style={{
                        color: r.terealisasi >= 0 ? C.aqua : C.lilac,
                        fontWeight: "600",
                      }}
                    >
                      {tanda(r.terealisasi)}
                      {uang(Math.abs(r.terealisasi))}
                    </Text>
                  </Text>
                ) : null}

                {belumDinilai > 0 ? (
                  <Text style={s.kecil}>
                    {belumDinilai} aset belum dinilai (harga atau kurs USD
                    belum diisi), jadi belum dihitung di atas.
                  </Text>
                ) : null}
              </LinearGradient>

              <GrafikNilai data={data.snapshot} />
              <DaftarAset
                posisi={data.posisi}
                terjual={data.terjual}
                transaksi={data.transaksi}
                kurs={data.kurs}
                onBerubah={selesai}
                onHapus={setTargetHapus}
              />
              <AlokasiPortofolio kelas={data.kelas} />
              <KinerjaKelas kelas={data.kelas} />
            </>
          )}
        </ScrollView>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  layar: { flex: 1, backgroundColor: C.ink },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  tombolKembali: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  isi: { paddingHorizontal: 20, paddingTop: 4, gap: 16 },
  tombolBeli: {
    alignSelf: "flex-start",
    marginTop: 6,
    paddingHorizontal: 18,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.aqua,
    alignItems: "center",
    justifyContent: "center",
  },
  teksTombolBeli: { fontSize: 14, fontWeight: "700", color: C.ink },
  banner: {
    marginHorizontal: 20,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.aqua,
    backgroundColor: C.surface,
  },
  teksBanner: { fontSize: 13, fontWeight: "600", color: C.snow },
  tengah: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  judul: { fontSize: 24, fontWeight: "700", color: C.snow },
  redup: { fontSize: 14, lineHeight: 20, color: C.mist },
  kecil: { fontSize: 12, color: C.mist },
  tombolUlang: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: C.aqua,
  },
  teksTombolUlang: { fontSize: 14, fontWeight: "600", color: C.ink },
  barisLive: { flexDirection: "row", alignItems: "center", gap: 6 },
  titikLive: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.aqua,
  },
  titikMati: { backgroundColor: C.mist, opacity: 0.5 },
  teksLive: { fontSize: 12, fontWeight: "600", color: C.snow },
  kartuPolos: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    gap: 8,
  },
  labelTebal: { fontSize: 16, fontWeight: "600", color: C.snow },
  hero: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
    overflow: "hidden",
    gap: 12,
  },
  barisLabel: { flexDirection: "row", alignItems: "center", gap: 8 },
  angkaBesar: { fontSize: 32, fontWeight: "700", color: C.snow },
  barisChip: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  teksChip: { fontSize: 12, fontWeight: "600" },
  barisKotak: { flexDirection: "row", gap: 10, marginTop: 4 },
  kotak: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.55)",
    gap: 6,
  },
  nilaiKotak: { fontSize: 15, fontWeight: "700", color: C.snow },
});
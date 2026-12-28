import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { C } from "../../components/dashboard/panel-kartu";
import IkonMata from "../../components/ikon-mata";
import DialogHapus, {
  type TargetHapus,
} from "../../components/keuangan/dialog-hapus";
import FormAIKeuangan from "../../components/keuangan/form-ai-keuangan";
import FormAnggaran from "../../components/keuangan/form-anggaran";
import FormEkspor from "../../components/keuangan/form-ekspor";
import FormTransaksi from "../../components/keuangan/form-transaksi";
import GrafikBulanan from "../../components/keuangan/grafik-bulanan";
import KartuSkor from "../../components/keuangan/kartu-skor";
import KartuTransaksi from "../../components/keuangan/kartu-transaksi";
import { toast, WadahToast } from "../../components/toast";
import { useAuth } from "../../lib/auth";
import { buatFormatUang } from "../../lib/format";
import {
  geserBulan,
  namaBulan,
  useKeuangan,
  type Transaksi,
} from "../../lib/keuangan";
import {
  arsipkanTujuan,
  buatTransaksi,
  simpanAnggaran,
  type HasilKeuangan,
  type MasukanTransaksi,
} from "../../lib/keuangan-aksi";
import { usePrivasi } from "../../lib/privasi";

const KELUAR = "#FF7A8A";
const WARNA_BAGIAN = {
  dompet: C.brand,
  tabungan: C.lilac,
  investasi: C.aqua,
  piutang: C.snow,
  hutang: C.mist,
};
const IKON_ARSIP = "M4 7h16v3H4zM6 10v8a2 2 0 002 2h8a2 2 0 002-2v-8M10 14h4";

// Jalur ikon sama dengan web
const IKON_DOMPET =
  "M4 7h14a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2V7zm0 0V6a1 1 0 011-1h11M16 13h.01";
const IKON_MASUK = "M12 19V5M5 12l7-7 7 7";
const IKON_KELUAR = "M12 5v14M19 12l-7 7-7-7";
const IKON_TABUNGAN =
  "M4 10h16M6 10V7a2 2 0 012-2h8a2 2 0 012 2v3M5 10v7a2 2 0 002 2h10a2 2 0 002-2v-7";
const IKON_UNDUH = "M12 4v10m0 0l-4-4m4 4l4-4M5 19h14";

/* ---------- Komponen kecil ---------- */

function Ikon({
  d,
  warna,
  ukuran = 16,
}: {
  d: string;
  warna: string;
  ukuran?: number;
}) {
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
      <Path d={d} />
    </Svg>
  );
}

function Batang({ persen, warna }: { persen: number; warna: string }) {
  return (
    <View style={s.trek}>
      <View
        style={[
          s.isiTrek,
          { width: `${Math.min(Math.max(persen, 0), 100)}%`, backgroundColor: warna },
        ]}
      />
    </View>
  );
}

// Garis kecil dengan area di bawahnya, lebar mengikuti kartu
function Sparkline({ data }: { data: number[] }) {
  const [lebar, setLebar] = useState(0);
  const tinggi = 56;
  const pts = data.length >= 2 ? data : [0, data[0] ?? 0];
  const maks = Math.max(...pts, 1);
  const n = pts.length;
  const titik = pts.map(
    (v, i) => [(i / (n - 1)) * lebar, 50 - (v / maks) * 42] as const
  );
  const garis = titik
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  return (
    <View
      style={{ height: tinggi }}
      onLayout={(e) => setLebar(e.nativeEvent.layout.width)}
    >
      {lebar > 0 ? (
        <Svg width={lebar} height={tinggi}>
          <Path
            d={`${garis} L${lebar} ${tinggi} L0 ${tinggi} Z`}
            fill={C.ink}
            opacity={0.12}
          />
          <Path
            d={garis}
            fill="none"
            stroke={C.ink}
            strokeWidth={1.8}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </Svg>
      ) : null}
    </View>
  );
}

function TileMini({
  judul,
  nilai,
  d,
  warnaIkon,
  latar,
}: {
  judul: string;
  nilai: string;
  d: string;
  warnaIkon: string;
  latar: string;
}) {
  return (
    <View style={s.tile}>
      <View style={[s.ikonTile, { backgroundColor: latar }]}>
        <Ikon d={d} warna={warnaIkon} ukuran={14} />
      </View>
      <Text style={s.judulTile}>{judul}</Text>
      <Text style={s.nilaiTile} numberOfLines={1}>
        {nilai}
      </Text>
    </View>
  );
}

// Rp 5 jt, Rp 1,76 jt, Rp 750 rb (sama seperti web)
function ringkasUang(n: number, mata: string) {
  if (mata !== "IDR") return buatFormatUang(mata)(n);
  const a = Math.abs(n);
  const f = (x: number) =>
    (Math.round(x * 100) / 100).toString().replace(".", ",");
  const tanda = n < 0 ? "-" : "";
  if (a >= 1e9) return `${tanda}Rp ${f(a / 1e9)} M`;
  if (a >= 1e6) return `${tanda}Rp ${f(a / 1e6)} jt`;
  if (a >= 1e3) return `${tanda}Rp ${f(a / 1e3)} rb`;
  return `${tanda}Rp ${f(a)}`;
}

function topengUntuk(mata: string) {
  if (mata === "IDR") return "Rp ••••••••";
  if (mata === "USD") return "$ ••••••••";
  return "••••••••";
}

function infoTransaksi(t: Transaksi) {
  switch (t.type) {
    case "income":
      return { judul: t.category_name ?? "Pemasukan", tanda: "+", warna: C.aqua };
    case "expense":
      return { judul: t.category_name ?? "Pengeluaran", tanda: "-", warna: KELUAR };
    case "transfer":
      return {
        judul:
          t.arah_tabungan === "tarik" ? "Tarik dari tabungan" : "Setor ke tabungan",
        tanda: "",
        warna: C.lilac,
      };
    case "invest_buy":
      return { judul: "Beli aset", tanda: "", warna: C.mist };
    case "invest_sell":
      return { judul: "Jual aset", tanda: "", warna: C.mist };
    default:
      return { judul: "Transaksi", tanda: "", warna: C.mist };
  }
}

const WARNA_DONAT = [C.lilac, C.aqua, C.brand, "rgba(170,180,208,0.6)"];

function DonatPengeluaran({
  irisan,
  total,
  teksTotal,
}: {
  irisan: { nama: string; total: number }[];
  total: number;
  teksTotal: string;
}) {
  if (irisan.length === 0 || total <= 0) {
    return (
      <View style={s.kosongDonat}>
        <Text style={s.redup}>Belum ada pengeluaran bulan ini.</Text>
      </View>
    );
  }

  const R = 40;
  const K = 2 * Math.PI * R;

  // Posisi awal tiap irisan
  let jalan = 0;
  const awal = irisan.map((x) => {
    const a = jalan;
    jalan += (x.total / total) * K;
    return a;
  });

  return (
    <View style={{ gap: 20 }}>
      <View style={s.wadahDonat}>
        <Svg width={208} height={208} viewBox="0 0 100 100">
          <G rotation={-90} origin="50, 50">
            <Circle
              cx={50}
              cy={50}
              r={R}
              fill="none"
              stroke={C.line}
              strokeOpacity={0.5}
              strokeWidth={12}
            />
            {irisan.map((x, i) => {
              const panjang = (x.total / total) * K;
              const garis = Math.max(panjang - 1.5, 0.5);
              return (
                <Circle
                  key={`${x.nama}-${i}`}
                  cx={50}
                  cy={50}
                  r={R}
                  fill="none"
                  stroke={WARNA_DONAT[i] ?? WARNA_DONAT[3]}
                  strokeWidth={12}
                  strokeDasharray={`${garis} ${K - garis}`}
                  strokeDashoffset={-awal[i]}
                />
              );
            })}
          </G>
        </Svg>
        <View style={s.tengahDonat} pointerEvents="none">
          <Text style={s.kecil}>Total</Text>
          <Text style={s.totalDonat} numberOfLines={1} adjustsFontSizeToFit>
            {teksTotal}
          </Text>
        </View>
      </View>

      <View style={s.daftarDonat}>
        {irisan.map((x, i) => {
          const persen = Math.round((x.total / total) * 100);
          return (
            <View key={`${x.nama}-${i}`} style={s.itemDonat}>
              <View style={s.barisSpasi}>
                <Text style={[s.kecil, { flex: 1 }]} numberOfLines={1}>
                  {x.nama}
                </Text>
                <Text style={s.persenDonat}>{persen}%</Text>
              </View>
              <View style={s.trekTipis}>
                <View
                  style={{
                    height: 4,
                    borderRadius: 999,
                    width: `${persen}%`,
                    backgroundColor: WARNA_DONAT[i] ?? WARNA_DONAT[3],
                  }}
                />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function BarisRinci({
  label,
  nilai,
  warna,
}: {
  label: string;
  nilai: string;
  warna?: string;
}) {
  return (
    <View style={s.barisSpasi}>
      <Text style={s.kecil}>{label}</Text>
      <Text style={[s.nilaiRinci, warna ? { color: warna } : null]}>{nilai}</Text>
    </View>
  );
}

const LEVEL_HEATMAP = [
  "rgba(27,36,64,0.4)",
  "rgba(91,108,255,0.3)",
  "rgba(91,108,255,0.55)",
  "rgba(91,108,255,0.8)",
  C.aqua,
];
const HARI_SINGKAT = ["S", "S", "R", "K", "J", "S", "M"];

function HeatmapHarian({
  harian,
  bulan,
  hariKe,
  jumlahHari,
  tandaiHariIni,
  sembunyi,
  fmt,
}: {
  harian: Map<string, number>;
  bulan: string; // "YYYY-MM-01"
  hariKe: number;
  jumlahHari: number;
  tandaiHariIni: boolean;
  sembunyi: boolean;
  fmt: (n: number) => string;
}) {
  const [lebar, setLebar] = useState(0);
  const [dipilih, setDipilih] = useState<number | null>(null);

  const JARAK = 6;
  const lebarKisi = Math.min(lebar, 272);
  const sel = lebarKisi > 0 ? Math.floor((lebarKisi - JARAK * 6) / 7) : 0;

  const offset = (new Date(`${bulan}T00:00:00Z`).getUTCDay() + 6) % 7; // Senin = 0
  const awal = bulan.slice(0, 7);
  const kunciHari = (d: number) => `${awal}-${String(d).padStart(2, "0")}`;

  let maks = 0;
  for (const v of harian.values()) if (v > maks) maks = v;

  const level = (v: number) => {
    if (v <= 0 || maks <= 0) return 0;
    const r = v / maks;
    return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1;
  };

  // Sel kosong di awal (null), lalu tanggal 1 sampai akhir bulan, dipecah per minggu
  const semua: (number | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: jumlahHari }, (_, i) => i + 1),
  ];
  const minggu: (number | null)[][] = [];
  for (let i = 0; i < semua.length; i += 7) minggu.push(semua.slice(i, i + 7));

  return (
    <View onLayout={(e) => setLebar(e.nativeEvent.layout.width)}>
      {sel > 0 ? (
        <View style={{ width: lebarKisi, alignSelf: "center", gap: JARAK }}>
          <View style={s.barisHeat}>
            {HARI_SINGKAT.map((h, i) => (
              <Text key={i} style={[s.hariHeat, { width: sel }]}>
                {h}
              </Text>
            ))}
          </View>

          {minggu.map((baris, bi) => (
            <View key={bi} style={s.barisHeat}>
              {baris.map((d, i) => {
                if (d === null) {
                  return <View key={`k${i}`} style={{ width: sel, height: sel }} />;
                }
                const v = harian.get(kunciHari(d)) ?? 0;
                const depan = d > hariKe;
                const hariIni = tandaiHariIni && d === hariKe;
                return (
                  <Pressable
                    key={d}
                    onPress={() => setDipilih(dipilih === d ? null : d)}
                    accessibilityLabel={`Tanggal ${d}`}
                    style={{
                      width: sel,
                      height: sel,
                      borderRadius: 6,
                      backgroundColor: depan ? "transparent" : LEVEL_HEATMAP[level(v)],
                      borderWidth: hariIni || depan ? 1 : 0,
                      borderColor: hariIni
                        ? "rgba(245,247,255,0.7)"
                        : "rgba(27,36,64,0.4)",
                    }}
                  />
                );
              })}
            </View>
          ))}
        </View>
      ) : null}

      {dipilih !== null ? (
        <Text style={s.infoHeat}>
          {sembunyi
            ? `Tanggal ${dipilih}`
            : `${dipilih}: ${fmt(harian.get(kunciHari(dipilih)) ?? 0)}`}
        </Text>
      ) : null}

      <View style={s.legendaHeat}>
        <Text style={s.teksLegenda}>Sedikit</Text>
        {LEVEL_HEATMAP.map((w) => (
          <View key={w} style={[s.kotakLegenda, { backgroundColor: w }]} />
        ))}
        <Text style={s.teksLegenda}>Banyak</Text>
      </View>
    </View>
  );
}

/* ---------- Layar ---------- */

export default function Keuangan() {
  const router = useRouter();
  // null = bulan berjalan
  const [bulanPilihan, setBulanPilihan] = useState<string | null>(null);
  const [formTransaksi, setFormTransaksi] = useState(false);
  const [formAnggaran, setFormAnggaran] = useState(false);
  const [formEkspor, setFormEkspor] = useState(false);
  const [formAI, setFormAI] = useState(false);
  const [targetArsip, setTargetArsip] = useState<TargetHapus | null>(null);
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const { data, memuat, menyegarkan, galat, muat, segarkan } =
    useKeuangan(bulanPilihan);
  const { sembunyi, ganti } = usePrivasi();

  useFocusEffect(
    useCallback(() => {
      muat();
    }, [muat])
  );

  if (memuat && !data) {
    return (
      <View style={s.tengah}>
        <ActivityIndicator color={C.aqua} />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={s.tengah}>
        <Text style={s.judul}>Keuangan</Text>
        <Text style={s.redup}>
          {galat
            ? "Data keuangan belum bisa dimuat. Periksa koneksi lalu coba lagi."
            : "Memuat..."}
        </Text>
        {galat ? (
          <Pressable onPress={muat} style={s.tombolUlang} accessibilityRole="button">
            <Text style={s.teksTombolUlang}>Coba lagi</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const fmt = buatFormatUang(data.mataUang);
  const topeng = topengUntuk(data.mataUang);
  const uang = (n: number) => (sembunyi ? topeng : fmt(n));
  const ringkas = (n: number) =>
    sembunyi ? topeng : ringkasUang(n, data.mataUang);
  const r = data.ringkasan;

  // Bulan yang dipilih langsung dipakai untuk label, tanpa menunggu data selesai dimuat
  const bulanTampil = bulanPilihan ?? data.bulanIni;
  const sedangPindah = data.bulan !== bulanTampil;
  const diBulanIni = bulanTampil === data.bulanIni;

  // Anggaran disimpan untuk bulan yang datanya sedang tampil
  const bulanAnggaran = data.bulan;

  async function arsipkan(id: string): Promise<HasilKeuangan> {
    const hasil = await arsipkanTujuan(userId, id);
    if (hasil.ok) {
      toast.sukses(hasil.pesan);
      muat();
    }
    return hasil;
  }

  async function simpanBatas(batas: number): Promise<HasilKeuangan> {
    const hasil = await simpanAnggaran(userId, bulanAnggaran, batas);
    if (hasil.ok) {
      toast.sukses(hasil.pesan);
      muat();
    }
    return hasil;
  }

  async function simpanTransaksi(n: MasukanTransaksi): Promise<HasilKeuangan> {
    const hasil = await buatTransaksi(userId, n);
    if (hasil.ok) {
      toast.sukses(hasil.pesan);
      muat();
    }
    return hasil;
  }

  function pindahBulan(n: number) {
    if (!data) return;
    const tujuan = geserBulan(bulanTampil, n);
    if (tujuan > data.bulanIni) return;
    setBulanPilihan(tujuan === data.bulanIni ? null : tujuan);
  }

  // Grafik 14 hari terakhir (dalam bulan yang ditampilkan), sama seperti web
  const awalBulan = data.bulan.slice(0, 7);
  const dari = Math.max(1, data.hariKe - 13);
  const seriKeluar: number[] = [];
  for (let d = dari; d <= data.hariKe; d++) {
    seriKeluar.push(
      data.harianKeluar.get(`${awalBulan}-${String(d).padStart(2, "0")}`) ?? 0
    );
  }

  // Maksimal 4 irisan: 3 kategori teratas + "Lainnya" (sama seperti web)
  const irisan =
    data.perKategori.length > 4
      ? [
          ...data.perKategori.slice(0, 3),
          {
            nama: "Lainnya",
            total: data.perKategori.slice(3).reduce((n, x) => n + x.total, 0),
          },
        ]
      : data.perKategori;
  const totalStatistik = irisan.reduce((n, x) => n + x.total, 0);

  // Investasi: untung/rugi dari aset yang sudah dinilai
  const inv = data.investasi;
  const pl = Math.round((inv.nilai - inv.modal) * 100) / 100;
  const persenPl = inv.modal > 0 ? (pl / inv.modal) * 100 : null;
  const persenPlTeks =
    persenPl === null
      ? null
      : (Math.round(Math.abs(persenPl) * 10) / 10).toString().replace(".", ",");
  const belumDinilai = inv.jumlahAset - inv.jumlahDinilai;
  const tanda = (n: number) => (n >= 0 ? "+" : "−");

  return (
    <>
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={s.isi}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={menyegarkan}
          onRefresh={segarkan}
          tintColor={C.aqua}
          colors={[C.aqua]}
        />
      }
    >
      <View>
        <Text style={s.judul}>Keuangan</Text>
        <Text style={s.redup}>
          Ringkasan uang masuk, uang keluar, sisa anggaran, dan tabunganmu.
        </Text>
        <View style={s.barisAksi}>
          <Pressable
            onPress={() => setFormTransaksi(true)}
            accessibilityRole="button"
            style={({ pressed }) => [
              s.tombolTransaksi,
              { flex: 1, alignItems: "center" },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={s.teksTombolTransaksi}>+ Transaksi</Text>
          </Pressable>
          <Pressable
            onPress={() => setFormAI(true)}
            accessibilityRole="button"
            style={({ pressed }) => [s.tombolAI, pressed && { opacity: 0.8 }]}
          >
            <Text style={s.teksTombolAI}>✦ Tambah dengan AI</Text>
          </Pressable>
        </View>
      </View>

      {/* Pemilih bulan */}
      <View style={{ gap: 8 }}>
        <View style={s.barBulan}>
          <Pressable
            onPress={() => pindahBulan(-1)}
            accessibilityRole="button"
            accessibilityLabel="Bulan sebelumnya"
            style={({ pressed }) => [s.tombolBulan, pressed && { opacity: 0.7 }]}
          >
            <Text style={s.teksPanahBulan}>‹</Text>
          </Pressable>
          <View style={s.baganBulan}>
            <Text style={s.namaBulan}>{namaBulan(bulanTampil)}</Text>
            {sedangPindah && !galat ? (
              <ActivityIndicator size="small" color={C.aqua} />
            ) : null}
          </View>
          <Pressable
            onPress={() => pindahBulan(1)}
            disabled={diBulanIni}
            accessibilityRole="button"
            accessibilityLabel="Bulan berikutnya"
            style={({ pressed }) => [
              s.tombolBulan,
              diBulanIni && { opacity: 0.4 },
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={s.teksPanahBulan}>›</Text>
          </Pressable>
        </View>
        {!diBulanIni ? (
          <Pressable onPress={() => setBulanPilihan(null)} accessibilityRole="button">
            <Text style={s.tautanBulanIni}>Ke bulan ini</Text>
          </Pressable>
        ) : null}
      </View>

      {formEkspor ? (
        <FormEkspor
          bulan={bulanTampil}
          onTutup={() => setFormEkspor(false)}
          onSelesai={(pesan) => {
            setFormEkspor(false);
            toast.sukses(pesan);
          }}
        />
      ) : null}

      {galat ? (
        <View style={s.galatBar}>
          <Text style={[s.kecil, { flex: 1 }]}>Gagal memuat bulan ini.</Text>
          <Pressable onPress={muat} accessibilityRole="button">
            <Text style={s.teksCobaLagi}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={{ gap: 16, opacity: sedangPindah ? 0.4 : 1 }}>
        {/* Kartu hero: saldo dompet */}
        <View style={s.hero}>
          <View style={s.barisSpasi}>
            <View style={s.chipHero}>
              <Ikon d={IKON_DOMPET} warna={C.ink} ukuran={14} />
              <Text style={s.teksChipHero}>Saldo Dompet (Aktif)</Text>
            </View>
            <View style={s.kananHero}>
              <View style={s.pilBulan}>
                <Text style={s.teksPilBulan}>{namaBulan(bulanTampil)}</Text>
              </View>
              <Pressable
                onPress={ganti}
                accessibilityRole="button"
                accessibilityLabel={sembunyi ? "Tampilkan nominal" : "Sembunyikan nominal"}
                style={({ pressed }) => [s.tombolMata, pressed && { opacity: 0.7 }]}
              >
                <IkonMata coret={sembunyi} warna={C.ink} />
              </Pressable>
            </View>
          </View>

          <Text style={s.saldoHero} numberOfLines={1} adjustsFontSizeToFit>
            {uang(data.saldoDompet)}
          </Text>
          <Text style={s.subHero}>Uang yang siap digunakan sehari-hari</Text>

          <View style={{ marginTop: 16 }}>
            <Sparkline data={seriKeluar} />
          </View>
          <Text style={s.kakiHero}>Pengeluaran 14 hari terakhir</Text>
        </View>

        {/* Tiga ubin */}
        <View style={s.barisTile}>
          <TileMini
            judul="Pemasukan"
            nilai={ringkas(r.pemasukan)}
            d={IKON_MASUK}
            warnaIkon={C.aqua}
            latar="rgba(50,217,255,0.15)"
          />
          <TileMini
            judul="Pengeluaran"
            nilai={ringkas(r.pengeluaran)}
            d={IKON_KELUAR}
            warnaIkon={C.brand}
            latar="rgba(91,108,255,0.2)"
          />
          <TileMini
            judul="Tabungan"
            nilai={ringkas(data.saldoTabungan)}
            d={IKON_TABUNGAN}
            warnaIkon={C.lilac}
            latar="rgba(167,139,250,0.15)"
          />
        </View>

        {/* Aset, Hutang, Ekspor */}
        <View style={s.barisMenu}>
          <Pressable
            onPress={() => router.push("/aset" as never)}
            accessibilityRole="button"
            style={[s.tombolMenu, { backgroundColor: C.aqua }]}
          >
            <Text style={s.teksMenu}>Aset</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/hutang" as never)}
            accessibilityRole="button"
            style={[s.tombolMenu, { backgroundColor: C.lilac }]}
          >
            <Text style={s.teksMenu}>Hutang</Text>
          </Pressable>
          <Pressable
            onPress={() => setFormEkspor(true)}
            accessibilityRole="button"
            accessibilityLabel="Ekspor laporan"
            style={s.tombolUnduh}
          >
            <Ikon d={IKON_UNDUH} warna={C.snow} />
          </Pressable>
        </View>

        {/* Total kekayaan */}
        <View style={s.kartu}>
          <View style={s.barisSpasi}>
            <Text style={s.labelTebal}>Total Kekayaan</Text>
            <Text style={[s.kecil, { flexShrink: 1 }]} numberOfLines={1}>
              Harta dikurangi hutang
            </Text>
          </View>
          <Text style={s.angkaBesar}>{uang(data.kekayaan.total)}</Text>
          <View style={{ gap: 12, marginTop: 4 }}>
            {data.kekayaan.bagian.map((b) => (
              <View key={b.kunci} style={s.barisSpasi}>
                <View style={[s.titik, { backgroundColor: WARNA_BAGIAN[b.kunci] }]} />
                <Text style={[s.teksBagian, { flex: 1 }]}>{b.label}</Text>
                <Text style={s.nilaiBagian}>{uang(b.nilai)}</Text>
                <Text style={[s.kecil, { width: 36, textAlign: "right" }]}>
                  {Math.round(b.persen)}%
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Skor keuangan */}
        <KartuSkor
          bulan={data.bulan}
          hariIni={data.hariIni}
          pemicu={data.transaksi}
        />

        {/* Grafik pemasukan vs pengeluaran */}
        <GrafikBulanan
          bulan={data.bulan}
          namaBulan={namaBulan(data.bulan)}
          hariKe={data.hariKe}
          jumlahHari={data.jumlahHari}
          harianMasuk={data.harianMasuk}
          harianKeluar={data.harianKeluar}
          uang={uang}
          pemicu={data.transaksi}
        />

        {/* Distribusi pengeluaran */}
        <View style={s.kartu}>
          <View style={s.barisSpasi}>
            <Text style={s.labelTebal}>Distribusi Pengeluaran</Text>
            <Text style={s.kecil}>{namaBulan(bulanTampil)}</Text>
          </View>
          <DonatPengeluaran
            irisan={irisan}
            total={totalStatistik}
            teksTotal={uang(totalStatistik)}
          />
        </View>

        {/* Sisa anggaran */}
        <View style={s.kartu}>
          <View style={s.barisSpasi}>
            <Text style={s.label}>Sisa anggaran</Text>
            <Pressable
              onPress={() => setFormAnggaran(true)}
              accessibilityRole="button"
              style={({ pressed }) => [s.tombolAtur, pressed && { opacity: 0.8 }]}
            >
              <Text style={s.teksAtur}>{r.batas === null ? "Atur" : "Ubah"}</Text>
            </Pressable>
          </View>
          {r.batas === null ? (
            <Text style={s.teksTebal}>Batas anggaran belum diatur.</Text>
          ) : (
            <>
              <Text style={s.angkaSisa}>{uang(r.sisa ?? 0)}</Text>
              <Batang persen={r.persenPakai} warna={r.melebihi ? C.lilac : C.aqua} />
              <Text style={s.kecil}>
                {r.melebihi ? "Melebihi batas · " : ""}
                Terpakai {uang(r.pengeluaran)} dari {uang(r.batas)}
              </Text>
            </>
          )}
        </View>

        {/* Tujuan tabungan */}
        <View style={s.kartu}>
          <Text style={s.labelTebal}>Tujuan Tabungan</Text>
          {data.tujuan.length === 0 && data.saldoTanpaTujuan <= 0 ? (
            <Text style={s.redup}>
              Belum ada tabungan. Buat tujuan lewat tab Tabungan di + Transaksi.
            </Text>
          ) : (
            <View style={{ gap: 16 }}>
              {data.tujuan.map((g) => {
                const persen =
                  g.target && g.target > 0
                    ? Math.min(Math.round((g.saldo / g.target) * 100), 100)
                    : null;
                return (
                  <View key={g.id}>
                    <View style={s.barisSpasi}>
                      <Text style={s.namaTujuan} numberOfLines={1}>
                        {g.title}
                      </Text>
                      <View style={s.kananTujuan}>
                        <Text style={s.saldoTujuan}>{uang(g.saldo)}</Text>
                        {g.saldo === 0 ? (
                          <Pressable
                            onPress={() =>
                              setTargetArsip({ id: g.id, judul: g.title, nominal: "" })
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`Arsipkan tujuan ${g.title}`}
                            style={s.tombolArsip}
                          >
                            <Ikon d={IKON_ARSIP} warna={C.mist} ukuran={16} />
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                    {persen !== null ? (
                      <>
                        <View style={{ marginTop: 8 }}>
                          <Batang persen={persen} warna={C.lilac} />
                        </View>
                        <Text style={[s.kecil, { marginTop: 6 }]}>
                          {persen}% dari target {uang(g.target ?? 0)}
                        </Text>
                      </>
                    ) : null}
                  </View>
                );
              })}
              {data.saldoTanpaTujuan > 0 ? (
                <View style={s.barisSpasi}>
                  <Text style={s.namaTujuan}>Tanpa tujuan</Text>
                  <Text style={s.saldoTujuan}>{uang(data.saldoTanpaTujuan)}</Text>
                </View>
              ) : null}
            </View>
          )}
        </View>

        {/* Investasi */}
        <View style={s.kartu}>
          <Text style={s.labelTebal}>Investasi</Text>
          {inv.jumlahAset === 0 && !inv.adaPenjualan ? (
            <Text style={s.redup}>Belum ada investasi.</Text>
          ) : (
            <>
              <View style={{ gap: 4 }}>
                <Text style={s.kecil}>Nilai portofolio</Text>
                <Text style={s.angkaSisa}>{uang(inv.nilai)}</Text>
              </View>

              <View style={s.rincian}>
                <BarisRinci label="Total modal" nilai={uang(inv.modal)} />
                {inv.jumlahDinilai > 0 ? (
                  <BarisRinci
                    label="Untung / rugi"
                    nilai={`${tanda(pl)}${uang(Math.abs(pl))}${
                      persenPlTeks !== null ? ` (${persenPlTeks}%)` : ""
                    }`}
                    warna={pl >= 0 ? C.aqua : C.lilac}
                  />
                ) : null}
                {inv.adaPenjualan ? (
                  <BarisRinci
                    label="Terealisasi"
                    nilai={`${tanda(inv.terealisasi)}${uang(Math.abs(inv.terealisasi))}`}
                    warna={inv.terealisasi >= 0 ? C.aqua : C.lilac}
                  />
                ) : null}
              </View>

              {belumDinilai > 0 ? (
                <Text style={s.catatKecil}>
                  {belumDinilai} aset belum dinilai (harga atau kurs USD belum
                  diisi), jadi belum dihitung di atas.
                </Text>
              ) : null}

              <Pressable
                onPress={() => router.push("/aset" as never)}
                accessibilityRole="button"
                accessibilityLabel="Lihat aset"
                style={s.tombolAset}
              >
                <Text style={s.teksTombolAset}>Lihat aset</Text>
              </Pressable>
            </>
          )}
        </View>

        {/* Daftar transaksi */}
        <View style={s.kartu}>
          <KartuTransaksi
            daftar={data.transaksi}
            galat={data.galatTransaksi}
            uang={uang}
            mataUang={data.mataUang}
            namaBulan={namaBulan(bulanTampil)}
            kategori={data.kategori}
            hariIni={data.hariIni}
            tujuan={data.tujuan}
            saldoTanpaTujuan={data.saldoTanpaTujuan}
            onBerubah={muat}
          />
        </View>

        {/* Aktivitas harian */}
        <View style={s.kartu}>
          <View style={s.barisSpasi}>
            <Text style={s.labelTebal}>Aktivitas Harian</Text>
            <Text style={s.kecil}>Pengeluaran</Text>
          </View>
          <HeatmapHarian
            key={data.bulan}
            harian={data.harianKeluar}
            bulan={data.bulan}
            hariKe={data.hariKe}
            jumlahHari={data.jumlahHari}
            tandaiHariIni={data.adaBulanIni}
            sembunyi={sembunyi}
            fmt={fmt}
          />
        </View>
      </View>
    </ScrollView>

    <FormTransaksi
      terbuka={formTransaksi}
      onTutup={() => setFormTransaksi(false)}
      onSimpan={simpanTransaksi}
      kategori={data.kategori}
      hariIni={data.hariIni}
      tujuan={data.tujuan}
      saldoTanpaTujuan={data.saldoTanpaTujuan}
      mataUang={data.mataUang}
    />
    <FormAIKeuangan
      terbuka={formAI}
      onTutup={() => setFormAI(false)}
      onTersimpan={muat}
    />
    <DialogHapus
      target={targetArsip}
      onTutup={() => setTargetArsip(null)}
      onHapus={arsipkan}
      tajuk="Yakin ingin mengarsipkan tujuan?"
      deskripsi={(d) =>
        `Tujuan "${d.judul}" akan disembunyikan dari daftar. Hanya tujuan yang saldonya kosong yang bisa diarsipkan.`
      }
      labelYa="Ya, arsipkan"
    />
    <FormAnggaran
      terbuka={formAnggaran}
      onTutup={() => setFormAnggaran(false)}
      onSimpan={simpanBatas}
      namaBulan={namaBulan(data.bulan)}
      batasSaatIni={r.batas}
      mataUang={data.mataUang}
    />
    <WadahToast />
    </>
  );
}

const s = StyleSheet.create({
  tombolAset: {
    marginTop: 4,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  teksTombolAset: { fontSize: 14, fontWeight: "600", color: C.snow },
  isi: { padding: 20, paddingBottom: 130, gap: 16 },
  barisMenu: { flexDirection: "row", gap: 8 },
  tombolMenu: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  teksMenu: { fontSize: 14, fontWeight: "700", color: C.ink },
  tombolUnduh: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  titik: { width: 8, height: 8, borderRadius: 4 },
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

  // Pemilih bulan: dua tombol bulat, nama bulan di tengah
  barBulan: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  tombolBulan: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  teksPanahBulan: { fontSize: 22, color: C.snow, lineHeight: 26 },
  baganBulan: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  namaBulan: { fontSize: 14, fontWeight: "600", color: C.snow },
  tautanBulanIni: {
    fontSize: 12,
    fontWeight: "600",
    color: C.lilac,
    textAlign: "center",
  },
  galatBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: KELUAR,
    backgroundColor: C.surface,
  },
  teksCobaLagi: { fontSize: 13, fontWeight: "600", color: C.aqua },

  // Kartu hero
  hero: {
    padding: 20,
    borderRadius: 24,
    backgroundColor: C.lilac,
    overflow: "hidden",
  },
  chipHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(8,11,22,0.1)",
  },
  teksChipHero: { fontSize: 11, fontWeight: "600", color: C.ink },
  kananHero: { flexDirection: "row", alignItems: "center", gap: 8 },
  pilBulan: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: C.ink,
  },
  teksPilBulan: { fontSize: 11, fontWeight: "600", color: C.lilac },
  tombolMata: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(8,11,22,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  saldoHero: { marginTop: 20, fontSize: 34, fontWeight: "600", color: C.ink },
  subHero: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(8,11,22,0.7)",
  },
  kakiHero: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: "500",
    color: "rgba(8,11,22,0.6)",
  },

  // Tiga ubin
  barisTile: { flexDirection: "row", gap: 8 },
  tile: {
    flex: 1,
    minWidth: 0,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  ikonTile: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  judulTile: { marginTop: 10, fontSize: 11, color: C.mist },
  nilaiTile: { marginTop: 2, fontSize: 13, fontWeight: "600", color: C.snow },

  kartu: {
    padding: 16,
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  label: { fontSize: 13, fontWeight: "500", color: C.mist },
  labelTebal: { fontSize: 14, fontWeight: "600", color: C.snow },
  teksTebal: { fontSize: 14, fontWeight: "600", color: C.snow },
  angkaBesar: { fontSize: 28, fontWeight: "700", color: C.snow },
  barisSpasi: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  teksBagian: { fontSize: 13, color: C.mist },
  nilaiBagian: { fontSize: 13, fontWeight: "600", color: C.snow },
  trek: {
    height: 6,
    borderRadius: 999,
    backgroundColor: C.line,
    overflow: "hidden",
  },
    isiTrek: { height: 6, borderRadius: 999 },

  // Donat distribusi pengeluaran
  kosongDonat: {
    paddingVertical: 36,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: C.line,
    alignItems: "center",
  },
  wadahDonat: { width: 208, height: 208, alignSelf: "center" },
  tengahDonat: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 36,
  },
  totalDonat: { marginTop: 2, fontSize: 18, fontWeight: "600", color: C.snow },
  daftarDonat: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  itemDonat: { width: "47%", gap: 6 },
  persenDonat: { fontSize: 12, fontWeight: "600", color: C.snow },

  // Sisa anggaran, tujuan tabungan, investasi
  angkaSisa: { fontSize: 24, fontWeight: "600", color: C.snow },
  namaTujuan: { flex: 1, fontSize: 14, fontWeight: "500", color: C.snow },
  saldoTujuan: { fontSize: 14, fontWeight: "500", color: C.lilac },
  kananTujuan: { flexDirection: "row", alignItems: "center", gap: 8 },
  tombolArsip: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  rincian: {
    gap: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  nilaiRinci: { fontSize: 12, fontWeight: "500", color: C.snow },
  catatKecil: { fontSize: 11, lineHeight: 16, color: C.mist },

  // Tombol + Transaksi
  barisAksi: { flexDirection: "row", gap: 8, marginTop: 12 },
  tombolTransaksi: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: C.aqua,
  },
  teksTombolTransaksi: { fontSize: 13, fontWeight: "600", color: C.ink },
  tombolAI: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksTombolAI: { fontSize: 13, fontWeight: "600", color: C.snow },
  tombolAtur: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksAtur: { fontSize: 12, color: C.mist },

  // Heatmap aktivitas harian
  barisHeat: { flexDirection: "row", gap: 6 },
  hariHeat: {
    textAlign: "center",
    fontSize: 10,
    fontWeight: "500",
    color: C.mist,
  },
  infoHeat: { marginTop: 12, fontSize: 12, color: C.mist, textAlign: "center" },
  legendaHeat: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
    marginTop: 16,
  },
  kotakLegenda: { width: 10, height: 10, borderRadius: 2 },
  teksLegenda: { fontSize: 10, color: C.mist },
  trekTipis: {
    height: 4,
    borderRadius: 999,
    backgroundColor: "rgba(27,36,64,0.6)",
    overflow: "hidden",
  },

  barisTransaksi: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  garisAtas: { borderTopWidth: 1, borderTopColor: C.line },
  judulTransaksi: { fontSize: 14, fontWeight: "600", color: C.snow },
  nilaiTransaksi: { fontSize: 14, fontWeight: "700" },
});
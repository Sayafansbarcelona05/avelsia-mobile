import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import type {
  PosisiAset,
  PosisiTerjual,
  TransaksiAset,
} from "../../lib/aset";
import { INFO_BELI } from "../../lib/aset-aksi";
import { usePrivasi, useUangIdr } from "../../lib/privasi";
import { C } from "../dashboard/panel-kartu";
import type { TargetHapus } from "../keuangan/dialog-hapus";
import FormPerbaruiHarga from "./form-perbarui-harga";
import FormTransaksiAset from "./form-transaksi-aset";
import FormUbahAset from "./form-ubah-aset";
import RiwayatAset from "./riwayat-aset";

export const URUTAN = [
  "idx_stock",
  "us_stock",
  "mutual_fund",
  "bond",
  "crypto",
  "gold",
];

// Warna per kelas aset
export const WARNA_KELAS: Record<string, string> = {
  idx_stock: C.aqua,
  us_stock: C.lilac,
  mutual_fund: C.snow,
  bond: C.mist,
  crypto: "#8B7FC7",
  gold: C.brand,
};

/* ---------- Format angka (id-ID, tanpa Intl supaya aman di Hermes) ---------- */

const titik = (bulat: string) => bulat.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function angka(n: number, maxDesimal: number) {
  const [b, d = ""] = n.toFixed(maxDesimal).split(".");
  const desimal = d.replace(/0+$/, "");
  return desimal ? `${titik(b)},${desimal}` : titik(b);
}

function teksHarga(n: number, mata: string) {
  // Harga besar (mis. Bitcoin) tanpa desimal supaya tidak bising
  const desimal = n < 1 ? 8 : n >= 1000 ? 0 : 2;
  return mata === "USD" ? `US$${angka(n, desimal)}` : `Rp ${angka(n, desimal)}`;
}

const teksPersen = (n: number) =>
  `${Math.abs(n).toFixed(1).replace(".", ",")}%`;
const tanda = (n: number) => (n >= 0 ? "+" : "−");

export function lalu(iso: string | null) {
  if (!iso) return "";
  const m = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  );
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} mnt lalu`;
  if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
  return `${Math.floor(m / 1440)} hari lalu`;
}

/* ---------- Grafik mini ---------- */

function Mini({
  seri,
  warna,
  id,
}: {
  seri: number[];
  warna: string;
  id: string;
}) {
  if (seri.length < 2) return null;
  const L = 92;
  const T = 38;
  const min = Math.min(...seri);
  const rentang = Math.max(...seri) - min || 1;
  const garis = seri
    .map((v, i) => {
      const x = (i / (seri.length - 1)) * L;
      const y = T - 3 - ((v - min) / rentang) * (T - 8);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  const area = `${garis} L${L} ${T} L0 ${T} Z`;
  return (
    <Svg width={L} height={T}>
      <Defs>
        <LinearGradient id={`g-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={warna} stopOpacity={0.3} />
          <Stop offset="1" stopColor={warna} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={area} fill={`url(#g-${id})`} />
      <Path
        d={garis}
        fill="none"
        stroke={warna}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/* ---------- Kartu satu aset ---------- */

function KartuAset({
  p,
  riwayat,
  kurs,
  onBerubah,
  onHapus,
}: {
  p: PosisiAset;
  riwayat: TransaksiAset[];
  kurs: number | null;
  onBerubah: (pesan: string) => void;
  onHapus: (t: TargetHapus) => void;
}) {
  const [form, setForm] = useState<
    { mode: "jual" } | { mode: "ubah"; t: TransaksiAset } | null
  >(null);
  const uang = useUangIdr();
  const { sembunyi } = usePrivasi();
  const [ubahAset, setUbahAset] = useState(false);
  const [perbarui, setPerbarui] = useState(false);
  // Harga manual: hanya aset tanpa kode (harga otomatis butuh kode)
  const manual = !(INFO_BELI[p.kelas]?.pakaiTicker && p.ticker);

  function hapus(t: TransaksiAset) {
    onHapus({
      id: t.id,
      judul: `${t.sisi === "jual" ? "Jual" : "Beli"} ${p.nama}`,
      nominal: uang(t.totalIdr),
    });
  }
  const wk = WARNA_KELAS[p.kelas] ?? C.mist;
  const inisial = (p.ticker ?? p.nama).slice(0, 2).toUpperCase();
  const untung = p.untungIdr;
  const warnaUntung = untung !== null && untung < 0 ? C.lilac : C.aqua;
  const naikSeri =
    p.seri.length > 1 ? p.seri[p.seri.length - 1] >= p.seri[0] : true;
  const kapan = lalu(p.hargaDiperbarui);

  return (
    <View style={s.kartu}>
      {/* Baris 1: identitas dan nilai */}
      <View style={s.baris}>
        <View style={[s.avatar, { backgroundColor: `${wk}26` }]}>
          <Text style={[s.teksAvatar, { color: wk }]}>{inisial}</Text>
        </View>

        <View style={s.tengah}>
          <View style={s.barisNama}>
            <Text style={s.nama} numberOfLines={1}>
              {p.nama}
            </Text>
            {p.ticker ? (
              <View style={s.lencana}>
                <Text style={s.teksLencana}>{p.ticker}</Text>
              </View>
            ) : null}
          </View>
          <Text style={s.kecil} numberOfLines={1}>
            {sembunyi ? "••••" : angka(p.jumlah, 8)} {p.satuan ?? ""}
          </Text>
        </View>

        <View style={s.kanan}>
          {p.nilaiIdr !== null ? (
            <Text style={s.nilai}>{uang(p.nilaiIdr)}</Text>
          ) : (
            <Text style={s.kecil}>Belum dinilai</Text>
          )}
          {untung !== null ? (
            <Text style={[s.untung, { color: warnaUntung }]}>
              {tanda(untung)}
              {uang(Math.abs(untung))}
              {p.persenUntung !== null
                ? ` · ${teksPersen(p.persenUntung)}`
                : ""}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={s.garis} />

      {/* Baris 2: harga dan grafik */}
      <View style={s.baris}>
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={s.kecil}>Harga{kapan ? ` · ${kapan}` : ""}</Text>
          {p.harga !== null ? (
            <Text style={s.harga} numberOfLines={1}>
              {teksHarga(p.harga, p.mata)}
            </Text>
          ) : (
            <Text style={s.kecil}>Harga belum diisi</Text>
          )}
          {p.perubahanHari !== null ? (
            <View style={s.barisChip}>
              <View style={s.chip}>
                <Text
                  style={[
                    s.teksChip,
                    { color: p.perubahanHari >= 0 ? C.aqua : C.lilac },
                  ]}
                >
                  {p.perubahanHari >= 0 ? "▲" : "▼"}{" "}
                  {teksPersen(p.perubahanHari)}
                </Text>
              </View>
              <Text style={s.kecil}>hari ini</Text>
            </View>
          ) : null}
        </View>
        <Mini seri={p.seri} warna={naikSeri ? C.aqua : C.lilac} id={p.id} />
      </View>

      <RiwayatAset
        p={p}
        daftar={riwayat}
        onUbah={(t) => setForm({ mode: "ubah", t })}
        onHapus={hapus}
      />

      <View style={s.barisAksi}>
        <Pressable
          onPress={() => setForm({ mode: "jual" })}
          accessibilityRole="button"
          accessibilityLabel={`Jual ${p.nama}`}
          style={s.tombolJual}
        >
          <Text style={s.teksTombolJual}>Jual</Text>
        </Pressable>
        <Pressable
          onPress={() => setUbahAset(true)}
          accessibilityRole="button"
          accessibilityLabel={`Ubah ${p.nama}`}
          style={s.tombolJual}
        >
          <Text style={s.teksTombolJual}>Ubah</Text>
        </Pressable>
        {manual ? (
          <Pressable
            onPress={() => setPerbarui(true)}
            accessibilityRole="button"
            accessibilityLabel={`Perbarui harga ${p.nama}`}
            style={s.tombolJual}
          >
            <Text style={s.teksTombolJual}>Perbarui harga</Text>
          </Pressable>
        ) : null}
      </View>

      {form ? (
        <FormTransaksiAset
          mode={form.mode}
          p={p}
          transaksi={form.mode === "ubah" ? form.t : undefined}
          kursAcuan={kurs}
          onTutup={() => setForm(null)}
          onSelesai={(pesan) => {
            setForm(null);
            onBerubah(pesan);
          }}
        />
      ) : null}

      {ubahAset ? (
        <FormUbahAset
          p={p}
          onTutup={() => setUbahAset(false)}
          onSelesai={(pesan) => {
            setUbahAset(false);
            onBerubah(pesan);
          }}
        />
      ) : null}

      {perbarui ? (
        <FormPerbaruiHarga
          p={p}
          onTutup={() => setPerbarui(false)}
          onSelesai={(pesan) => {
            setPerbarui(false);
            onBerubah(pesan);
          }}
        />
      ) : null}
    </View>
  );
}

/* ---------- Kartu aset yang sudah habis dijual ---------- */

const BULAN = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

function tanggalJual(t: string): string {
  const [y, m, d] = t.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return t;
  return `${d} ${BULAN[m - 1]} ${y}`;
}

// Aset yang sudah habis tidak ada di data.posisi, jadi dibuatkan posisi sederhana
// untuk RiwayatAset dan form ubah (hargaRata kosong, modal 0, seperti di web)
function posisiDariTerjual(t: PosisiTerjual): PosisiAset {
  return {
    id: t.id,
    kelas: t.kelas,
    label: t.label,
    nama: t.nama,
    ticker: t.ticker,
    mata: t.mata,
    satuan: null,
    jumlah: 0,
    modalAsli: 0,
    modalIdr: 0,
    hargaRata: null,
    harga: null,
    hargaDiperbarui: null,
    nilaiIdr: null,
    untungIdr: null,
    persenUntung: null,
    perubahanHari: null,
    seri: [],
  };
}

function KartuTerjual({
  t,
  asli,
  riwayat,
  kurs,
  onBerubah,
  onHapus,
}: {
  t: PosisiTerjual;
  asli?: PosisiAset; // ada kalau asetnya masih punya sisa
  riwayat: TransaksiAset[];
  kurs: number | null;
  onBerubah: (pesan: string) => void;
  onHapus: (t: TargetHapus) => void;
}) {
  const uang = useUangIdr();
  const p = posisiDariTerjual(t); // untuk riwayat: tanpa harga rata-rata dan modal
  const pForm = asli ?? p; // untuk form Ubah: posisi asli kalau masih ada sisa
  const { sembunyi } = usePrivasi();
  const [form, setForm] = useState<TransaksiAset | null>(null);

  function hapus(x: TransaksiAset) {
    onHapus({
      id: x.id,
      judul: `${x.sisi === "jual" ? "Jual" : "Beli"} ${t.nama}`,
      nominal: uang(x.totalIdr),
    });
  }
  const wk = WARNA_KELAS[t.kelas] ?? C.mist;
  const inisial = (t.ticker ?? t.nama).slice(0, 2).toUpperCase();
  const warna = t.plIdr < 0 ? C.lilac : C.aqua;
  const persen = t.modalIdr > 0 ? (t.plIdr / t.modalIdr) * 100 : null;

  return (
    <View style={s.kartu}>
      <View style={s.baris}>
        <View style={[s.avatar, { backgroundColor: `${wk}26` }]}>
          <Text style={[s.teksAvatar, { color: wk }]}>{inisial}</Text>
        </View>

        <View style={s.tengah}>
          <View style={s.barisNama}>
            <Text style={s.nama} numberOfLines={1}>
              {t.nama}
            </Text>
            {t.ticker ? (
              <View style={s.lencana}>
                <Text style={s.teksLencana}>{t.ticker}</Text>
              </View>
            ) : null}
          </View>
          <Text style={s.kecil} numberOfLines={2}>
            {t.label} · {t.jumlahJual}× jual
            {t.qty > 0
              ? ` · sisa ${sembunyi ? "••••" : angka(t.qty, 8)}${t.satuan ? ` ${t.satuan}` : ""}`
              : ""}
            {t.terakhir ? ` · terakhir ${tanggalJual(t.terakhir)}` : ""}
          </Text>
        </View>

        <View style={s.kanan}>
          <Text style={s.nilai}>{uang(t.hasilIdr)}</Text>
          <Text style={s.kecil}>hasil jual</Text>
          <Text style={[s.untung, { color: warna }]}>
            {tanda(t.plIdr)}
            {uang(Math.abs(t.plIdr))}
            {persen !== null ? ` · ${teksPersen(persen)}` : ""}
          </Text>
        </View>
      </View>

      <RiwayatAset
        p={p}
        daftar={riwayat}
        onUbah={(x) => setForm(x)}
        onHapus={hapus}
      />

      {form ? (
        <FormTransaksiAset
          mode="ubah"
          p={pForm}
          transaksi={form}
          kursAcuan={kurs}
          onTutup={() => setForm(null)}
          onSelesai={(pesan) => {
            setForm(null);
            onBerubah(pesan);
          }}
        />
      ) : null}
    </View>
  );
}

/* ---------- Panel: tab filter + label kelas ---------- */

export default function DaftarAset({
  posisi,
  terjual,
  transaksi,
  kurs,
  onBerubah,
  onHapus,
}: {
  posisi: PosisiAset[];
  terjual: PosisiTerjual[];
  transaksi: Record<string, TransaksiAset[]>;
  kurs: number | null;
  onBerubah: (pesan: string) => void;
  onHapus: (t: TargetHapus) => void;
}) {
  const [pilih, setPilih] = useState("semua");
  const uang = useUangIdr();

  const kelompok: { kelas: string; label: string; daftar: PosisiAset[] }[] = [];
  for (const p of posisi) {
    let k = kelompok.find((x) => x.kelas === p.kelas);
    if (!k) {
      k = { kelas: p.kelas, label: p.label, daftar: [] };
      kelompok.push(k);
    }
    k.daftar.push(p);
  }
  kelompok.sort((a, b) => URUTAN.indexOf(a.kelas) - URUTAN.indexOf(b.kelas));

  // Terjual: semua aset yang pernah dijual, termasuk yang baru dijual sebagian (sama seperti web)
  const tutup = terjual;
  const plTotal = terjual.reduce((n, t) => n + t.plIdr, 0);
  const modalLepas = terjual.reduce((n, t) => n + t.modalIdr, 0);
  const persenTotal = modalLepas > 0 ? (plTotal / modalLepas) * 100 : 0;

  const aktif =
    (pilih === "terjual" && tutup.length > 0) ||
    pilih === "semua" ||
    kelompok.some((k) => k.kelas === pilih)
      ? pilih
      : "semua";
  const tampil =
    aktif === "terjual"
      ? []
      : aktif === "semua"
        ? kelompok
        : kelompok.filter((k) => k.kelas === aktif);

  const tab = [
    { kunci: "semua", label: "Semua", jumlah: posisi.length },
    ...kelompok.map((k) => ({
      kunci: k.kelas,
      label: k.label,
      jumlah: k.daftar.length,
    })),
    ...(tutup.length > 0
      ? [{ kunci: "terjual", label: "Terjual", jumlah: tutup.length }]
      : []),
  ];

  return (
    <View style={s.panel}>
      <View style={s.barisJudul}>
        <Text style={s.judul}>Aset Terlacak</Text>
        <View style={s.pil}>
          <Text style={s.teksPil}>{posisi.length} aset</Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {tab.map((t) => {
          const hidup = t.kunci === aktif;
          return (
            <Pressable
              key={t.kunci}
              onPress={() => setPilih(t.kunci)}
              accessibilityRole="button"
              accessibilityState={{ selected: hidup }}
              style={[s.tab, hidup ? s.tabAktif : null]}
            >
              <Text style={[s.teksTab, hidup ? s.teksTabAktif : null]}>
                {t.label}
              </Text>
              <Text style={[s.jumlahTab, hidup ? s.teksTabAktif : null]}>
                {t.jumlah}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {tampil.map((k) => {
        const total = k.daftar.reduce((n, p) => n + (p.nilaiIdr ?? 0), 0);
        const wk = WARNA_KELAS[k.kelas] ?? C.mist;
        return (
          <View key={k.kelas} style={{ gap: 10 }}>
            <View style={s.kepala}>
              <View style={[s.titik, { backgroundColor: wk }]} />
              <Text style={s.namaKelas}>{k.label}</Text>
              <Text style={s.kecil}>{k.daftar.length}</Text>
              <View style={{ flex: 1 }} />
              <Text style={s.totalKelas}>{uang(total)}</Text>
            </View>
            {k.daftar.map((p) => (
              <KartuAset
                key={p.id}
                p={p}
                riwayat={transaksi[p.id] ?? []}
                kurs={kurs}
                onBerubah={onBerubah}
                onHapus={onHapus}
              />
            ))}
          </View>
        );
      })}

      {aktif === "terjual" ? (
        <View style={{ gap: 10 }}>
          <View style={s.totalJual}>
            <Text style={s.kecil}>
              Total {plTotal >= 0 ? "untung" : "rugi"} dari penjualan
            </Text>
            <Text
              style={[
                s.nilaiJual,
                { color: plTotal >= 0 ? C.aqua : C.lilac },
              ]}
            >
              {tanda(plTotal)}
              {uang(Math.abs(plTotal))} · {teksPersen(persenTotal)}
            </Text>
          </View>
          {tutup.map((t) => (
            <KartuTerjual
              key={t.id}
              t={t}
              asli={posisi.find((x) => x.id === t.id)}
              riwayat={transaksi[t.id] ?? []}
              kurs={kurs}
              onBerubah={onBerubah}
              onHapus={onHapus}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  totalJual: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
  },
  nilaiJual: { fontSize: 14, fontWeight: "600" },
  panel: {
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    gap: 18,
  },
  barisJudul: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  judul: { fontSize: 16, fontWeight: "600", color: C.snow },
  pil: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksPil: { fontSize: 12, color: C.mist },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.line,
  },
  tabAktif: { backgroundColor: C.aqua, borderColor: C.aqua },
  teksTab: { fontSize: 13, fontWeight: "600", color: C.mist },
  jumlahTab: { fontSize: 11, color: C.mist },
  teksTabAktif: { color: C.ink },

  // Label kelas: ringan, tanpa kotak
  kepala: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
  },
  titik: { width: 8, height: 8, borderRadius: 4 },
  namaKelas: { fontSize: 13, fontWeight: "600", color: C.mist },
  totalKelas: { fontSize: 13, fontWeight: "600", color: C.snow },

  // Kartu aset
  kartu: {
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.5)",
    gap: 12,
  },
  baris: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  teksAvatar: { fontSize: 13, fontWeight: "700" },
  tengah: { flex: 1, gap: 3 },
  barisNama: { flexDirection: "row", alignItems: "center", gap: 6 },
  nama: { flexShrink: 1, fontSize: 15, fontWeight: "600", color: C.snow },
  lencana: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  teksLencana: { fontSize: 10, fontWeight: "700", color: C.mist },
  kecil: { fontSize: 12, color: C.mist },
  kanan: { alignItems: "flex-end", gap: 3 },
  nilai: { fontSize: 16, fontWeight: "700", color: C.snow },
  untung: { fontSize: 12, fontWeight: "600" },
  garis: { height: 1, backgroundColor: C.line },
  harga: { fontSize: 16, fontWeight: "700", color: C.snow },
  barisChip: { flexDirection: "row", alignItems: "center", gap: 8 },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  teksChip: { fontSize: 11, fontWeight: "600" },
  barisAksi: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tombolJual: {
    alignSelf: "flex-start",
    paddingHorizontal: 20,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  teksTombolJual: { fontSize: 13, fontWeight: "600", color: C.snow },
});
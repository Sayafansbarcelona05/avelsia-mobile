import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useAuth } from "../../lib/auth";
import type { Kategori, Transaksi, TujuanTabungan } from "../../lib/keuangan";
import {
  hapusTransaksi,
  ubahTransaksi,
  type EditTransaksi,
  type HasilKeuangan,
  type MasukanTransaksi,
} from "../../lib/keuangan-aksi";
import { C } from "../dashboard/panel-kartu";
import { toast } from "../toast";
import DialogHapus, { type TargetHapus } from "./dialog-hapus";
import FormTransaksi from "./form-transaksi";

const TAB = [
  { kunci: "semua", label: "Semua" },
  { kunci: "pengeluaran", label: "Pengeluaran" },
  { kunci: "pemasukan", label: "Pemasukan" },
  { kunci: "tabungan", label: "Tabungan" },
  { kunci: "investasi", label: "Investasi" },
] as const;

type Kunci = (typeof TAB)[number]["kunci"];

const BATAS_AWAL = 8;

const LABEL_JENIS: Record<string, string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer: "Tabungan",
  invest_buy: "Beli aset",
  invest_sell: "Jual aset",
  debt_in: "Hutang/piutang masuk",
  debt_out: "Hutang/piutang keluar",
};
const WARNA_JENIS: Record<string, string> = {
  income: C.aqua,
  expense: C.brand,
  transfer: C.lilac,
  invest_buy: C.snow,
  invest_sell: C.aqua,
  debt_in: C.aqua,
  debt_out: C.lilac,
};
const BULAN_PENDEK = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

// "2026-11-09" -> "9 Nov" (dipecah manual supaya tidak bergeser sehari)
function tglPendek(t: string) {
  const [, m, d] = t.slice(0, 10).split("-").map(Number);
  return `${d} ${BULAN_PENDEK[m - 1]}`;
}

function cocok(t: Transaksi, kunci: Kunci) {
  if (kunci === "semua") return true;
  if (kunci === "pengeluaran") return t.type === "expense";
  if (kunci === "pemasukan") return t.type === "income";
  if (kunci === "investasi") {
    return t.type === "invest_buy" || t.type === "invest_sell";
  }
  // Tabungan: setoran dan penarikan (keduanya berjenis transfer)
  return t.type === "transfer";
}

// Uang masuk ke dompet: pemasukan, tarik tabungan, hasil jual aset
function uangMasuk(t: Transaksi) {
  return (
    t.type === "income" ||
    t.type === "invest_sell" ||
    t.type === "debt_in" ||
    (t.type === "transfer" && t.arah_tabungan === "tarik")
  );
}

// Teks jenis transaksi yang ikut dicari
function labelCari(t: Transaksi) {
  if (t.type === "income") return "pemasukan";
  if (t.type === "expense") return "pengeluaran";
  if (t.type === "invest_buy") return "beli aset investasi";
  if (t.type === "invest_sell") return "jual aset investasi";
  if (t.type === "debt_in" || t.type === "debt_out") return "hutang piutang";
  return t.arah_tabungan === "tarik" ? "tarik tabungan" : "setor tabungan";
}

// kata: sudah huruf kecil. angka: hanya digit, terisi kalau pencarian berupa angka.
function lolosCari(
  t: Transaksi,
  kata: string,
  angka: string,
  kategoriId: string | null
) {
  if (kategoriId && t.category_id !== kategoriId) return false;
  if (!kata) return true;
  const teks =
    `${t.note ?? ""} ${t.category_name ?? ""} ${labelCari(t)}`.toLowerCase();
  if (teks.includes(kata)) return true;
  return angka !== "" && String(Math.round(Number(t.amount))).includes(angka);
}

function keEdit(t: Transaksi): EditTransaksi {
  return {
    id: t.id,
    type: t.type,
    arah: t.arah_tabungan,
    amount: Number(t.amount),
    occurred_on: t.occurred_on.slice(0, 10),
    note: t.note,
    category_id: t.category_id ?? null,
    savings_goal_id: t.savings_goal_id ?? null,
  };
}

export default function KartuTransaksi({
  daftar,
  galat,
  uang,
  mataUang,
  namaBulan,
  kategori,
  hariIni,
  tujuan,
  saldoTanpaTujuan,
  onBerubah,
}: {
  daftar: Transaksi[];
  galat: boolean;
  uang: (n: number) => string;
  mataUang: string;
  namaBulan: string;
  kategori: Kategori[];
  hariIni: string;
  tujuan: TujuanTabungan[];
  saldoTanpaTujuan: number;
  onBerubah: () => void;
}) {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";

  const [tab, setTab] = useState<Kunci>("semua");
  const [semua, setSemua] = useState(false);
  const [kataMasuk, setKataMasuk] = useState("");
  const [kategoriPilih, setKategoriPilih] = useState<string | null>(null);
  const [edit, setEdit] = useState<EditTransaksi | null>(null);
  const [formEdit, setFormEdit] = useState(false);
  const [targetHapus, setTargetHapus] = useState<TargetHapus | null>(null);

  // Kalau pencarian hanya berisi angka ("50000", "50.000", "Rp 50.000"),
  // nominal transaksi juga dicocokkan.
  const kata = kataMasuk.trim().toLowerCase();
  const angka = /^(rp)?[\s\d.,]+$/i.test(kata) ? kata.replace(/\D/g, "") : "";

  // Chip kategori: kategori yang benar-benar dipakai di bulan ini
  const kategoriChips = useMemo(() => {
    const peta = new Map<string, { id: string; nama: string; jumlah: number }>();
    for (const t of daftar) {
      if (!t.category_id || !t.category_name) continue;
      const ada = peta.get(t.category_id);
      if (ada) ada.jumlah += 1;
      else
        peta.set(t.category_id, {
          id: t.category_id,
          nama: t.category_name,
          jumlah: 1,
        });
    }
    return [...peta.values()].sort(
      (a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama, "id")
    );
  }, [daftar]);

  // Kalau bulan berganti dan kategori terpilih tidak ada lagi, anggap tidak ada filter
  const kategoriAktif =
    kategoriPilih !== null && kategoriChips.some((c) => c.id === kategoriPilih)
      ? kategoriPilih
      : null;

  const filterAktif = kata !== "" || kategoriAktif !== null;

  const terfilter = useMemo(
    () =>
      daftar.filter(
        (t) => cocok(t, tab) && lolosCari(t, kata, angka, kategoriAktif)
      ),
    [daftar, tab, kata, angka, kategoriAktif]
  );

  const { masuk, keluar } = useMemo(() => {
    let m = 0;
    let k = 0;
    for (const t of terfilter) {
      if (uangMasuk(t)) m += Number(t.amount);
      else k += Number(t.amount);
    }
    return { masuk: m, keluar: k };
  }, [terfilter]);

  const tampil = semua ? terfilter : terfilter.slice(0, BATAS_AWAL);
  const adaLagi = terfilter.length > BATAS_AWAL;

  function ubahKata(v: string) {
    setKataMasuk(v);
    setSemua(false);
  }

  function resetFilter() {
    setKataMasuk("");
    setKategoriPilih(null);
    setSemua(false);
  }

  function bukaEdit(t: Transaksi) {
    setEdit(keEdit(t));
    setFormEdit(true);
  }

  async function simpanUbah(n: MasukanTransaksi): Promise<HasilKeuangan> {
    if (!edit) return { ok: false, pesan: "Transaksi tidak ditemukan." };
    const hasil = await ubahTransaksi(userId, {
      id: edit.id,
      nominal: n.nominal,
      tanggal: n.tanggal,
      kategoriId: n.kategoriId,
      catatan: n.catatan,
      tujuanId: n.tujuanId,
    });
    if (hasil.ok) {
      toast.sukses(hasil.pesan);
      onBerubah();
    }
    return hasil;
  }

  async function hapusTerpilih(id: string): Promise<HasilKeuangan> {
    const h = await hapusTransaksi(userId, id);
    if (h.ok) {
      toast.sukses(h.pesan);
      onBerubah();
    }
    return h;
  }

  return (
    <>
      <View style={{ gap: 0 }}>
        <View style={s.kepala}>
          <View style={{ flex: 1 }}>
            <Text style={s.judul}>Transaksi</Text>
            <Text style={s.kecil}>{namaBulan}</Text>
          </View>
          {adaLagi ? (
            <Pressable
              onPress={() => setSemua((v) => !v)}
              accessibilityRole="button"
              style={({ pressed }) => [s.tombolLihat, pressed && { opacity: 0.8 }]}
            >
              <Text style={s.teksLihat}>
                {semua ? "Ringkas" : `Lihat semua (${terfilter.length})`}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Pencarian */}
        <View style={s.kotakCari}>
          <View style={s.ikonCari} pointerEvents="none">
            <Svg
              width={16}
              height={16}
              viewBox="0 0 24 24"
              fill="none"
              stroke={C.mist}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Circle cx={11} cy={11} r={7} />
              <Path d="M20 20l-3.5-3.5" />
            </Svg>
          </View>
          <TextInput
            value={kataMasuk}
            onChangeText={ubahKata}
            placeholder="Cari catatan, kategori, atau nominal"
            placeholderTextColor={C.mist}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            style={s.inputCari}
          />
          {kataMasuk ? (
            <Pressable
              onPress={() => ubahKata("")}
              accessibilityRole="button"
              accessibilityLabel="Hapus pencarian"
              style={s.hapusCari}
            >
              <Svg
                width={14}
                height={14}
                viewBox="0 0 24 24"
                fill="none"
                stroke={C.mist}
                strokeWidth={2}
                strokeLinecap="round"
              >
                <Path d="M6 6l12 12M18 6L6 18" />
              </Svg>
            </Pressable>
          ) : null}
        </View>

        {/* Filter kategori */}
        {kategoriChips.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={{ marginTop: 12 }}
            contentContainerStyle={{ gap: 8 }}
          >
            {kategoriChips.map((c) => {
              const aktif = kategoriAktif === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    setKategoriPilih(aktif ? null : c.id);
                    setSemua(false);
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    s.chip,
                    aktif && s.chipOn,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text style={[s.teksChip, aktif && { color: C.snow }]}>
                    {c.nama}
                  </Text>
                  <Text style={[s.hitungChip, aktif && { color: C.snow }]}>
                    {c.jumlah}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Tab dengan jumlah per tab (ikut pencarian dan filter) */}
        <View style={s.barTab}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 20 }}
          >
            {TAB.map((t) => {
              const aktif = tab === t.kunci;
              const jumlah = daftar.filter(
                (d) => cocok(d, t.kunci) && lolosCari(d, kata, angka, kategoriAktif)
              ).length;
              return (
                <Pressable
                  key={t.kunci}
                  onPress={() => {
                    setTab(t.kunci);
                    setSemua(false);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: aktif }}
                  style={[s.tab, aktif && s.tabOn]}
                >
                  <Text style={[s.teksTab, aktif && s.teksTabOn]}>{t.label}</Text>
                  <View style={[s.hitung, aktif && s.hitungOn]}>
                    <Text style={[s.teksHitung, aktif && { color: C.snow }]}>
                      {jumlah}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Ringkasan hasil saat pencarian atau filter kategori aktif */}
        {filterAktif ? (
          <View style={s.ringkasan}>
            <Text style={[s.kecil, { flex: 1 }]}>
              {terfilter.length} transaksi
              {terfilter.length > 0 ? (
                <>
                  {" · masuk "}
                  <Text style={{ color: C.aqua, fontWeight: "600" }}>{uang(masuk)}</Text>
                  {" · keluar "}
                  <Text style={{ color: C.snow, fontWeight: "600" }}>{uang(keluar)}</Text>
                </>
              ) : null}
            </Text>
            <Pressable onPress={resetFilter} accessibilityRole="button">
              <Text style={s.teksReset}>Reset</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Daftar */}
        <View style={{ marginTop: 16, gap: 8 }}>
          {galat ? (
            <Text style={s.redup}>
              Transaksi belum bisa dimuat. Tarik layar untuk menyegarkan.
            </Text>
          ) : terfilter.length === 0 ? (
            filterAktif ? (
              <View style={s.kosong}>
                <Text style={s.redup}>Tidak ada transaksi yang cocok.</Text>
              </View>
            ) : (
              <Text style={s.redup}>Belum ada transaksi pada periode ini.</Text>
            )
          ) : (
            tampil.map((t) => {
              const adalahTabungan = t.type === "transfer";
              const tarik = adalahTabungan && t.arah_tabungan === "tarik";
              const investasi =
                t.type === "invest_buy" ||
                t.type === "invest_sell" ||
                t.type === "debt_in" ||
                t.type === "debt_out";
              const masukDompet = uangMasuk(t);
              const label = tarik ? "Tarik tabungan" : LABEL_JENIS[t.type];
              const judul = adalahTabungan
                ? t.note || (tarik ? "Tarik dari tabungan" : "Masuk ke tabungan")
                : t.note || t.category_name || LABEL_JENIS[t.type];

              return (
                <View key={t.id} style={s.baris}>
                  <View
                    style={[
                      s.titik,
                      {
                        backgroundColor: tarik
                          ? C.aqua
                          : (WARNA_JENIS[t.type] ?? C.mist),
                      },
                    ]}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.judulBaris} numberOfLines={1}>
                      {judul}
                    </Text>
                    <Text style={s.kecil} numberOfLines={1}>
                      {label}
                      {t.category_name && !adalahTabungan ? ` · ${t.category_name}` : ""}
                      {` · ${tglPendek(t.occurred_on)}`}
                    </Text>
                  </View>
                  <Text
                    style={[
                      s.nominal,
                      {
                        color: masukDompet
                          ? C.aqua
                          : adalahTabungan
                            ? C.lilac
                            : C.snow,
                      },
                    ]}
                  >
                    {masukDompet ? "+" : "−"}
                    {uang(Number(t.amount))}
                  </Text>

                  {/* Ubah dan hapus (tidak untuk transaksi investasi) */}
                  <Pressable
                    onPress={() => bukaEdit(t)}
                    disabled={investasi}
                    accessibilityRole="button"
                    accessibilityLabel="Ubah transaksi"
                    style={[s.tombolIkon, investasi && { opacity: 0 }]}
                  >
                    <Svg
                      width={16}
                      height={16}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={C.mist}
                      strokeWidth={1.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <Path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                    </Svg>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      setTargetHapus({
                        id: t.id,
                        judul,
                        nominal: uang(Number(t.amount)),
                      })
                    }
                    disabled={investasi}
                    accessibilityRole="button"
                    accessibilityLabel="Hapus transaksi"
                    style={[s.tombolIkon, investasi && { opacity: 0 }]}
                  >
                    <Svg
                      width={16}
                      height={16}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={C.mist}
                      strokeWidth={1.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <Path d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                    </Svg>
                  </Pressable>
                </View>
              );
            })
          )}
        </View>
      </View>

      {/* Konfirmasi hapus */}
      <DialogHapus
        target={targetHapus}
        onTutup={() => setTargetHapus(null)}
        onHapus={hapusTerpilih}
      />

      {/* Panel ubah transaksi */}
      <FormTransaksi
        terbuka={formEdit}
        onTutup={() => setFormEdit(false)}
        onSelesaiTutup={() => setEdit(null)}
        onSimpan={simpanUbah}
        edit={edit}
        kategori={kategori}
        hariIni={hariIni}
        tujuan={tujuan}
        saldoTanpaTujuan={saldoTanpaTujuan}
        mataUang={mataUang}
      />
    </>
  );
}

const s = StyleSheet.create({
  kepala: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  judul: { fontSize: 14, fontWeight: "600", color: C.snow },
  kecil: { fontSize: 12, color: C.mist },
  redup: { fontSize: 14, lineHeight: 20, color: C.mist },
  tombolLihat: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksLihat: { fontSize: 12, fontWeight: "600", color: C.lilac },

  kotakCari: { marginTop: 16, justifyContent: "center" },
  ikonCari: { position: "absolute", left: 12, zIndex: 1 },
  inputCari: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.6)",
    paddingLeft: 36,
    paddingRight: 36,
    paddingVertical: 10,
    fontSize: 14,
    color: C.snow,
  },
  hapusCari: {
    position: "absolute",
    right: 8,
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },

  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.5)",
  },
  chipOn: { backgroundColor: C.brand, borderColor: "transparent" },
  teksChip: { fontSize: 12, fontWeight: "500", color: C.mist },
  hitungChip: { fontSize: 10, color: C.mist },

  barTab: {
    marginTop: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingBottom: 10,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabOn: { borderBottomColor: C.brand },
  teksTab: { fontSize: 12, fontWeight: "500", color: C.mist },
  teksTabOn: { color: C.snow },
  hitung: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(8,11,22,0.6)",
  },
  hitungOn: { backgroundColor: "rgba(91,108,255,0.25)" },
  teksHitung: { fontSize: 10, color: C.mist },

  ringkasan: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(27,36,64,0.7)",
    backgroundColor: "rgba(8,11,22,0.4)",
  },
  teksReset: { fontSize: 12, fontWeight: "600", color: C.lilac },

  kosong: {
    paddingVertical: 32,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: C.line,
    alignItems: "center",
  },

  baris: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: C.baris,
  },
  titik: { width: 10, height: 10, borderRadius: 5 },
  judulBaris: { fontSize: 14, fontWeight: "500", color: C.snow },
  nominal: { fontSize: 13, fontWeight: "600" },
  tombolIkon: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
});
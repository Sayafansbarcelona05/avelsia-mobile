import { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { buatFormatUang } from "../../lib/format";
import type { Kategori, TujuanTabungan } from "../../lib/keuangan";
import type {
  EditTransaksi,
  HasilKeuangan,
  JenisTransaksi,
  MasukanTransaksi,
} from "../../lib/keuangan-aksi";
import { C } from "../dashboard/panel-kartu";
import { LembarBawah } from "../tugas/lembar-bawah";
import { PilihTanggal } from "../tugas/pemilih";

const JENIS = [
  {
    kunci: "expense",
    label: "Pengeluaran",
    deskripsi: "Uang yang keluar dari dompet aktifmu.",
    ikon: "M12 5v14M19 12l-7 7-7-7",
    warna: C.lilac,
    teks: C.ink,
  },
  {
    kunci: "income",
    label: "Pemasukan",
    deskripsi: "Uang yang masuk ke dompet aktifmu.",
    ikon: "M12 19V5M5 12l7-7 7 7",
    warna: C.aqua,
    teks: C.ink,
  },
  {
    kunci: "tabungan",
    label: "Tabungan",
    deskripsi: "Sisihkan uang dari dompet ke tabunganmu.",
    ikon: "M4 10h16M6 10V7a2 2 0 012-2h8a2 2 0 012 2v3M5 10v7a2 2 0 002 2h10a2 2 0 002-2v-7",
    warna: C.brand,
    teks: C.snow,
  },
  {
    kunci: "tarik",
    label: "Tarik",
    deskripsi: "Ambil uang dari tabungan ke dompet aktifmu.",
    ikon: "M4 14h16M6 14v3a2 2 0 002 2h8a2 2 0 002-2v-3M12 3v8M8.5 6.5L12 3l3.5 3.5",
    warna: C.snow,
    teks: C.ink,
  },
] as const;

const TAMBAH_CEPAT = [
  { label: "+10 rb", nilai: 10_000 },
  { label: "+50 rb", nilai: 50_000 },
  { label: "+100 rb", nilai: 100_000 },
  { label: "+500 rb", nilai: 500_000 },
];

const NOMINAL_MAKS = 99_999_999_999;

const formatRibuan = (n: number) =>
  String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function urutkanKategori(daftar: Kategori[]) {
  const reguler = daftar.filter((k) => k.name.trim().toLowerCase() !== "lainnya");
  const lainnya = daftar.filter((k) => k.name.trim().toLowerCase() === "lainnya");
  return [...reguler, ...lainnya];
}

function Chip({
  label,
  aktif,
  warna,
  teksAktif,
  onPress,
}: {
  label: string;
  aktif: boolean;
  warna: string;
  teksAktif: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.chip,
        aktif ? { backgroundColor: warna, borderColor: "transparent" } : null,
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text style={[s.teksChip, aktif ? { color: teksAktif } : null]}>{label}</Text>
    </Pressable>
  );
}

export default function FormTransaksi({
  terbuka,
  onTutup,
  onSelesaiTutup,
  onSimpan,
  kategori,
  hariIni,
  tujuan,
  saldoTanpaTujuan,
  mataUang,
  edit = null,
}: {
  terbuka: boolean;
  onTutup: () => void;
  onSelesaiTutup?: () => void;
  onSimpan: (n: MasukanTransaksi) => Promise<HasilKeuangan>;
  edit?: EditTransaksi | null;
  kategori: Kategori[];
  hariIni: string;
  tujuan: TujuanTabungan[];
  saldoTanpaTujuan: number;
  mataUang: string;
}) {
  const [jenis, setJenis] = useState<JenisTransaksi>("expense");
  const [nominal, setNominal] = useState("");
  const [kategoriId, setKategoriId] = useState("");
  const [catatan, setCatatan] = useState("");
  const [modeTanggal, setModeTanggal] = useState<"hariIni" | "kemarin" | "lain">(
    "hariIni"
  );
  const [tanggalLain, setTanggalLain] = useState(hariIni);
  const [tujuanId, setTujuanId] = useState("");
  const [tujuanBaruAktif, setTujuanBaruAktif] = useState(false);
  const [namaTujuanBaru, setNamaTujuanBaru] = useState("");
  const [targetBaru, setTargetBaru] = useState("");
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [konfirmasi, setKonfirmasi] = useState(false);

  const j = JENIS.find((x) => x.kunci === jenis) ?? JENIS[0];
  const fmt = buatFormatUang(mataUang);
  const simbol = mataUang === "IDR" ? "Rp" : mataUang;

  const kemarin = useMemo(() => {
    const d = new Date(`${hariIni}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  }, [hariIni]);

  const tanggal =
    modeTanggal === "hariIni" ? hariIni : modeTanggal === "kemarin" ? kemarin : tanggalLain;

  const katSesuai = useMemo(
    () =>
      urutkanKategori(
        kategori.filter((k) => k.kind === (jenis === "income" ? "income" : "expense"))
      ),
    [kategori, jenis]
  );

  const nominalAngka = Number(nominal || 0);
  const adaTujuanPilihan = jenis === "tabungan" || jenis === "tarik";

  // Saldo yang bisa ditarik: tujuan terpilih, atau bagian tanpa tujuan
  const tujuanTerpilih = tujuan.find((g) => g.id === tujuanId) ?? null;
  const tujuanTakDikenal = Boolean(tujuanId) && !tujuanTerpilih;
  const dasarSaldo = tujuanTerpilih ? tujuanTerpilih.saldo : saldoTanpaTujuan;
  // Saat mengubah penarikan, nominal lamanya sudah terhitung keluar dari saldo
  const kembali =
    edit && edit.arah === "tarik" && (edit.savings_goal_id ?? "") === tujuanId
      ? edit.amount
      : 0;
  const tersedia = dasarSaldo + kembali;
  const melebihiSaldo =
    jenis === "tarik" && !tujuanTakDikenal && nominalAngka > tersedia;

  // Mode edit: isi form dari transaksi yang dipilih setiap kali panel dibuka
  useEffect(() => {
    if (!terbuka || !edit) return;
    setJenis(
      edit.type === "transfer"
        ? edit.arah === "tarik"
          ? "tarik"
          : "tabungan"
        : edit.type === "income"
          ? "income"
          : "expense"
    );
    setNominal(String(Math.round(edit.amount)));
    setKategoriId(edit.category_id ?? "");
    setCatatan(edit.note ?? "");
    setModeTanggal("lain");
    setTanggalLain(edit.occurred_on);
    setTujuanId(edit.savings_goal_id ?? "");
    setTujuanBaruAktif(false);
    setNamaTujuanBaru("");
    setTargetBaru("");
    setGalat(null);
    setKonfirmasi(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terbuka, edit?.id]);

  function ubahNominal(teks: string) {
    const digit = teks.replace(/\D/g, "").replace(/^0+/, "");
    if (Number(digit) > NOMINAL_MAKS) return;
    setNominal(digit);
  }

  function ubahTarget(teks: string) {
    const digit = teks.replace(/\D/g, "").replace(/^0+/, "");
    if (Number(digit) > NOMINAL_MAKS) return;
    setTargetBaru(digit);
  }

  function tambahNominal(n: number) {
    setNominal(String(Math.min(nominalAngka + n, NOMINAL_MAKS)));
  }

  function gantiJenis(k: JenisTransaksi) {
    setJenis(k);
    setKategoriId("");
    setTujuanBaruAktif(false);
    setGalat(null);
  }

  // Dikembalikan ke keadaan awal setelah panel selesai menutup
  function reset() {
    setJenis("expense");
    setNominal("");
    setKategoriId("");
    setCatatan("");
    setModeTanggal("hariIni");
    setTanggalLain(hariIni);
    setTujuanId("");
    setTujuanBaruAktif(false);
    setNamaTujuanBaru("");
    setTargetBaru("");
    setProses(false);
    setGalat(null);
    setKonfirmasi(false);
    onSelesaiTutup?.();
  }

  function tutup() {
    if (proses) return;
    onTutup();
  }

  // Periksa isian dulu, lalu minta konfirmasi sebelum benar-benar disimpan
  async function periksa() {
    if (proses) return;
    if (nominalAngka <= 0) {
      setGalat("Nominal harus lebih dari 0.");
      return;
    }
    if (melebihiSaldo) {
      setGalat(`Saldo tabungan tidak cukup. Tersedia ${fmt(tersedia)}.`);
      return;
    }
    if (jenis === "tabungan" && tujuanBaruAktif && namaTujuanBaru.trim() === "") {
      setGalat("Isi nama tujuan baru.");
      return;
    }

    setGalat(null);
    setKonfirmasi(true);
  }

  async function simpan() {
    if (proses) return;
    setProses(true);
    try {
      const baru = jenis === "tabungan" && tujuanBaruAktif;
      const hasil = await onSimpan({
        jenis,
        nominal: nominalAngka,
        tanggal,
        kategoriId: jenis === "expense" || jenis === "income" ? kategoriId : "",
        catatan: catatan.trim(),
        tujuanId: adaTujuanPilihan && !baru ? tujuanId : "",
        tujuanBaru: baru ? namaTujuanBaru.trim() : "",
        targetBaru: baru && targetBaru ? Number(targetBaru) : null,
      });
      if (hasil.ok) {
        onTutup();
      } else {
        setKonfirmasi(false);
        setGalat(hasil.pesan);
      }
    } catch {
      setKonfirmasi(false);
      setGalat("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setProses(false);
    }
  }

  const nonaktifSimpan = proses || nominalAngka <= 0 || melebihiSaldo;

  const teksKonfirmasi = edit
    ? `Perubahan pada transaksi sebesar ${fmt(nominalAngka)} akan disimpan.`
    : jenis === "tabungan"
      ? `${fmt(nominalAngka)} akan disisihkan ke tabunganmu.`
      : jenis === "tarik"
        ? `${fmt(nominalAngka)} akan ditarik dari tabungan ke dompet.`
        : jenis === "income"
          ? `Pemasukan sebesar ${fmt(nominalAngka)} akan dicatat.`
          : `Pengeluaran sebesar ${fmt(nominalAngka)} akan dicatat.`;

  return (
    <LembarBawah terbuka={terbuka} onTutup={tutup} onSelesaiTutup={reset}>
      {/* Kepala */}
      <View style={s.kepala}>
        <View style={[s.ikonJenis, { backgroundColor: j.warna }]}>
          <Svg
            width={20}
            height={20}
            viewBox="0 0 24 24"
            fill="none"
            stroke={j.teks}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d={j.ikon} />
          </Svg>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.judulForm}>
            {konfirmasi
              ? edit
                ? "Yakin ingin menyimpan perubahan?"
                : "Yakin ingin menambah transaksi?"
              : edit
                ? "Ubah transaksi"
                : "Transaksi baru"}
          </Text>
          {!konfirmasi ? (
            <Text style={s.subForm} numberOfLines={1}>
              {j.deskripsi}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={tutup}
          accessibilityRole="button"
          accessibilityLabel="Tutup panel"
          style={s.tombolTutup}
        >
          <Svg
            width={16}
            height={16}
            viewBox="0 0 24 24"
            fill="none"
            stroke={C.mist}
            strokeWidth={2}
            strokeLinecap="round"
          >
            <Path d="M6 6l12 12M18 6L6 18" />
          </Svg>
        </Pressable>
      </View>

      {konfirmasi ? (
        <>
          <View style={s.isi}>
            <Text style={s.teksKonfirmasi}>{teksKonfirmasi}</Text>
          </View>
          <View style={s.kaki}>
            <Pressable
              onPress={() => setKonfirmasi(false)}
              disabled={proses}
              accessibilityRole="button"
              style={({ pressed }) => [
                s.tombol,
                s.tombolGaris,
                proses && { opacity: 0.6 },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={[s.teksTombol, { color: C.snow }]}>Batal</Text>
            </Pressable>
            <Pressable
              onPress={simpan}
              disabled={proses}
              accessibilityRole="button"
              style={({ pressed }) => [
                s.tombol,
                s.tombolUtama,
                proses && { opacity: 0.6 },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={[s.teksTombol, { color: C.ink }]}>
                {proses ? "Menyimpan..." : edit ? "Ya, simpan" : "Ya, tambah"}
              </Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={s.isi}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {/* Jenis (dikunci saat mengubah transaksi) */}
        {!edit ? (
          <View style={s.barisChip}>
            {JENIS.map((x) => (
              <Chip
                key={x.kunci}
                label={x.label}
                aktif={jenis === x.kunci}
                warna={x.warna}
                teksAktif={x.teks}
                onPress={() => gantiJenis(x.kunci)}
              />
            ))}
          </View>
        ) : null}

        {/* Nominal */}
        <View>
          <Text style={s.label}>Nominal</Text>
          <View style={s.kotakNominal}>
            <Text style={s.simbol}>{simbol}</Text>
            <TextInput
              value={nominal ? formatRibuan(Number(nominal)) : ""}
              onChangeText={ubahNominal}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={C.mist}
              style={s.inputNominal}
            />
          </View>
          <View style={[s.barisChip, { marginTop: 8 }]}>
            {TAMBAH_CEPAT.map((t) => (
              <Pressable
                key={t.label}
                onPress={() => tambahNominal(t.nilai)}
                accessibilityRole="button"
                style={({ pressed }) => [s.chip, pressed && { opacity: 0.8 }]}
              >
                <Text style={s.teksChip}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Kategori (pemasukan / pengeluaran) */}
        {!adaTujuanPilihan ? (
          <View>
            <Text style={s.label}>Kategori (opsional)</Text>
            {katSesuai.length === 0 ? (
              <Text style={[s.petunjuk, { marginTop: 6 }]}>Belum ada kategori.</Text>
            ) : (
              <View style={[s.barisChip, { marginTop: 8 }]}>
                {katSesuai.map((k) => (
                  <Chip
                    key={k.id}
                    label={k.name}
                    aktif={kategoriId === k.id}
                    warna={j.warna}
                    teksAktif={j.teks}
                    onPress={() => setKategoriId(kategoriId === k.id ? "" : k.id)}
                  />
                ))}
              </View>
            )}
          </View>
        ) : null}

        {/* Tujuan tabungan (setor / tarik) */}
        {adaTujuanPilihan ? (
          <View>
            <Text style={s.label}>Tujuan tabungan (opsional)</Text>
            <View style={[s.barisChip, { marginTop: 8 }]}>
              <Chip
                label="Tanpa tujuan"
                aktif={!tujuanBaruAktif && tujuanId === ""}
                warna={j.warna}
                teksAktif={j.teks}
                onPress={() => {
                  setTujuanId("");
                  setTujuanBaruAktif(false);
                }}
              />
              {tujuan.map((g) => (
                <Chip
                  key={g.id}
                  label={g.title}
                  aktif={!tujuanBaruAktif && tujuanId === g.id}
                  warna={j.warna}
                  teksAktif={j.teks}
                  onPress={() => {
                    setTujuanId(g.id);
                    setTujuanBaruAktif(false);
                  }}
                />
              ))}
              {jenis === "tabungan" && !edit ? (
                <Chip
                  label="+ Tujuan baru"
                  aktif={tujuanBaruAktif}
                  warna={j.warna}
                  teksAktif={j.teks}
                  onPress={() => {
                    setTujuanBaruAktif(true);
                    setTujuanId("");
                  }}
                />
              ) : null}
            </View>

            {jenis === "tarik" ? (
              <Text
                style={[
                  s.petunjuk,
                  { marginTop: 8 },
                  melebihiSaldo ? { color: C.lilac } : null,
                ]}
              >
                Tersedia untuk ditarik: {fmt(tersedia)}
              </Text>
            ) : null}

            {jenis === "tabungan" && tujuanBaruAktif ? (
              <View style={{ gap: 12, marginTop: 12 }}>
                <View>
                  <Text style={s.label}>Nama tujuan</Text>
                  <TextInput
                    value={namaTujuanBaru}
                    onChangeText={setNamaTujuanBaru}
                    maxLength={60}
                    placeholder="Contoh: Dana darurat"
                    placeholderTextColor={C.mist}
                    returnKeyType="done"
                    style={s.input}
                  />
                </View>
                <View>
                  <Text style={s.label}>Target (opsional)</Text>
                  <View style={s.kotakNominal}>
                    <Text style={s.simbol}>{simbol}</Text>
                    <TextInput
                      value={targetBaru ? formatRibuan(Number(targetBaru)) : ""}
                      onChangeText={ubahTarget}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={C.mist}
                      style={s.inputTarget}
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Tanggal */}
        <View>
          <Text style={s.label}>Tanggal</Text>
          <View style={[s.barisChip, { marginTop: 8 }]}>
            <Chip
              label="Hari ini"
              aktif={modeTanggal === "hariIni"}
              warna={j.warna}
              teksAktif={j.teks}
              onPress={() => setModeTanggal("hariIni")}
            />
            <Chip
              label="Kemarin"
              aktif={modeTanggal === "kemarin"}
              warna={j.warna}
              teksAktif={j.teks}
              onPress={() => setModeTanggal("kemarin")}
            />
            <Chip
              label="Tanggal lain"
              aktif={modeTanggal === "lain"}
              warna={j.warna}
              teksAktif={j.teks}
              onPress={() => setModeTanggal("lain")}
            />
          </View>
          {modeTanggal === "lain" ? (
            <View style={{ marginTop: 12 }}>
              <PilihTanggal label="Pilih tanggal" value={tanggalLain} onChange={setTanggalLain} />
            </View>
          ) : null}
        </View>

        {/* Catatan */}
        <View>
          <Text style={s.label}>Catatan (opsional)</Text>
          <TextInput
            value={catatan}
            onChangeText={setCatatan}
            maxLength={300}
            placeholder="Contoh: makan siang"
            placeholderTextColor={C.mist}
            returnKeyType="done"
            style={s.input}
          />
        </View>

        {galat ? (
          <Text accessibilityRole="alert" style={s.galat}>
            {galat}
          </Text>
        ) : null}
      </ScrollView>

      <View style={s.kaki}>
        <Pressable
          onPress={tutup}
          accessibilityRole="button"
          style={({ pressed }) => [s.tombol, s.tombolGaris, pressed && { opacity: 0.8 }]}
        >
          <Text style={[s.teksTombol, { color: C.snow }]}>Batal</Text>
        </Pressable>
        <Pressable
          onPress={periksa}
          disabled={nonaktifSimpan}
          accessibilityRole="button"
          style={({ pressed }) => [
            s.tombol,
            s.tombolUtama,
            nonaktifSimpan && { opacity: 0.5 },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Text style={[s.teksTombol, { color: C.ink }]}>Simpan</Text>
        </Pressable>
      </View>
        </>
      )}
    </LembarBawah>
  );
}

const s = StyleSheet.create({
  kepala: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  ikonJenis: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  judulForm: { fontSize: 16, fontWeight: "600", color: C.snow },
  subForm: { marginTop: 2, fontSize: 12, color: C.mist },
  tombolTutup: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  isi: { padding: 20, gap: 20 },
  label: { fontSize: 12, fontWeight: "500", color: C.mist },
  petunjuk: { fontSize: 12, color: C.mist },
  teksKonfirmasi: { fontSize: 14, lineHeight: 20, color: C.mist },
  barisChip: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.5)",
  },
  teksChip: { fontSize: 12, fontWeight: "500", color: C.mist },
  kotakNominal: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.6)",
    paddingHorizontal: 14,
  },
  simbol: { fontSize: 16, fontWeight: "600", color: C.mist },
  inputNominal: { flex: 1, fontSize: 22, fontWeight: "600", color: C.snow },
  inputTarget: { flex: 1, fontSize: 16, fontWeight: "600", color: C.snow },
  input: {
    marginTop: 6,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.6)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: C.snow,
  },
  galat: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    fontSize: 13,
    lineHeight: 18,
    color: C.snow,
  },
  kaki: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  tombol: {
    flex: 1,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  tombolUtama: { backgroundColor: C.aqua },
  tombolGaris: { borderWidth: 1, borderColor: C.line },
  teksTombol: { fontSize: 14, fontWeight: "600" },
});
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { buatFormatUang } from "../../lib/format";
import type { HasilKeuangan } from "../../lib/keuangan-aksi";
import { C } from "../dashboard/panel-kartu";
import { LembarBawah } from "../tugas/lembar-bawah";

const NOMINAL_MAKS = 99_999_999_999;

const formatRibuan = (n: number) =>
  String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function Tombol({
  label,
  utama,
  memuat,
  nonaktif,
  onPress,
}: {
  label: string;
  utama?: boolean;
  memuat?: boolean;
  nonaktif?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={nonaktif}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.tombol,
        utama ? s.tombolUtama : s.tombolGaris,
        nonaktif && !memuat && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
      ]}
    >
      {memuat ? (
        <ActivityIndicator color={utama ? C.ink : C.snow} />
      ) : (
        <Text style={[s.teksTombol, { color: utama ? C.ink : C.snow }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export default function FormAnggaran({
  terbuka,
  onTutup,
  onSimpan,
  namaBulan,
  batasSaatIni,
  mataUang,
}: {
  terbuka: boolean;
  onTutup: () => void;
  onSimpan: (batas: number) => Promise<HasilKeuangan>;
  namaBulan: string;
  batasSaatIni: number | null;
  mataUang: string;
}) {
  const [nominal, setNominal] = useState("");
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const fmt = buatFormatUang(mataUang);
  const simbol = mataUang === "IDR" ? "Rp" : mataUang;
  const angka = Number(nominal || 0);
  const ubah = batasSaatIni !== null;

  // Setiap kali panel dibuka, isi dari anggaran bulan ini (kalau sudah ada)
  useEffect(() => {
    if (terbuka) {
      setNominal(batasSaatIni ? String(Math.round(batasSaatIni)) : "");
      setKonfirmasi(false);
      setGalat(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terbuka]);

  function ubahNominal(teks: string) {
    const digit = teks.replace(/\D/g, "").replace(/^0+/, "");
    if (Number(digit) > NOMINAL_MAKS) return;
    setNominal(digit);
  }

  function tutup() {
    if (proses) return;
    onTutup();
  }

  // Dikembalikan ke keadaan awal setelah panel selesai menutup
  function reset() {
    setNominal("");
    setKonfirmasi(false);
    setProses(false);
    setGalat(null);
  }

  function periksa() {
    if (proses) return;
    if (angka <= 0) {
      setGalat("Batas anggaran harus lebih dari 0.");
      return;
    }
    setGalat(null);
    setKonfirmasi(true);
  }

  async function simpan() {
    if (proses) return;
    setProses(true);
    try {
      const hasil = await onSimpan(angka);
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

  return (
    <LembarBawah terbuka={terbuka} onTutup={tutup} onSelesaiTutup={reset}>
      {/* Kepala */}
      <View style={s.kepala}>
        <View style={{ flex: 1 }}>
          <Text style={s.judulForm}>
            {konfirmasi ? "Yakin ingin menyimpan anggaran?" : "Batas anggaran"}
          </Text>
          {!konfirmasi ? (
            <Text style={s.subForm}>
              Atur batas pengeluaran maksimal untuk {namaBulan}.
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
            <Text style={s.teksKonfirmasi}>
              Batas pengeluaran {namaBulan} akan {ubah ? "diubah" : "diatur"}{" "}
              menjadi {fmt(angka)}.
            </Text>
          </View>
          <View style={s.kaki}>
            <Tombol
              label="Batal"
              nonaktif={proses}
              onPress={() => setKonfirmasi(false)}
            />
            <Tombol
              label="Ya, simpan"
              utama
              memuat={proses}
              nonaktif={proses}
              onPress={simpan}
            />
          </View>
        </>
      ) : (
        <>
          <View style={s.isi}>
            <View>
              <Text style={s.label}>Batas pengeluaran</Text>
              <View style={s.kotakNominal}>
                <Text style={s.simbol}>{simbol}</Text>
                <TextInput
                  value={nominal ? formatRibuan(Number(nominal)) : ""}
                  onChangeText={ubahNominal}
                  keyboardType="number-pad"
                  placeholder="5.000.000"
                  placeholderTextColor={C.mist}
                  style={s.inputNominal}
                />
              </View>
            </View>

            {galat ? (
              <Text accessibilityRole="alert" style={s.galat}>
                {galat}
              </Text>
            ) : null}
          </View>
          <View style={s.kaki}>
            <Tombol label="Batal" onPress={tutup} />
            <Tombol
              label="Simpan"
              utama
              nonaktif={angka <= 0}
              onPress={periksa}
            />
          </View>
        </>
      )}
    </LembarBawah>
  );
}

const s = StyleSheet.create({
  kepala: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  judulForm: { fontSize: 18, fontWeight: "600", color: C.snow },
  subForm: { marginTop: 2, fontSize: 14, color: C.mist },
  tombolTutup: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  isi: { padding: 20, gap: 16 },
  label: { fontSize: 12, fontWeight: "500", color: C.mist },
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
  teksKonfirmasi: { fontSize: 14, lineHeight: 20, color: C.mist },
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
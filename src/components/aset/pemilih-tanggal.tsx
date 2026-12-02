import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { rapikanTanggal } from "../../lib/aset-aksi";
import {
    bulanLain,
    NAMA_BULAN,
    NAMA_HARI_SINGKAT,
    pad,
} from "../../lib/kalender-waktu";
import { C } from "../dashboard/panel-kartu";
import { hariIniLokal, Kolom } from "./lembar-form";

type Bulan = { tahun: number; bulan: number };

// "YYYY-MM-DD" -> tahun dan bulan, atau null kalau belum lengkap/tidak valid
function bacaBulan(t: string): Bulan | null {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(t);
  if (!m) return null;
  const bulan = Number(m[2]);
  if (bulan < 1 || bulan > 12) return null;
  return { tahun: Number(m[1]), bulan };
}

export default function KolomTanggal({
  label,
  value,
  onChange,
  placeholder,
  bantu,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  bantu?: string;
}) {
  const hariIni = hariIniLokal();
  const [terbuka, setTerbuka] = useState(false);
  const [tampil, setTampil] = useState<Bulan>(
    () => bacaBulan(value) ?? bacaBulan(hariIni)!,
  );

  function ubahBuka() {
    if (!terbuka) setTampil(bacaBulan(value) ?? bacaBulan(hariIni)!);
    setTerbuka(!terbuka);
  }

  function geser(selisih: number) {
    const [y, m] = bulanLain(tampil.tahun, tampil.bulan, selisih)
      .split("-")
      .map(Number);
    setTampil({ tahun: y, bulan: m });
  }

  function pilih(tgl: string) {
    onChange(tgl);
    setTerbuka(false);
  }

  // Kisi bulan, minggu dimulai Senin (sama seperti layar Kalender)
  const hariPertama = new Date(
    Date.UTC(tampil.tahun, tampil.bulan - 1, 1),
  ).getUTCDay();
  const kosongAwal = (hariPertama + 6) % 7;
  const jumlah = new Date(Date.UTC(tampil.tahun, tampil.bulan, 0)).getUTCDate();
  const sel: (number | null)[] = [
    ...Array<null>(kosongAwal).fill(null),
    ...Array.from({ length: jumlah }, (_, i) => i + 1),
  ];
  while (sel.length % 7 !== 0) sel.push(null);
  const baris: (number | null)[][] = [];
  for (let i = 0; i < sel.length; i += 7) baris.push(sel.slice(i, i + 7));

  const kode = (d: number) => `${tampil.tahun}-${pad(tampil.bulan)}-${pad(d)}`;

  return (
    <View>
      <Kolom
        label={label}
        value={value}
        onChangeText={(v) => onChange(rapikanTanggal(v))}
        keyboardType="number-pad"
        maxLength={10}
        placeholder={placeholder}
        bantu={bantu}
      />

      <Pressable
        onPress={ubahBuka}
        accessibilityRole="button"
        style={({ pressed }) => [s.tombolBuka, pressed && { opacity: 0.8 }]}
      >
        <Text style={s.teksBuka}>
          {terbuka ? "Tutup kalender" : "Pilih dari kalender"}
        </Text>
      </Pressable>

      {terbuka ? (
        <View style={s.kotak}>
          <View style={s.kepala}>
            <Pressable
              onPress={() => geser(-12)}
              hitSlop={8}
              accessibilityLabel="Tahun sebelumnya"
              style={s.panah}
            >
              <Text style={s.teksPanah}>«</Text>
            </Pressable>
            <Pressable
              onPress={() => geser(-1)}
              hitSlop={8}
              accessibilityLabel="Bulan sebelumnya"
              style={s.panah}
            >
              <Text style={s.teksPanah}>‹</Text>
            </Pressable>
            <Text style={s.judul}>
              {NAMA_BULAN[tampil.bulan - 1]} {tampil.tahun}
            </Text>
            <Pressable
              onPress={() => geser(1)}
              hitSlop={8}
              accessibilityLabel="Bulan berikutnya"
              style={s.panah}
            >
              <Text style={s.teksPanah}>›</Text>
            </Pressable>
            <Pressable
              onPress={() => geser(12)}
              hitSlop={8}
              accessibilityLabel="Tahun berikutnya"
              style={s.panah}
            >
              <Text style={s.teksPanah}>»</Text>
            </Pressable>
          </View>

          <View style={s.baris}>
            {NAMA_HARI_SINGKAT.map((h) => (
              <Text key={h} style={s.namaHari}>
                {h}
              </Text>
            ))}
          </View>

          {baris.map((b, i) => (
            <View key={i} style={s.baris}>
              {b.map((d, j) => {
                if (d === null) return <View key={j} style={s.sel} />;
                const t = kode(d);
                const dipilih = t === value;
                const hariIniIni = t === hariIni;
                return (
                  <Pressable
                    key={j}
                    onPress={() => pilih(t)}
                    accessibilityRole="button"
                    accessibilityLabel={`${d} ${NAMA_BULAN[tampil.bulan - 1]} ${tampil.tahun}`}
                    accessibilityState={{ selected: dipilih }}
                    style={s.sel}
                  >
                    <View
                      style={[
                        s.lingkar,
                        hariIniIni && !dipilih ? s.lingkarHariIni : null,
                        dipilih ? s.lingkarDipilih : null,
                      ]}
                    >
                      <Text style={[s.angka, dipilih ? s.angkaDipilih : null]}>
                        {d}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}

          <Pressable
            onPress={() => pilih(hariIni)}
            accessibilityRole="button"
            style={({ pressed }) => [s.tombolHariIni, pressed && { opacity: 0.8 }]}
          >
            <Text style={s.teksBuka}>Hari ini</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  tombolBuka: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.baris,
  },
  teksBuka: { fontSize: 12, fontWeight: "600", color: C.aqua },
  kotak: {
    marginTop: 10,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  kepala: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  panah: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  teksPanah: { fontSize: 20, color: C.snow },
  judul: {
    flex: 1,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    color: C.snow,
  },
  baris: { flexDirection: "row" },
  namaHari: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "600",
    color: C.mist,
    paddingBottom: 6,
  },
  sel: {
    flex: 1,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  lingkar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  lingkarHariIni: { borderColor: C.aqua },
  lingkarDipilih: { backgroundColor: C.brand, borderColor: C.brand },
  angka: { fontSize: 13, color: C.snow },
  angkaDipilih: { fontWeight: "700" },
  tombolHariIni: {
    alignSelf: "center",
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
});
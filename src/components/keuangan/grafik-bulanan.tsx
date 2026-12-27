import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";
import { C } from "../dashboard/panel-kartu";

type Titik = { label: string; judul: string; masuk: number; keluar: number };
type Rentang = "1b" | "3b" | "12b";

const PILIHAN: { kunci: Rentang; label: string }[] = [
  { kunci: "1b", label: "1 Bulan" },
  { kunci: "3b", label: "3 Bulan" },
  { kunci: "12b", label: "1 Tahun" },
];

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const TINGGI = 180;

function Batang({ nilai, maks, warna }: { nilai: number; maks: number; warna: string }) {
  const tinggi = nilai > 0 && maks > 0 ? Math.max((nilai / maks) * TINGGI, 5) : 0;
  return (
    <View
      style={[
        s.batang,
        { height: tinggi || 2, backgroundColor: tinggi ? warna : C.line },
      ]}
    />
  );
}

export default function GrafikBulanan({
  bulan,
  namaBulan,
  hariKe,
  jumlahHari,
  harianMasuk,
  harianKeluar,
  uang,
  pemicu,
}: {
  bulan: string; // YYYY-MM-01
  namaBulan: string;
  hariKe: number;
  jumlahHari: number;
  harianMasuk: Map<string, number>;
  harianKeluar: Map<string, number>;
  uang: (n: number) => string;
  pemicu?: unknown;
}) {
  const [rentang, setRentang] = useState<Rentang>("3b");
  const [dipilih, setDipilih] = useState<number | null>(null);
  const [bulanan, setBulanan] = useState<Titik[] | null>(null);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    let batal = false;
    supabase
      .rpc("ringkasan_bulanan_keuangan", { p_bulan: bulan })
      .then(({ data, error }) => {
        if (batal) return;
        setGagal(Boolean(error));
        if (error) return;
        const baris = (data ?? []) as {
          bulan: string;
          pemasukan: number | string;
          pengeluaran: number | string;
        }[];
        setBulanan(
          baris.map((b) => {
            const nama = BULAN[Number(b.bulan.slice(5, 7)) - 1];
            return {
              label: nama.slice(0, 3),
              judul: `${nama} ${b.bulan.slice(0, 4)}`,
              masuk: Number(b.pemasukan),
              keluar: Number(b.pengeluaran),
            };
          }),
        );
      });
    return () => {
      batal = true;
    };
  }, [bulan, pemicu]);

  // Per minggu untuk bulan yang dipilih
  const mingguan: Titik[] = [];
  const awalBulan = bulan.slice(0, 7);
  for (let awal = 1; awal <= hariKe; awal += 7) {
    const akhir = Math.min(awal + 6, jumlahHari);
    let masuk = 0;
    let keluar = 0;
    for (let d = awal; d <= akhir; d++) {
      const kunci = `${awalBulan}-${String(d).padStart(2, "0")}`;
      masuk += harianMasuk.get(kunci) ?? 0;
      keluar += harianKeluar.get(kunci) ?? 0;
    }
    mingguan.push({
      label: `${awal}–${akhir}`,
      judul: `Tanggal ${awal}–${akhir}`,
      masuk,
      keluar,
    });
  }

  const data =
    rentang === "1b"
      ? mingguan
      : rentang === "3b"
        ? (bulanan ?? []).slice(-3)
        : (bulanan ?? []);
  const aktif = dipilih !== null && dipilih < data.length ? dipilih : data.length - 1;
  const titik = data[aktif];
  const maks = Math.max(0, ...data.flatMap((d) => [d.masuk, d.keluar]));
  const totalMasuk = data.reduce((n, d) => n + d.masuk, 0);
  const totalKeluar = data.reduce((n, d) => n + d.keluar, 0);

  return (
    <View style={s.kartu}>
      <View>
        <Text style={s.judul}>Pemasukan vs Pengeluaran</Text>
        <Text style={s.kecil}>
          {rentang === "1b"
            ? `Per minggu · ${namaBulan}`
            : rentang === "3b"
              ? "Per bulan · 3 bulan terakhir"
              : "Per bulan · 12 bulan terakhir"}
        </Text>
      </View>

      <View style={s.pilihan}>
        {PILIHAN.map((p) => (
          <Pressable
            key={p.kunci}
            onPress={() => {
              setRentang(p.kunci);
              setDipilih(null);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: rentang === p.kunci }}
            style={[s.tombol, rentang === p.kunci && { backgroundColor: C.aqua }]}
          >
            <Text style={[s.teksTombol, rentang === p.kunci && { color: C.ink }]}>
              {p.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {gagal ? (
        <Text style={s.kecil}>Grafik gagal dimuat.</Text>
      ) : bulanan === null && rentang !== "1b" ? (
        <ActivityIndicator color={C.aqua} />
      ) : maks === 0 || !titik ? (
        <Text style={s.kosong}>Belum ada transaksi pada rentang ini.</Text>
      ) : (
        <>
          <View style={s.area}>
            {data.map((d, i) => (
              <Pressable
                key={d.judul}
                onPress={() => setDipilih(i)}
                accessibilityLabel={d.judul}
                style={s.kolom}
              >
                <View style={[s.wadahBatang, i === aktif && { backgroundColor: C.ink }]}>
                  <Batang nilai={d.masuk} maks={maks} warna={C.aqua} />
                  <Batang nilai={d.keluar} maks={maks} warna={C.lilac} />
                </View>
                <Text
                  numberOfLines={1}
                  style={[s.label, i === aktif && { color: C.snow, fontWeight: "700" }]}
                >
                  {d.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={s.detail}>
            {[
              { nama: "Pemasukan", nilai: titik.masuk, warna: C.aqua },
              { nama: "Pengeluaran", nilai: titik.keluar, warna: C.lilac },
              { nama: "Selisih", nilai: titik.masuk - titik.keluar, warna: null },
            ].map((x) => (
              <View key={x.nama} style={{ gap: 2 }}>
                <View style={s.baris}>
                  {x.warna ? <View style={[s.titik, { backgroundColor: x.warna }]} /> : null}
                  <Text style={s.kecil}>
                    {x.nama} · {titik.judul}
                  </Text>
                </View>
                <Text style={s.nilai}>{uang(x.nilai)}</Text>
              </View>
            ))}
          </View>

          <Text style={s.kecil}>
            Total rentang ini: {uang(totalMasuk)} masuk · {uang(totalKeluar)} keluar
          </Text>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  kartu: {
    padding: 16,
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  judul: { fontSize: 14, fontWeight: "600", color: C.snow },
  kecil: { fontSize: 12, color: C.mist },
  pilihan: {
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.ink,
  },
  tombol: { flex: 1, paddingVertical: 7, borderRadius: 999, alignItems: "center" },
  teksTombol: { fontSize: 12, fontWeight: "600", color: C.mist },
  kosong: { paddingVertical: 36, textAlign: "center", fontSize: 13, color: C.mist },
  area: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
  kolom: { flex: 1, minWidth: 0, gap: 6 },
  wadahBatang: {
    height: TINGGI,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 2,
    borderRadius: 8,
  },
  batang: { flex: 1, maxWidth: 16, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  label: { fontSize: 10, textAlign: "center", color: C.mist },  detail: { gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.ink },
  baris: { flexDirection: "row", alignItems: "center", gap: 6 },
  titik: { width: 7, height: 7, borderRadius: 4 },
  nilai: { fontSize: 14, fontWeight: "600", color: C.snow },
});
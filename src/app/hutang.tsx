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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "../components/dashboard/panel-kartu";
import IkonMata from "../components/ikon-mata";
import DialogHapus, { type TargetHapus } from "../components/keuangan/dialog-hapus";
import FormHutang, { type PanelHutang } from "../components/keuangan/form-hutang";
import { toast, WadahToast } from "../components/toast";
import { buatFormatUang } from "../lib/format";
import { useHutang, type CatatanHutang, type JenisHutang } from "../lib/hutang";
import { hapusBayar, hapusHutang } from "../lib/hutang-aksi";
import { usePrivasi } from "../lib/privasi";

const INFO = {
  hutang: {
    judul: "Saya berhutang",
    arti: "Uang yang kamu pinjam dan harus dikembalikan.",
    total: "Harus kamu bayar",
  },
  piutang: {
    judul: "Orang berhutang ke saya",
    arti: "Uang yang kamu pinjamkan dan akan kembali.",
    total: "Akan kamu terima",
  },
} as const;

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tgl = (t: string) => {
  const [y, m, d] = t.slice(0, 10).split("-").map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
};

export default function Hutang() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { sembunyi, ganti } = usePrivasi();
  const { data, memuat, galat, muat } = useHutang();
  const [tab, setTab] = useState<JenisHutang>("hutang");
  const [segar, setSegar] = useState(false);
  const [terbuka, setTerbuka] = useState<string | null>(null);
  const [lihatLunas, setLihatLunas] = useState(false);
  const [panel, setPanel] = useState<PanelHutang | null>(null);
  const [hapus, setHapus] = useState<(TargetHapus & { tipe: "catatan" | "bayar" }) | null>(null);

  function selesai(pesan: string) {
    setPanel(null);
    muat();
    toast.sukses(pesan);
  }

  useFocusEffect(
    useCallback(() => {
      muat();
    }, [muat])
  );

  const format = buatFormatUang(data?.mataUang ?? "IDR");
  const uang = (n: number) => (sembunyi ? "••••••" : format(n));
  const daftar = data?.daftar ?? [];
  const aktif = daftar.filter((d) => d.jenis === tab && d.sisa > 0);
  const lunas = daftar.filter((d) => d.jenis === tab && d.sisa <= 0);
  const total = (j: JenisHutang) =>
    daftar
      .filter((d) => d.jenis === j && d.sisa > 0)
      .reduce((n, d) => n + d.sisa, 0);

  async function segarkan() {
    setSegar(true);
    await muat();
    setSegar(false);
  }

  function kartu(d: CatatanHutang) {
    const persen = Math.round(((d.jumlah - d.sisa) / d.jumlah) * 100);
    const lewat = d.sisa > 0 && d.tempo !== "" && d.tempo < (data?.hariIni ?? "");
    return (
      <View key={d.id} style={s.kartu}>
        <View style={s.baris}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.nama}>{d.nama}</Text>
            <Text style={s.kecil}>
              {d.jenis === "hutang" ? "Dipinjam" : "Dipinjamkan"} {tgl(d.tanggal)}
            </Text>
            {d.tempo ? (
              <Text style={[s.kecil, lewat && { color: C.aqua, fontWeight: "700" }]}>
                {lewat ? "Lewat jatuh tempo: " : "Jatuh tempo "}
                {tgl(d.tempo)}
              </Text>
            ) : null}
            {d.lama ? <Text style={[s.kecil, { color: C.lilac }]}>Catatan lama</Text> : null}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.kecil}>{d.sisa > 0 ? "Sisa" : "Lunas"}</Text>
            <Text style={s.nilai}>{uang(d.sisa > 0 ? d.sisa : d.jumlah)}</Text>
          </View>
        </View>

        {d.catatan ? <Text style={s.kecil}>{d.catatan}</Text> : null}

        <View style={s.jalur}>
          <View style={[s.isiJalur, { width: `${persen}%` }]} />
        </View>
        <Text style={s.kecil}>
          Sudah dibayar {persen}% dari {uang(d.jumlah)}
        </Text>

        {d.bayar.length > 0 ? (
          <Pressable onPress={() => setTerbuka(terbuka === d.id ? null : d.id)} hitSlop={8}>
            <Text style={s.tautan}>Riwayat cicilan ({d.bayar.length})</Text>
          </Pressable>
        ) : null}
        {terbuka === d.id
          ? d.bayar.map((b) => (
              <View key={b.id} style={s.cicilan}>
                <Text style={s.teks}>{uang(b.jumlah)}</Text>
                <Text style={s.kecil}>
                  {tgl(b.tanggal)}
                  {b.catatan ? ` · ${b.catatan}` : ""}
                </Text>
                <View style={{ flexDirection: "row", gap: 16, marginTop: 6 }}>
                  <Pressable onPress={() => setPanel({ mode: "ubahBayar", d, b })} hitSlop={8}>
                    <Text style={s.tautan}>Ubah</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setHapus({ tipe: "bayar", id: b.id, judul: d.nama, nominal: uang(b.jumlah) })}
                    hitSlop={8}
                  >
                    <Text style={s.tautan}>Hapus</Text>
                  </Pressable>
                </View>
              </View>
            ))
          : null}

        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginTop: 4 }}>
          {d.sisa > 0 ? (
            <Pressable onPress={() => setPanel({ mode: "bayar", d })} style={s.tombolUtama}>
              <Text style={s.teksUtama}>
                {d.jenis === "hutang" ? "Bayar / cicil" : "Terima pembayaran"}
              </Text>
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => setPanel({ mode: "ubah", d })} hitSlop={8}>
            <Text style={s.tautan}>Ubah</Text>
          </Pressable>
          <Pressable
            onPress={() => setHapus({ tipe: "catatan", id: d.id, judul: d.nama, nominal: uang(d.jumlah) })}
            hitSlop={8}
          >
            <Text style={s.tautan}>Hapus</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[s.layar, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/" as never))}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          style={s.bulat}
        >
          <Text style={s.panah}>‹</Text>
        </Pressable>
        <Pressable
          onPress={ganti}
          accessibilityRole="button"
          accessibilityLabel={sembunyi ? "Tampilkan nominal" : "Sembunyikan nominal"}
          style={s.bulat}
        >
          <IkonMata coret={sembunyi} warna={C.snow} />
        </Pressable>
      </View>

      {memuat && !data ? (
        <ActivityIndicator color={C.aqua} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          contentContainerStyle={[s.isi, { paddingBottom: insets.bottom + 24 }]}
          refreshControl={
            <RefreshControl refreshing={segar} onRefresh={segarkan} tintColor={C.aqua} />
          }
        >
          <Text style={s.judul}>Hutang & Piutang</Text>
          {galat ? (
            <Text style={s.teks}>Data gagal dimuat. Tarik ke bawah untuk mencoba lagi.</Text>
          ) : null}

          {data ? (
            <>
              {(["hutang", "piutang"] as const).map((j) => (
                <Pressable
                  key={j}
                  onPress={() => {
                    setTab(j);
                    setLihatLunas(false);
                  }}
                  style={[s.kartu, tab === j && { borderColor: C.aqua }]}
                >
                  <Text style={s.nama}>{INFO[j].judul}</Text>
                  <Text style={s.kecil}>{INFO[j].arti}</Text>
                  <Text style={s.angka}>{uang(total(j))}</Text>
                  <Text style={s.kecil}>{INFO[j].total}</Text>
                </Pressable>
              ))}

              {tab === "hutang" ? (
                <Text style={s.ingat}>
                  Ingat, hutang bisa jadi beban. Pinjam hanya kalau benar-benar perlu,
                  dan lunasi secepatnya.
                </Text>
              ) : null}

              <Pressable
                onPress={() => setPanel({ mode: "baru", jenis: tab })}
                style={[s.tombolUtama, { alignSelf: "flex-end" }]}
              >
                <Text style={s.teksUtama}>+ Catat {tab}</Text>
              </Pressable>

              {aktif.length === 0 ? (
                <Text style={s.kecil}>Belum ada {tab} yang aktif.</Text>
              ) : (
                aktif.map(kartu)
              )}

              {lunas.length > 0 ? (
                <Pressable onPress={() => setLihatLunas(!lihatLunas)} hitSlop={8}>
                  <Text style={s.tautan}>Riwayat lunas ({lunas.length})</Text>
                </Pressable>
              ) : null}
              {lihatLunas ? lunas.map(kartu) : null}
            </>
          ) : null}
        </ScrollView>
      )}

      {panel ? (
        <FormHutang panel={panel} onTutup={() => setPanel(null)} onSelesai={selesai} />
      ) : null}
      <DialogHapus
        target={hapus}
        onTutup={() => setHapus(null)}
        onHapus={async (id) => {
          const h = hapus?.tipe === "bayar" ? await hapusBayar(id) : await hapusHutang(id);
          if (h.ok) selesai(h.pesan);
          return h;
        }}
        tajuk={hapus?.tipe === "bayar" ? "Hapus cicilan?" : "Hapus catatan?"}
        deskripsi={(t) =>
          `${hapus?.tipe === "bayar" ? "Cicilan" : "Catatan beserta cicilannya"} "${t.judul}" sebesar ${t.nominal} dihapus dan saldo Tunai disesuaikan.`
        }
      />
      <WadahToast atas={insets.top + 8} />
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
  bulat: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  panah: { fontSize: 22, lineHeight: 24, color: C.snow },
  isi: { paddingHorizontal: 20, gap: 12 },
  judul: { fontSize: 24, fontWeight: "700", color: C.snow },
  kartu: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    gap: 8,
  },
  baris: { flexDirection: "row", gap: 12 },
  nama: { fontSize: 15, fontWeight: "600", color: C.snow },
  teks: { fontSize: 13, color: C.snow },
  kecil: { fontSize: 12, color: C.mist },
  nilai: { fontSize: 17, fontWeight: "700", color: C.snow },
  angka: { fontSize: 24, fontWeight: "700", color: C.snow },
  jalur: { height: 8, borderRadius: 4, backgroundColor: C.line, overflow: "hidden" },
  isiJalur: { height: 8, backgroundColor: C.lilac },
  tautan: { fontSize: 13, fontWeight: "600", color: C.lilac },
  tombolUtama: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: C.aqua },
  teksUtama: { fontSize: 13, fontWeight: "700", color: C.ink },
  cicilan: { padding: 10, borderRadius: 12, backgroundColor: C.ink, gap: 2 },
  ingat: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.lilac,
    fontSize: 13,
    color: C.snow,
  },
});
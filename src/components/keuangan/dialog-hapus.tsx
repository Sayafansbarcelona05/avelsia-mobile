import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import type { HasilKeuangan } from "../../lib/keuangan-aksi";
import { C } from "../dashboard/panel-kartu";
import { LembarBawah } from "../tugas/lembar-bawah";

export type TargetHapus = { id: string; judul: string; nominal: string };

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

export default function DialogHapus({
  target,
  onTutup,
  onHapus,
  tajuk = "Yakin ingin menghapus transaksi?",
  deskripsi,
  labelYa = "Ya, hapus",
}: {
  target: TargetHapus | null;
  onTutup: () => void;
  onHapus: (id: string) => Promise<HasilKeuangan>;
  tajuk?: string;
  deskripsi?: (d: TargetHapus) => string;
  labelYa?: string;
}) {
  // "item" menyimpan target terakhir supaya isi panel tetap ada saat animasi tutup
  const [item, setItem] = useState<TargetHapus | null>(target);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    if (target) setItem(target);
  }, [target]);

  const data = target ?? item;

  function tutup() {
    if (proses) return;
    onTutup();
  }

  // Dikosongkan setelah panel selesai menutup
  function reset() {
    setItem(null);
    setProses(false);
    setGalat(null);
  }

  async function hapus() {
    if (!data || proses) return;
    setProses(true);
    setGalat(null);
    try {
      const hasil = await onHapus(data.id);
      if (hasil.ok) {
        onTutup();
      } else {
        setGalat(hasil.pesan);
      }
    } catch {
      setGalat("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setProses(false);
    }
  }

  return (
    <LembarBawah terbuka={target !== null} onTutup={tutup} onSelesaiTutup={reset}>
      {data ? (
        <View style={s.isi}>
          <Text style={s.judul}>{tajuk}</Text>
          <Text style={s.teksKonfirmasi}>
            {deskripsi
              ? deskripsi(data)
              : `Transaksi "${data.judul}" sebesar ${data.nominal} akan dihapus dan saldo akan disesuaikan. Tindakan ini tidak bisa dikembalikan.`}
          </Text>

          {galat ? <Text style={s.galat}>{galat}</Text> : null}

          <View style={s.aksi}>
            <Tombol
              label={labelYa}
              utama
              memuat={proses}
              nonaktif={proses}
              onPress={hapus}
            />
            <Tombol label="Batal" nonaktif={proses} onPress={tutup} />
          </View>
        </View>
      ) : null}
    </LembarBawah>
  );
}

const s = StyleSheet.create({
  isi: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 16 },
  judul: { fontSize: 18, fontWeight: "600", lineHeight: 24, color: C.snow },
  teksKonfirmasi: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: C.mist,
  },
  galat: {
    marginTop: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    fontSize: 13,
    lineHeight: 18,
    color: C.snow,
  },
  aksi: { marginTop: 20, gap: 10 },
  tombol: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  tombolUtama: { backgroundColor: C.aqua },
  tombolGaris: { borderWidth: 1, borderColor: C.line },
  teksTombol: { fontSize: 14, fontWeight: "600" },
});
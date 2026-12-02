import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
    keluarkanSemuaLain,
    keluarkanSesi,
    muatSesi,
    type SesiPerangkat,
} from "../../lib/perangkat-aksi";
import LembarForm from "../aset/lembar-form";
import { C } from "../dashboard/panel-kartu";
import { toast } from "../toast";

type Target =
  | { jenis: "satu"; id: string; nama: string }
  | { jenis: "semua" }
  | null;

export default function KartuPerangkat({ zona }: { zona: string }) {
  const [sesi, setSesi] = useState<SesiPerangkat[] | null>(null);
  const [galat, setGalat] = useState(false);
  const [target, setTarget] = useState<Target>(null);

  const muat = useCallback(async () => {
    const h = await muatSesi(zona);
    setSesi(h.sesi);
    setGalat(h.galat);
  }, [zona]);

  useEffect(() => {
    muat();
  }, [muat]);

  const lain = (sesi ?? []).filter((x) => !x.ini);

  return (
    <View style={{ gap: 8 }}>
      <Text style={s.judul}>Perangkat login</Text>
      <View style={s.kartu}>
        <Text style={s.deskripsi}>
          Tempat akunmu sedang masuk. Keluarkan perangkat yang tidak kamu
          kenali.
        </Text>

        {galat ? (
          <Text style={s.info}>Daftar perangkat gagal dimuat.</Text>
        ) : sesi === null ? (
          <Text style={s.info}>Memuat...</Text>
        ) : sesi.length === 0 ? (
          <Text style={s.info}>Tidak ada sesi aktif.</Text>
        ) : (
          sesi.map((x) => (
            <View key={x.id} style={s.baris}>
              <View style={{ flex: 1 }}>
                <View style={s.barisNama}>
                  <Text style={s.nama}>{x.nama}</Text>
                  {x.ini ? (
                    <Text style={s.lencana}>Perangkat ini</Text>
                  ) : null}
                </View>
                <Text style={s.kecil}>Terakhir aktif {x.aktif}</Text>
              </View>
              {!x.ini ? (
                <Pressable
                  onPress={() =>
                    setTarget({ jenis: "satu", id: x.id, nama: x.nama })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Keluarkan ${x.nama}`}
                  style={({ pressed }) => [s.tombol, pressed && { opacity: 0.8 }]}
                >
                  <Text style={s.teksTombol}>Keluarkan</Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}

        {lain.length > 0 ? (
          <Pressable
            onPress={() => setTarget({ jenis: "semua" })}
            accessibilityRole="button"
            style={({ pressed }) => [
              s.tombolSemua,
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={s.teksTombolSemua}>
              Keluarkan semua perangkat lain
            </Text>
          </Pressable>
        ) : null}
      </View>

      {target ? (
        <LembarForm
          judul={
            target.jenis === "satu"
              ? "Keluarkan perangkat ini?"
              : "Keluarkan semua perangkat lain?"
          }
          labelSimpan="Ya, keluarkan"
          onSimpan={() =>
            target.jenis === "satu"
              ? keluarkanSesi(target.id)
              : keluarkanSemuaLain()
          }
          onTutup={() => setTarget(null)}
          onSelesai={(pesan) => {
            setTarget(null);
            toast.sukses(pesan);
            muat();
          }}
        >
          <Text style={s.deskripsi}>
            {target.jenis === "satu"
              ? `${target.nama} akan keluar dari akunmu. Perangkat itu mungkin masih bisa dipakai sampai sekitar 1 jam sebelum diminta masuk lagi.`
              : "Semua perangkat selain yang sedang kamu pakai akan keluar dari akunmu. Perangkat itu mungkin masih bisa dipakai sampai sekitar 1 jam sebelum diminta masuk lagi."}
          </Text>
        </LembarForm>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  judul: {
    fontSize: 13,
    fontWeight: "600",
    color: C.mist,
    paddingHorizontal: 4,
  },
  kartu: {
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  deskripsi: { fontSize: 13, lineHeight: 19, color: C.mist },
  info: { fontSize: 13, color: C.mist },
  baris: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: C.baris,
  },
  barisNama: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  nama: { fontSize: 14, fontWeight: "600", color: C.snow },
  lencana: {
    fontSize: 11,
    color: C.mist,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  kecil: { fontSize: 12, color: C.mist, marginTop: 4 },
  tombol: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksTombol: { fontSize: 12, fontWeight: "500", color: C.snow },
  tombolSemua: {
    alignSelf: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksTombolSemua: { fontSize: 13, fontWeight: "500", color: C.snow },
});
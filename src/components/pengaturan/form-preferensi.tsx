import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { OPSI_ZONA, simpanAI, simpanZona } from "../../lib/profil-aksi";
import LembarForm, { Pil } from "../aset/lembar-form";
import { C } from "../dashboard/panel-kartu";

type Umum = {
  idUser: string;
  onTutup: () => void;
  onSelesai: (pesan: string) => void;
};

// Konfirmasi menyalakan atau mematikan fitur AI
export function FormAI({
  idUser,
  aktif,
  onTutup,
  onSelesai,
}: Umum & { aktif: boolean }) {
  return (
    <LembarForm
      judul={aktif ? "Aktifkan fitur AI?" : "Matikan fitur AI?"}
      labelSimpan={aktif ? "Ya, aktifkan" : "Ya, matikan"}
      onSimpan={() => simpanAI(idUser, aktif)}
      onTutup={onTutup}
      onSelesai={onSelesai}
    >
      <Text style={s.teks}>
        {aktif
          ? "Kalimat yang kamu ketik di Tambah dengan AI akan dikirim ke Google Gemini untuk diubah menjadi usulan. Hasilnya tetap harus kamu setujui sebelum disimpan."
          : "Tambah dengan AI tidak akan memproses kalimat sampai kamu mengaktifkannya lagi."}
      </Text>
    </LembarForm>
  );
}

// Pilih zona waktu
export function FormZona({
  idUser,
  zonaAwal,
  onTutup,
  onSelesai,
}: Umum & { zonaAwal: string }) {
  const [zona, setZona] = useState(zonaAwal);

  return (
    <LembarForm
      judul="Ubah zona waktu"
      subjudul="Menentukan kapan hari ini dimulai dan jam yang tampil di acara."
      onSimpan={() => simpanZona(idUser, zona)}
      onTutup={onTutup}
      onSelesai={onSelesai}
    >
      <View style={s.daftar}>
        {OPSI_ZONA.map((z) => (
          <Pil
            key={z.nilai}
            label={z.label}
            aktif={zona === z.nilai}
            onPress={() => setZona(z.nilai)}
          />
        ))}
      </View>
    </LembarForm>
  );
}

const s = StyleSheet.create({
  teks: { fontSize: 14, lineHeight: 21, color: C.mist },
  daftar: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
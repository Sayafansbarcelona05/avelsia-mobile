import { useState } from "react";
import { hapusAkunSaya } from "../../lib/profil-aksi";
import LembarForm, { Kolom } from "../aset/lembar-form";

export default function FormHapusAkun({
  onTutup,
  onSelesai,
}: {
  onTutup: () => void;
  onSelesai: () => void;
}) {
  const [teks, setTeks] = useState("");

  async function simpan() {
    if (teks !== "HAPUS") {
      return { ok: false, pesan: "Ketik HAPUS untuk mengonfirmasi." };
    }
    return hapusAkunSaya(teks);
  }

  return (
    <LembarForm
      judul="Hapus akun secara permanen?"
      subjudul="Semua datamu akan hilang dan tidak bisa dikembalikan. Fitur ekspor data belum tersedia, jadi pastikan kamu memang tidak membutuhkan data ini lagi."
      labelSimpan="Ya, hapus akun"
      onSimpan={simpan}
      onTutup={onTutup}
      onSelesai={() => onSelesai()}
    >
      <Kolom
        label="Ketik HAPUS untuk melanjutkan"
        value={teks}
        onChangeText={setTeks}
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="HAPUS"
      />
    </LembarForm>
  );
}
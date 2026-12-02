import { useState } from "react";
import { simpanUsername } from "../../lib/profil-aksi";
import LembarForm, { Kolom } from "../aset/lembar-form";

export default function FormUsername({
  idUser,
  usernameAwal,
  onTutup,
  onSelesai,
}: {
  idUser: string;
  usernameAwal: string;
  onTutup: () => void;
  onSelesai: (pesan: string) => void;
}) {
  const [username, setUsername] = useState(usernameAwal);

  return (
    <LembarForm
      judul="Ubah username"
      subjudul="3 sampai 24 karakter: huruf, angka, titik, dan garis bawah. Kosongkan untuk menghapus."
      onSimpan={() => simpanUsername(idUser, username)}
      onTutup={onTutup}
      onSelesai={onSelesai}
    >
      <Kolom
        label="Username"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        maxLength={24}
        placeholder="nama.pengguna"
      />
    </LembarForm>
  );
}
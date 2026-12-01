import { useState } from "react";
import type { PosisiAset } from "../../lib/aset";
import {
    keTampil,
    metaKelas,
    perbaruiHarga,
    rapikanAngka,
    type HasilAset,
} from "../../lib/aset-aksi";
import LembarForm, { Kolom } from "./lembar-form";

export default function FormPerbaruiHarga({
  p,
  onTutup,
  onSelesai,
}: {
  p: PosisiAset;
  onTutup: () => void;
  onSelesai: (pesan: string) => void;
}) {
  const meta = metaKelas(p.kelas);
  const [harga, setHarga] = useState(keTampil(p.harga, meta.desimalHarga));
  const mataLabel = p.mata === "USD" ? "US$" : "Rp";

  async function simpan(): Promise<HasilAset> {
    return perbaruiHarga(p.id, harga);
  }

  return (
    <LembarForm
      judul="Perbarui harga"
      subjudul={p.nama}
      onSimpan={simpan}
      onTutup={onTutup}
      onSelesai={onSelesai}
    >
      <Kolom
        label={`Harga terbaru per ${p.satuan ?? "unit"} (${mataLabel})`}
        value={harga}
        onChangeText={(v) => setHarga(rapikanAngka(v, meta.desimalHarga))}
        keyboardType="decimal-pad"
        placeholder="0"
        bantu="Desimal pakai koma."
      />
    </LembarForm>
  );
}
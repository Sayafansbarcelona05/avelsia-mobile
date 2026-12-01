import { useState } from "react";
import type { PosisiAset } from "../../lib/aset";
import { INFO_BELI, ubahAset, type HasilAset } from "../../lib/aset-aksi";
import LembarForm, { Kolom } from "./lembar-form";

export default function FormUbahAset({
  p,
  onTutup,
  onSelesai,
}: {
  p: PosisiAset;
  onTutup: () => void;
  onSelesai: (pesan: string) => void;
}) {
  const info = INFO_BELI[p.kelas];
  const pakaiTicker = info?.pakaiTicker ?? false;

  const [nama, setNama] = useState(p.nama);
  const [ticker, setTicker] = useState(p.ticker ?? "");

  // Kode berubah: database mengosongkan harga sampai diperbarui
  const kodeBerubah =
    pakaiTicker &&
    ticker.trim().toUpperCase() !== (p.ticker ?? "").toUpperCase();

  async function simpan(): Promise<HasilAset> {
    return ubahAset(p.id, p.kelas, nama, ticker);
  }

  return (
    <LembarForm
      judul="Ubah aset"
      subjudul={p.nama}
      onSimpan={simpan}
      onTutup={onTutup}
      onSelesai={onSelesai}
    >
      <Kolom
        label="Nama aset"
        value={nama}
        onChangeText={setNama}
        maxLength={80}
        placeholder={info?.contohNama ?? "Nama aset"}
      />
      {pakaiTicker ? (
        <Kolom
          label="Kode (boleh kosong)"
          value={ticker}
          onChangeText={(v) => setTicker(v.toUpperCase())}
          autoCapitalize="characters"
          maxLength={20}
          placeholder={info?.contohTicker ?? ""}
          bantu={
            kodeBerubah
              ? "Kode berubah, jadi harga saat ini dikosongkan sampai diperbarui (harga lama milik kode sebelumnya)."
              : "Huruf, angka, titik, atau strip."
          }
        />
      ) : null}
    </LembarForm>
  );
}
import { useState } from "react";
import type { PosisiAset, TransaksiAset } from "../../lib/aset";
import {
  jualAset,
  keRaw,
  keTampil,
  metaKelas,
  rapikanAngka,
  rapikanTanggal,
  ubahTransaksi,
  type HasilAset,
} from "../../lib/aset-aksi";
import { buatFormatUang } from "../../lib/format";
import LembarForm, { hariIniLokal, Kolom, Perkiraan } from "./lembar-form";

const uang = buatFormatUang("IDR");

export default function FormTransaksiAset({
  mode,
  p,
  transaksi,
  kursAcuan,
  onTutup,
  onSelesai,
}: {
  mode: "jual" | "ubah";
  p: PosisiAset;
  transaksi?: TransaksiAset;
  kursAcuan: number | null;
  onTutup: () => void;
  onSelesai: (pesan: string) => void;
}) {
  const meta = metaKelas(p.kelas);
  const t = mode === "ubah" ? transaksi : undefined;
  const usd = (t ? t.mata : p.mata) === "USD";
  const jual = mode === "jual" || t?.sisi === "jual";

  const [jumlah, setJumlah] = useState(
    t ? keTampil(meta.lot ? t.jumlah / 100 : t.jumlah, meta.desimalJumlah) : ""
  );
  const [harga, setHarga] = useState(
    t ? keTampil(t.harga, meta.desimalHarga) : keTampil(p.harga, meta.desimalHarga)
  );
  const [biaya, setBiaya] = useState(t && t.biaya > 0 ? keTampil(t.biaya, 2) : "");
  const [kurs, setKurs] = useState(
    usd ? keTampil(t ? t.kurs : kursAcuan, 4) : ""
  );
  const [tanggal, setTanggal] = useState(t ? t.tanggal : hariIniLokal());
  const [catatan, setCatatan] = useState(t?.catatan ?? "");

  // Perkiraan hasil jual / total bayar dalam rupiah
  const q = Number(keRaw(jumlah) || 0) * (meta.lot ? 100 : 1);
  const hrg = Number(keRaw(harga) || 0);
  const bya = Number(keRaw(biaya) || 0);
  const fx = usd ? Number(keRaw(kurs) || 0) : 1;
  const perkiraan =
    q > 0 && hrg > 0 && fx > 0
      ? Math.round((jual ? q * hrg - bya : q * hrg + bya) * fx)
      : null;

  const dipegang = keTampil(meta.lot ? p.jumlah / 100 : p.jumlah, 8);
  const mataLabel = usd ? "US$" : "Rp";

  async function simpan(): Promise<HasilAset> {
    const masukan = {
      kelas: p.kelas,
      usd,
      jumlah,
      harga,
      biaya,
      kurs,
      tanggal,
      catatan,
    };
    if (mode === "jual") return jualAset(p.id, masukan);
    if (t) return ubahTransaksi(t.id, masukan);
    return { ok: false, pesan: "Transaksi tidak ditemukan." };
  }

  return (
    <LembarForm
      judul={
        mode === "jual"
          ? `Jual ${p.nama}`
          : `Ubah transaksi ${jual ? "jual" : "beli"}`
      }
      subjudul={mode === "ubah" ? p.nama : undefined}
      onSimpan={simpan}
      onTutup={onTutup}
      onSelesai={onSelesai}
    >
      <Kolom
        label={meta.labelJumlah}
        value={jumlah}
        onChangeText={(v) => setJumlah(rapikanAngka(v, meta.desimalJumlah))}
        keyboardType="decimal-pad"
        placeholder="0"
        bantu={
          mode === "jual"
            ? `Dipegang: ${dipegang}. Desimal pakai koma.`
            : "Desimal pakai koma."
        }
      />
      <Kolom
        label={`${jual ? "Harga jual" : "Harga beli"} per unit (${mataLabel})`}
        value={harga}
        onChangeText={(v) => setHarga(rapikanAngka(v, meta.desimalHarga))}
        keyboardType="decimal-pad"
        placeholder="0"
      />
      <Kolom
        label={`Biaya transaksi (${mataLabel}, boleh kosong)`}
        value={biaya}
        onChangeText={(v) => setBiaya(rapikanAngka(v, 2))}
        keyboardType="decimal-pad"
        placeholder="0"
      />
      {usd ? (
        <Kolom
          label="Kurs USD ke IDR"
          value={kurs}
          onChangeText={(v) => setKurs(rapikanAngka(v, 4))}
          keyboardType="decimal-pad"
          placeholder="0"
        />
      ) : null}
      <Kolom
        label="Tanggal (YYYY-MM-DD)"
        value={tanggal}
        onChangeText={(v) => setTanggal(rapikanTanggal(v))}
        keyboardType="number-pad"
        placeholder="2026-11-30"
      />
      <Kolom
        label="Catatan (boleh kosong)"
        value={catatan}
        onChangeText={setCatatan}
        maxLength={300}
        placeholder="Catatan"
      />

      {perkiraan !== null ? (
        <Perkiraan
          label={jual ? "Perkiraan hasil jual" : "Perkiraan total bayar"}
          nilai={uang(perkiraan)}
        />
      ) : null}
    </LembarForm>
  );
}
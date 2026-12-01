import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import type { PosisiAset } from "../../lib/aset";
import {
  ambilKursTanggal,
  beliAset,
  INFO_BELI,
  keRaw,
  keTampil,
  metaKelas,
  rapikanAngka,
  rapikanTanggal,
  URUTAN_KELAS,
  type HasilAset,
} from "../../lib/aset-aksi";
import { buatFormatUang } from "../../lib/format";
import LembarForm, {
  hariIniLokal,
  Kolom,
  Label,
  Perkiraan,
  Pil,
} from "./lembar-form";

const uang = buatFormatUang("IDR");

export default function FormBeliAset({
  posisi,
  kursAcuan,
  onTutup,
  onSelesai,
}: {
  posisi: PosisiAset[];
  kursAcuan: number | null;
  onTutup: () => void;
  onSelesai: (pesan: string) => void;
}) {
  const [kelas, setKelas] = useState("idx_stock");
  const [asetId, setAsetId] = useState(""); // "" = aset baru
  const [nama, setNama] = useState("");
  const [ticker, setTicker] = useState("");
  const [mataPilih, setMataPilih] = useState<"IDR" | "USD">("USD");
  const [jumlah, setJumlah] = useState("");
  const [harga, setHarga] = useState("");
  const [biaya, setBiaya] = useState("");
  const [kurs, setKurs] = useState(keTampil(kursAcuan, 4));
  const [tanggal, setTanggal] = useState(hariIniLokal());
  const [catatan, setCatatan] = useState("");
  const [mi, setMi] = useState("");
  const [kupon, setKupon] = useState("");
  const [jatuhTempo, setJatuhTempo] = useState("");

  const info = INFO_BELI[kelas];
  const meta = metaKelas(kelas);
  const ada = posisi.filter((p) => p.kelas === kelas);
  const dipilih = ada.find((p) => p.id === asetId) ?? null;
  const mata: "IDR" | "USD" = dipilih
    ? dipilih.mata === "USD"
      ? "USD"
      : "IDR"
    : info.mata === "pilih"
      ? mataPilih
      : info.mata;
  const usd = mata === "USD";
  const mataLabel = usd ? "US$" : "Rp";

  // Kurs otomatis mengikuti tanggal transaksi (tanggal lampau dari riwayat kurs)
  useEffect(() => {
    if (!usd || tanggal.length !== 10) return;
    let batal = false;
    ambilKursTanggal(tanggal).then((k) => {
      if (!batal && k !== null) setKurs(keTampil(k, 4));
    });
    return () => {
      batal = true;
    };
  }, [tanggal, usd]);

  function pilihKelas(k: string) {
    setKelas(k);
    setAsetId("");
    setMataPilih(INFO_BELI[k].mataAwal);
    setJumlah("");
    setHarga("");
  }

  function pilihAset(p: PosisiAset | null) {
    setAsetId(p ? p.id : "");
    setHarga(p ? keTampil(p.harga, metaKelas(p.kelas).desimalHarga) : "");
  }

  // Perkiraan total bayar dalam rupiah
  const q = Number(keRaw(jumlah) || 0) * (meta.lot ? 100 : 1);
  const hrg = Number(keRaw(harga) || 0);
  const bya = Number(keRaw(biaya) || 0);
  const fx = usd ? Number(keRaw(kurs) || 0) : 1;
  const perkiraan =
    q > 0 && hrg > 0 && fx > 0 ? Math.round((q * hrg + bya) * fx) : null;

  function simpan(): Promise<HasilAset> {
    return beliAset({
      kelas,
      usd,
      jumlah,
      harga,
      biaya,
      kurs,
      tanggal,
      catatan,
      asetId,
      nama,
      ticker,
      mata,
      mi,
      kupon,
      jatuhTempo,
    });
  }

  return (
    <LembarForm
      judul="Beli aset"
      subjudul="Catat pembelian aset baru atau tambah ke aset yang sudah ada."
      onSimpan={simpan}
      onTutup={onTutup}
      onSelesai={onSelesai}
    >
      <View style={{ gap: 8 }}>
        <Label>Jenis aset</Label>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
          keyboardShouldPersistTaps="handled"
        >
          {URUTAN_KELAS.map((k) => (
            <Pil
              key={k}
              label={INFO_BELI[k].label}
              aktif={k === kelas}
              onPress={() => pilihKelas(k)}
            />
          ))}
        </ScrollView>
      </View>

      {ada.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Label>Aset</Label>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
            keyboardShouldPersistTaps="handled"
          >
            <Pil
              label="Aset baru"
              aktif={!dipilih}
              onPress={() => pilihAset(null)}
            />
            {ada.map((p) => (
              <Pil
                key={p.id}
                label={p.ticker ?? p.nama}
                aktif={p.id === asetId}
                onPress={() => pilihAset(p)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {!dipilih ? (
        <>
          <Kolom
            label="Nama"
            value={nama}
            onChangeText={setNama}
            maxLength={80}
            placeholder={info.contohNama}
          />
          {info.pakaiTicker ? (
            <Kolom
              label="Kode (ticker)"
              value={ticker}
              onChangeText={(v) => setTicker(v.toUpperCase())}
              maxLength={20}
              autoCapitalize="characters"
              placeholder={info.contohTicker}
            />
          ) : null}
          {info.mata === "pilih" ? (
            <View style={{ gap: 8 }}>
              <Label>Mata uang</Label>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pil
                  label="IDR"
                  aktif={mataPilih === "IDR"}
                  onPress={() => setMataPilih("IDR")}
                />
                <Pil
                  label="USD"
                  aktif={mataPilih === "USD"}
                  onPress={() => setMataPilih("USD")}
                />
              </View>
            </View>
          ) : null}
        </>
      ) : null}

      <Kolom
        label={meta.labelJumlah}
        value={jumlah}
        onChangeText={(v) => setJumlah(rapikanAngka(v, meta.desimalJumlah))}
        keyboardType="decimal-pad"
        placeholder="0"
        bantu="Desimal pakai koma."
      />
      <Kolom
        label={`${info.labelHarga} (${mataLabel})`}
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
          bantu="Terisi otomatis dari tanggal transaksi, bisa diubah."
        />
      ) : null}
      <Kolom
        label="Tanggal (YYYY-MM-DD)"
        value={tanggal}
        onChangeText={(v) => setTanggal(rapikanTanggal(v))}
        keyboardType="number-pad"
        placeholder="2026-11-30"
      />

      {!dipilih && kelas === "mutual_fund" ? (
        <Kolom
          label="Manajer investasi (boleh kosong)"
          value={mi}
          onChangeText={setMi}
          maxLength={80}
          placeholder="Sucor Asset Management"
        />
      ) : null}
      {!dipilih && kelas === "bond" ? (
        <>
          <Kolom
            label="Kupon % per tahun (boleh kosong)"
            value={kupon}
            onChangeText={(v) => setKupon(rapikanAngka(v, 4))}
            keyboardType="decimal-pad"
            placeholder="0"
          />
          <Kolom
            label="Jatuh tempo (boleh kosong, YYYY-MM-DD)"
            value={jatuhTempo}
            onChangeText={(v) => setJatuhTempo(rapikanTanggal(v))}
            keyboardType="number-pad"
            placeholder="2028-10-15"
          />
        </>
      ) : null}

      <Kolom
        label="Catatan (boleh kosong)"
        value={catatan}
        onChangeText={setCatatan}
        maxLength={300}
        placeholder="Catatan"
      />

      {perkiraan !== null ? (
        <Perkiraan label="Perkiraan total bayar" nilai={uang(perkiraan)} />
      ) : null}
    </LembarForm>
  );
}
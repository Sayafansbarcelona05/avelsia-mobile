import { useState } from "react";
import { Text, View } from "react-native";
import type { CatatanHutang, Cicilan, JenisHutang } from "../../lib/hutang";
import { bayarHutang, catatHutang, ubahBayar, ubahHutang } from "../../lib/hutang-aksi";
import LembarForm, { hariIniLokal, Kolom, Label, Perkiraan, Pil } from "../aset/lembar-form";
import KolomTanggal from "../aset/pemilih-tanggal";
import { C } from "../dashboard/panel-kartu";

export type PanelHutang =
  | { mode: "baru"; jenis: JenisHutang }
  | { mode: "bayar"; d: CatatanHutang }
  | { mode: "ubahBayar"; d: CatatanHutang; b: Cicilan }
  | { mode: "ubah"; d: CatatanHutang };

const angka = (t: string) => Number(t.replace(/\D/g, ""));
const titik = (t: string) =>
  angka(t) ? String(angka(t)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "";

export default function FormHutang({
  panel,
  onTutup,
  onSelesai,
}: {
  panel: PanelHutang;
  onTutup: () => void;
  onSelesai: (pesan: string) => void;
}) {
  const d = panel.mode === "baru" ? null : panel.d;
  const b = panel.mode === "ubahBayar" ? panel.b : null;
  const [jenis, setJenis] = useState<JenisHutang>(
    panel.mode === "baru" ? panel.jenis : panel.d.jenis,
  );
  const [nama, setNama] = useState(d?.nama ?? "");
  const [jumlah, setJumlah] = useState(b ? titik(String(Math.round(b.jumlah))) : "");
  const [tanggal, setTanggal] = useState(b?.tanggal ?? hariIniLokal());
  const [tempo, setTempo] = useState(d?.tempo ?? "");
  const [catatan, setCatatan] = useState(
    b ? b.catatan : panel.mode === "ubah" ? panel.d.catatan : "",
  );
  const [lama, setLama] = useState(false);

  const pakaiData = panel.mode === "baru" || panel.mode === "ubah";
  const pakaiUang = panel.mode !== "ubah";

  const judul =
    panel.mode === "baru"
      ? "Catatan baru"
      : panel.mode === "bayar"
        ? `${jenis === "hutang" ? "Bayar ke" : "Terima dari"} ${panel.d.nama}`
        : panel.mode === "ubahBayar"
          ? "Ubah cicilan"
          : "Ubah catatan";

  const akibat =
    panel.mode === "ubah" || (panel.mode === "baru" && lama)
      ? "Saldo Tunai tidak berubah."
      : (panel.mode === "baru") === (jenis === "hutang")
        ? "Saldo Tunai akan bertambah."
        : "Saldo Tunai akan berkurang.";

  async function simpan() {
    if (pakaiData && !nama.trim()) return { ok: false, pesan: "Nama wajib diisi." };
    if (pakaiUang && !angka(jumlah)) return { ok: false, pesan: "Jumlah harus lebih dari 0." };
    if (panel.mode === "baru") {
      return catatHutang({
        jenis, nama: nama.trim(), jumlah: angka(jumlah), tanggal, tempo, catatan, lama,
      });
    }
    if (panel.mode === "bayar") return bayarHutang(panel.d.id, angka(jumlah), tanggal, catatan);
    if (panel.mode === "ubahBayar") return ubahBayar(panel.b.id, angka(jumlah), tanggal, catatan);
    return ubahHutang(panel.d.id, nama.trim(), tempo, catatan);
  }

  return (
    <LembarForm judul={judul} onSimpan={simpan} onTutup={onTutup} onSelesai={onSelesai}>
      {panel.mode === "baru" ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Pil label="Saya pinjam uang" aktif={jenis === "hutang"} onPress={() => setJenis("hutang")} />
          <Pil label="Saya meminjamkan" aktif={jenis === "piutang"} onPress={() => setJenis("piutang")} />
        </View>
      ) : null}

      {pakaiData ? (
        <Kolom
          label={jenis === "hutang" ? "Pinjam dari siapa?" : "Dipinjamkan ke siapa?"}
          value={nama}
          onChangeText={setNama}
          maxLength={80}
        />
      ) : null}

      {pakaiUang ? (
        <>
          <Kolom
            label="Jumlah"
            value={jumlah}
            onChangeText={(v) => setJumlah(titik(v))}
            keyboardType="number-pad"
            placeholder="0"
          />
          {panel.mode === "bayar" ? (
            <View style={{ alignItems: "flex-start" }}>
              <Pil
                label="Bayar semua sisa"
                aktif={false}
                onPress={() => setJumlah(titik(String(Math.round(panel.d.sisa))))}
              />
            </View>
          ) : null}
          <KolomTanggal label="Tanggal" value={tanggal} onChange={setTanggal} />
        </>
      ) : null}

      {pakaiData ? (
        <KolomTanggal
          label="Jatuh tempo (opsional)"
          value={tempo}
          onChange={setTempo}
          placeholder="YYYY-MM-DD"
        />
      ) : null}

      <Kolom label="Catatan (opsional)" value={catatan} onChangeText={setCatatan} maxLength={300} />

      {panel.mode === "baru" ? (
        <View style={{ gap: 8, alignItems: "flex-start" }}>
          <Label>Uang sudah berpindah sebelum memakai Avelsia?</Label>
          <Pil label={lama ? "✓ Catatan lama" : "Tandai catatan lama"} aktif={lama} onPress={() => setLama(!lama)} />
        </View>
      ) : null}

      <Perkiraan label="Pengaruh ke saldo" nilai={akibat} />

      {panel.mode === "baru" && jenis === "hutang" && !lama ? (
        <Text style={{ fontSize: 12, color: C.mist }}>
          Pikirkan dulu: apakah benar-benar perlu berhutang, dan dari mana nanti membayarnya?
        </Text>
      ) : null}
    </LembarForm>
  );
}
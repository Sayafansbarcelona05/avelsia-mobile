import { useState } from "react";
import { Text } from "react-native";
import { bagikanLaporan } from "../../lib/laporan";
import LembarForm, { hariIniLokal, Pil } from "../aset/lembar-form";
import KolomTanggal from "../aset/pemilih-tanggal";
import { C } from "../dashboard/panel-kartu";

type Pilihan = "ini" | "lalu" | "kustom";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => d.toISOString().slice(0, 10);

// Bulan ini atau bulan lalu, selalu satu bulan kalender penuh (sama dengan web)
function hitungPreset(hariIni: string, jenis: "ini" | "lalu") {
  const y = Number(hariIni.slice(0, 4));
  const m = Number(hariIni.slice(5, 7));
  if (jenis === "ini") {
    return {
      dari: `${y}-${pad(m)}-01`,
      sampai: iso(new Date(Date.UTC(y, m, 0))),
    };
  }
  return {
    dari: iso(new Date(Date.UTC(y, m - 2, 1))),
    sampai: iso(new Date(Date.UTC(y, m - 1, 0))),
  };
}

function cekPeriode(dari: string, sampai: string): string | null {
  const sah = /^\d{4}-\d{2}-\d{2}$/;
  if (!sah.test(dari) || !sah.test(sampai)) {
    return "Isi tanggal awal dan tanggal akhir (YYYY-MM-DD).";
  }
  if (dari > sampai) return "Tanggal awal tidak boleh setelah tanggal akhir.";
  const hari =
    (Date.parse(`${sampai}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) /
      86_400_000 +
    1;
  if (hari > 366) return "Rentang periode maksimal 366 hari.";
  return null;
}

export default function FormEkspor({
  bulan,
  onTutup,
  onSelesai,
}: {
  bulan: string; // bulan yang sedang dilihat, "YYYY-MM-01"
  onTutup: () => void;
  onSelesai: (pesan: string) => void;
}) {
  const hariIni = hariIniLokal();
  const bulanIni = `${hariIni.slice(0, 7)}-01`;
  const lihatBulanIni = bulan === bulanIni;

  // Bulan ini: preset "Bulan ini". Bulan lampau: rentang kustom satu bulan penuh
  const [pilihan, setPilihan] = useState<Pilihan>(
    lihatBulanIni ? "ini" : "kustom",
  );
  const [dari, setDari] = useState(bulan);
  const [sampai, setSampai] = useState(
    lihatBulanIni
      ? hariIni
      : iso(
          new Date(
            Date.UTC(Number(bulan.slice(0, 4)), Number(bulan.slice(5, 7)), 0),
          ),
        ),
  );

  const periode =
    pilihan === "kustom" ? { dari, sampai } : hitungPreset(hariIni, pilihan);

  async function simpan() {
    const masalah = cekPeriode(periode.dari, periode.sampai);
    if (masalah) return { ok: false, pesan: masalah };
    return bagikanLaporan(periode.dari, periode.sampai);
  }

  return (
    <LembarForm
      judul="Ekspor laporan"
      subjudul="Laporan keuangan dalam bentuk PDF, siap dibagikan atau disimpan."
      labelSimpan="Buat PDF"
      onSimpan={simpan}
      onTutup={onTutup}
      onSelesai={onSelesai}
    >
      <Pil
        label="Bulan ini"
        aktif={pilihan === "ini"}
        onPress={() => setPilihan("ini")}
      />
      <Pil
        label="Bulan lalu"
        aktif={pilihan === "lalu"}
        onPress={() => setPilihan("lalu")}
      />
      <Pil
        label="Rentang tanggal"
        aktif={pilihan === "kustom"}
        onPress={() => setPilihan("kustom")}
      />

      {pilihan === "kustom" ? (
        <>
          <KolomTanggal
            label="Tanggal awal (YYYY-MM-DD)"
            value={dari}
            onChange={setDari}
            placeholder="2026-12-01"
          />
          <KolomTanggal
            label="Tanggal akhir (YYYY-MM-DD)"
            value={sampai}
            onChange={setSampai}
            placeholder="2026-12-31"
          />
        </>
      ) : (
        <Text style={{ fontSize: 12, color: C.mist }}>
          Periode: {periode.dari} sampai {periode.sampai}
        </Text>
      )}
    </LembarForm>
  );
}
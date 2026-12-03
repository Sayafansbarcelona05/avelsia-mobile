import { NAMA_BULAN } from "./kalender-waktu";
import type { BarisPortofolio, DataLaporan } from "./laporan";
import { LOGO_AVELSIA } from "./logo-laporan";

const BULAN_SINGKAT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

// Semua teks dari data pengguna (catatan, nama aset, kategori) harus dilolosi
const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const sen = (xs: number[]) =>
  xs.reduce((n, x) => n + Math.round(x * 100), 0) / 100;

// 1234567.5 -> "1.234.567,5": titik ribuan, koma desimal, nol di belakang dibuang
function angka(n: number, desimal: number): string {
  const [bulat, pecahan = ""] = Math.abs(n).toFixed(desimal).split(".");
  const ribuan = bulat.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const p = pecahan.replace(/0+$/, "");
  const teks = ribuan + (p ? `,${p}` : "");
  const nol = Number(Math.abs(n).toFixed(desimal)) === 0;
  return n < 0 && !nol ? `-${teks}` : teks;
}

const awalan = (mata: string) =>
  mata === "IDR" ? "Rp" : mata === "USD" ? "US$" : mata;

function uang(n: number, mata: string): string {
  const teks = `${awalan(mata)} ${angka(Math.abs(n), 0)}`;
  return n < 0 && Math.round(Math.abs(n)) !== 0 ? `-${teks}` : teks;
}

const harga = (h: number, mata: string) =>
  `${awalan(mata)} ${angka(h, mata === "IDR" ? 2 : 4)}`;

const tanda = (n: number) => (n >= 0 ? "+" : "-");
const bertanda = (n: number, mata: string) =>
  `${tanda(n)}${uang(Math.abs(n), mata)}`;
const kelasTanda = (n: number) => (n >= 0 ? "plus" : "minus");

const tglPendek = (iso: string) =>
  `${iso.slice(8, 10)} ${BULAN_SINGKAT[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const tglPanjang = (iso: string) =>
  `${Number(iso.slice(8, 10))} ${NAMA_BULAN[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

type Kv = {
  label: string;
  nilai: string;
  kelas?: "plus" | "minus";
  tebal?: boolean;
};

const tabelKv = (baris: Kv[]) =>
  `<table class="kv">${baris
    .map(
      (b) =>
        `<tr class="${b.tebal ? "b" : ""}"><td>${esc(b.label)}</td><td class="n ${b.kelas ?? ""}">${esc(b.nilai)}</td></tr>`,
    )
    .join("")}</table>`;

const DISCLAIMER =
  "Dokumen ini adalah catatan keuangan pribadi yang dibuat oleh Avelsia untuk keperluan pemiliknya. " +
  "Bukan dokumen resmi bank atau lembaga keuangan, dan bukan nasihat investasi. " +
  "Nilai portofolio bersifat indikatif berdasarkan harga yang tercatat.";

const CSS = `
@page { margin: 24px 28px; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Helvetica, Arial, sans-serif; color: #141824; font-size: 11px; line-height: 1.35; }
.kop { display: flex; justify-content: space-between; align-items: flex-start; background: #080B16; border-radius: 8px; padding: 14px 16px; margin-bottom: 16px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.logo { height: 24px; display: block; }
.judul-doc { color: #F5F7FF; font-size: 13px; font-weight: 700; margin-top: 8px; }
.meta { text-align: right; color: #AAB4D0; font-size: 10px; line-height: 1.7; }
h2 { font-size: 14px; margin: 18px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #D6DAE4; }
h3 { font-size: 11px; color: #6C7282; margin: 10px 0 4px; }
table { width: 100%; border-collapse: collapse; }
td, th { padding: 5px 7px; vertical-align: top; }
tr { page-break-inside: avoid; }
.kv td { padding: 5px 8px; font-size: 11px; }
.kv tr:nth-child(even) td { background: #F4F6FA; }
.n { text-align: right; white-space: nowrap; }
.b td { font-weight: 700; }
.plus { color: #0E785A; }
.minus { color: #A83A3A; }
.data th { background: #1E6E82; color: #fff; font-size: 10px; text-align: left; font-weight: 700; }
.data th.n { text-align: right; }
.data td { font-size: 10px; border-bottom: 1px solid #EEF0F5; }
.data tbody tr:nth-child(even) td { background: #F4F6FA; }
.data tbody tr.grup td { background: #E9EDF3; font-weight: 700; }
.data thead { display: table-header-group; }
.data tfoot { display: table-row-group; }
.data tfoot td { background: #F4F6FA; font-weight: 700; }
.kecil { color: #6C7282; font-size: 9.5px; margin: 6px 0; }
.disclaimer { margin-top: 22px; padding-top: 8px; border-top: 1px solid #D6DAE4; color: #6C7282; font-size: 9px; }
`;

export function buatHtmlLaporan(d: DataLaporan): string {
  const mata = d.mataUang;
  const periodeTeks = `${tglPanjang(d.periode.dari)} - ${tglPanjang(d.periode.sampai)}`;
  const r = d.ringkasan;
  const bagian: string[] = [];

  /* ---------- Kop ---------- */
  bagian.push(`
<div class="kop">
  <div>
    <img class="logo" src="${LOGO_AVELSIA}" alt="Avelsia">
    <div class="judul-doc">Laporan Keuangan</div>
  </div>
  <div class="meta">
    Nama pengguna: ${esc(d.pengguna)}<br>
    Tanggal cetak: ${esc(d.dicetak)}<br>
    Periode: ${esc(periodeTeks)}<br>
    Mata uang: ${esc(mata)}
  </div>
</div>`);

  /* ---------- Ringkasan eksekutif ---------- */
  const selisih = Math.round((r.pemasukan - r.pengeluaran) * 100) / 100;
  const baris: Kv[] = [
    { label: "Total pemasukan", nilai: uang(r.pemasukan, mata), kelas: "plus" },
    { label: "Total pengeluaran", nilai: uang(r.pengeluaran, mata) },
    {
      label: "Selisih (pemasukan - pengeluaran)",
      nilai: bertanda(selisih, mata),
      kelas: kelasTanda(selisih),
      tebal: true,
    },
    { label: "Setor ke tabungan", nilai: uang(r.setorTabungan, mata) },
    { label: "Tarik dari tabungan", nilai: uang(r.tarikTabungan, mata) },
    { label: "Pembelian aset investasi", nilai: uang(r.beliAset, mata) },
    { label: "Penjualan aset investasi", nilai: uang(r.jualAset, mata) },
    {
      label: "Untung/rugi terealisasi (periode)",
      nilai: r.jumlahJual > 0 ? bertanda(r.terealisasi, "IDR") : "-",
      kelas: r.jumlahJual > 0 ? kelasTanda(r.terealisasi) : undefined,
    },
    { label: "Jumlah transaksi", nilai: String(r.jumlahTransaksi) },
  ];

  const a = d.anggaran;
  if (a.status === "ada") {
    const akhiran = a.bulanPenuh ? "" : " (satu bulan penuh)";
    baris.push({
      label: `Batas anggaran ${a.bulanLabel}${akhiran}`,
      nilai: a.batas !== null ? uang(a.batas, mata) : "Belum diatur",
    });
    baris.push({
      label: `Sisa anggaran ${a.bulanLabel}${akhiran}`,
      nilai: a.sisa !== null ? bertanda(a.sisa, mata) : "-",
      kelas: a.sisa !== null ? kelasTanda(a.sisa) : undefined,
    });
  } else {
    baris.push({
      label: "Anggaran",
      nilai:
        a.status === "lintas_bulan"
          ? "Tidak tersedia untuk rentang lintas bulan"
          : "Gagal dimuat",
    });
  }

  // Sama dengan hitungKekayaan di web
  const posisi: Kv[] = [
    { label: "Saldo Dompet", nilai: uang(d.saldo.dompet, "IDR") },
    { label: "Tabungan Cash", nilai: uang(d.saldo.tabungan, "IDR") },
    { label: "Investasi (nilai pasar)", nilai: uang(d.saldo.investasi, "IDR") },
    {
      label: "Total kekayaan",
      nilai: uang(sen([d.saldo.dompet, d.saldo.tabungan, d.saldo.investasi]), "IDR"),
      tebal: true,
    },
  ];

  bagian.push(`
<h2>Ringkasan Eksekutif</h2>
<h3>Arus kas periode</h3>
${tabelKv(baris)}
<h3>Posisi per tanggal cetak</h3>
${tabelKv(posisi)}
${
  d.saldo.belumDinilai > 0
    ? `<div class="kecil">${d.saldo.belumDinilai} aset belum dinilai, belum ikut dihitung di Investasi.</div>`
    : ""
}`);

  /* ---------- Rincian mutasi ---------- */
  if (d.mutasi.length === 0) {
    bagian.push(
      `<h2>Rincian Mutasi</h2><div class="kecil">Tidak ada transaksi pada periode ini.</div>`,
    );
  } else {
    const masuk = sen(
      d.mutasi.filter((m) => m.arah === "masuk").map((m) => m.nominal),
    );
    const keluar = sen(
      d.mutasi.filter((m) => m.arah === "keluar").map((m) => m.nominal),
    );
    const baris = d.mutasi
      .map(
        (m) => `<tr>
<td style="white-space:nowrap">${esc(tglPendek(m.tanggal))}</td>
<td>${esc(m.jenis)}</td>
<td>${esc(m.kategori)}</td>
<td>${esc(m.catatan) || "-"}</td>
<td class="n ${m.arah === "masuk" ? "plus" : "minus"}">${m.arah === "masuk" ? "+" : "-"}${esc(uang(m.nominal, mata))}</td>
</tr>`,
      )
      .join("");
    bagian.push(`
<h2>Rincian Mutasi</h2>
<table class="data">
<thead><tr><th>Tanggal</th><th>Jenis</th><th>Kategori</th><th>Catatan</th><th class="n">Nominal</th></tr></thead>
<tbody>${baris}</tbody>
<tfoot>
<tr><td colspan="4" class="n">Total uang masuk ke dompet</td><td class="n plus">+${esc(uang(masuk, mata))}</td></tr>
<tr><td colspan="4" class="n">Total uang keluar dari dompet</td><td class="n minus">-${esc(uang(keluar, mata))}</td></tr>
</tfoot>
</table>`);
  }

  /* ---------- Rincian portofolio ---------- */
  bagian.push(
    `<h2>Rincian Portofolio Investasi</h2><div class="kecil">Kondisi pada tanggal cetak (bukan per akhir periode). Nilai dan untung/rugi bersifat indikatif berdasarkan harga yang tercatat terakhir.</div>`,
  );

  if (d.portofolio.length === 0) {
    bagian.push(`<div class="kecil">Belum ada aset investasi yang dipegang.</div>`);
  } else {
    const kelompok = new Map<string, BarisPortofolio[]>();
    for (const p of d.portofolio) {
      const isi = kelompok.get(p.kelasLabel) ?? [];
      isi.push(p);
      kelompok.set(p.kelasLabel, isi);
    }

    let isiTabel = "";
    kelompok.forEach((isi, label) => {
      isiTabel += `<tr class="grup"><td colspan="6">${esc(label)}</td></tr>`;
      for (const p of isi) {
        const persen =
          p.plIdr !== null && p.modalIdr > 0
            ? (p.plIdr / p.modalIdr) * 100
            : null;
        const pl =
          p.plIdr !== null
            ? `<td class="n ${kelasTanda(p.plIdr)}">${esc(bertanda(p.plIdr, "IDR"))}${
                persen !== null
                  ? `<br>(${tanda(persen)}${angka(Math.abs(persen), 1)}%)`
                  : ""
              }</td>`
            : `<td class="n">-</td>`;
        isiTabel += `<tr>
<td>${esc(p.nama)}${p.ticker ? ` (${esc(p.ticker)})` : ""}</td>
<td class="n">${esc(angka(p.jumlah, 8))} ${esc(p.unit)}</td>
<td class="n">${p.harga !== null ? esc(harga(p.harga, p.mata)) : "-"}</td>
<td class="n">${esc(uang(p.modalIdr, "IDR"))}</td>
<td class="n">${p.nilaiIdr !== null ? esc(uang(p.nilaiIdr, "IDR")) : "Belum dinilai"}</td>
${pl}
</tr>`;
      }
    });

    const dinilai = d.portofolio.filter((p) => p.nilaiIdr !== null);
    const modalSemua = sen(d.portofolio.map((p) => p.modalIdr));
    const nilaiTotal = sen(dinilai.map((p) => p.nilaiIdr as number));
    const modalDinilai = sen(dinilai.map((p) => p.modalIdr));
    const plTotal = Math.round((nilaiTotal - modalDinilai) * 100) / 100;

    bagian.push(`
<table class="data">
<thead><tr><th>Aset</th><th class="n">Jumlah</th><th class="n">Harga</th><th class="n">Modal</th><th class="n">Nilai</th><th class="n">Untung / rugi</th></tr></thead>
<tbody>${isiTabel}</tbody>
<tfoot><tr>
<td colspan="3">Total</td>
<td class="n">${esc(uang(modalSemua, "IDR"))}</td>
<td class="n">${esc(uang(nilaiTotal, "IDR"))}</td>
<td class="n ${dinilai.length > 0 ? kelasTanda(plTotal) : ""}">${dinilai.length > 0 ? esc(bertanda(plTotal, "IDR")) : "-"}</td>
</tr></tfoot>
</table>`);

    const catatan: string[] = [];
    if (d.saldo.belumDinilai > 0) {
      catatan.push(
        `${d.saldo.belumDinilai} aset belum dinilai; untung/rugi total hanya dari aset yang sudah dinilai.`,
      );
    }
    if (d.kurs.adaUsd) {
      catatan.push(
        d.kurs.nilai !== null
          ? `Kurs acuan US$ 1 = Rp ${angka(d.kurs.nilai, 4)}${
              d.kurs.diperbarui ? ` (diperbarui ${d.kurs.diperbarui})` : ""
            }.`
          : "Kurs USD belum diisi, sehingga aset berdenominasi USD belum dinilai dalam Rupiah.",
      );
    }
    if (catatan.length > 0) {
      bagian.push(`<div class="kecil">${esc(catatan.join(" "))}</div>`);
    }
  }

  bagian.push(`<div class="disclaimer">${esc(DISCLAIMER)}</div>`);

  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${CSS}</style></head><body>${bagian.join("\n")}</body></html>`;
}
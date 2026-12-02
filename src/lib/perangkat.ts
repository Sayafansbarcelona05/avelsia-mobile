import { tglLokal } from "./kalender-waktu";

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

// Merangkum user agent menjadi teks yang mudah dibaca (sama dengan web)
export function ringkasPerangkat(ua: string | null | undefined): string {
  if (!ua) return "Perangkat tidak dikenal";

  const peramban = /Edg(e|A|iOS)?\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /SamsungBrowser/.test(ua)
        ? "Samsung Internet"
        : /Firefox\/|FxiOS/.test(ua)
          ? "Firefox"
          : /Chrome\/|CriOS/.test(ua)
            ? "Chrome"
            : /Safari\//.test(ua)
              ? "Safari"
              : "Peramban lain";

  const sistem = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad|iPod/.test(ua)
        ? "iOS"
        : /CrOS/.test(ua)
          ? "ChromeOS"
          : /Mac OS X|Macintosh/.test(ua)
            ? "macOS"
            : /Linux/.test(ua)
              ? "Linux"
              : "sistem lain";

  return `${peramban} di ${sistem}`;
}

// Tanpa Intl.RelativeTimeFormat supaya aman di mesin JS Android
export function waktuRelatif(iso: string, tz: string): string {
  const waktu = new Date(iso).getTime();
  if (Number.isNaN(waktu)) return "tidak diketahui";

  const selisih = Math.round((Date.now() - waktu) / 1000); // positif = sudah lewat
  const mutlak = Math.abs(selisih);
  const lalu = selisih >= 0;
  const teks = (n: number, satuan: string) =>
    lalu ? `${n} ${satuan} yang lalu` : `dalam ${n} ${satuan}`;

  if (mutlak < 60) return "baru saja";
  if (mutlak < 3600) return teks(Math.round(mutlak / 60), "menit");
  if (mutlak < 86400) return teks(Math.round(mutlak / 3600), "jam");
  if (mutlak < 30 * 86400) {
    const hari = Math.round(mutlak / 86400);
    if (hari === 1) return lalu ? "kemarin" : "besok";
    return teks(hari, "hari");
  }

  const [y, m, d] = tglLokal(new Date(waktu), tz).split("-");
  return `${Number(d)} ${BULAN_SINGKAT[Number(m) - 1]} ${y}`;
}
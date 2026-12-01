import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { PosisiAset, TransaksiAset } from "../../lib/aset";
import { usePrivasi, useUangIdr } from "../../lib/privasi";
import { C } from "../dashboard/panel-kartu";

const BULAN = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const titik = (bulat: string) => bulat.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function angka(n: number, maxDesimal: number) {
  const [b, d = ""] = n.toFixed(maxDesimal).split(".");
  const desimal = d.replace(/0+$/, "");
  return desimal ? `${titik(b)},${desimal}` : titik(b);
}

function teksMata(n: number, mata: string) {
  const d = n >= 1000 ? 0 : n >= 1 ? 4 : 8;
  return mata === "USD" ? `US$${angka(n, d)}` : `Rp ${angka(n, d)}`;
}

// "2026-10-01" -> "1 Okt 2026" (dipecah manual supaya tidak bergeser hari)
function tgl(t: string) {
  const [y, m, d] = t.split("-").map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
}

export default function RiwayatAset({
  p,
  daftar,
  onUbah,
  onHapus,
}: {
  p: PosisiAset;
  daftar: TransaksiAset[];
  onUbah: (t: TransaksiAset) => void;
  onHapus: (t: TransaksiAset) => void;
}) {
  const [buka, setBuka] = useState(false);
  const uang = useUangIdr();
  const { sembunyi } = usePrivasi();
  if (daftar.length === 0) return null;

  return (
    <View style={{ gap: 12 }}>
      <Pressable
        onPress={() => setBuka((b) => !b)}
        accessibilityRole="button"
        accessibilityState={{ expanded: buka }}
        hitSlop={8}
      >
        <Text style={s.toggle}>
          {buka ? "\u25BE" : "\u25B8"} Riwayat transaksi
        </Text>
      </Pressable>

      {buka ? (
        <View style={s.isi}>
          <View style={s.baris}>
            <View style={{ gap: 2 }}>
              <Text style={s.kecil}>Harga beli rata-rata</Text>
              <Text style={s.tebal}>
                {sembunyi
                  ? "••••••"
                  : p.hargaRata !== null
                    ? teksMata(p.hargaRata, p.mata)
                    : "-"}
              </Text>
            </View>
            <View style={{ gap: 2, alignItems: "flex-end" }}>
              <Text style={s.kecil}>Total modal</Text>
              <Text style={s.tebal}>{uang(p.modalIdr)}</Text>
            </View>
          </View>

          {daftar.map((t) => (
            <View key={t.id} style={s.garisAtas}>
              <View style={s.baris}>
                <View style={s.barisTgl}>
                  <View
                    style={[
                      s.lencana,
                      t.sisi === "jual" ? s.lencanaJual : null,
                    ]}
                  >
                    <Text style={s.teksLencana}>
                      {t.sisi === "jual" ? "Jual" : "Beli"}
                    </Text>
                  </View>
                  <Text style={s.kecil}>{tgl(t.tanggal)}</Text>
                </View>
                <Text style={s.tebal}>
                  {t.mata === "USD"
                    ? sembunyi
                      ? "US$ ••••••"
                      : `US$${angka(t.totalAsli, 2)}`
                    : uang(t.totalIdr)}
                </Text>
              </View>

              <Text style={s.kecil}>
                {sembunyi ? "••••" : angka(t.jumlah, 8)} {"\u00d7"}{" "}
                {teksMata(t.harga, t.mata)}
              </Text>

              <View style={s.baris}>
                <Text style={s.kecil}>
                  {t.sisi === "jual"
                    ? "Hasil jual (setelah biaya)"
                    : "Total bayar (termasuk biaya)"}
                </Text>
                {t.mata === "USD" ? (
                  <Text style={s.kecil}>
                    {"\u2248"} {uang(t.totalIdr)}
                  </Text>
                ) : null}
              </View>

              {t.catatan ? <Text style={s.kecil}>{t.catatan}</Text> : null}

              <View style={s.barisTombol}>
                <Pressable
                  onPress={() => onUbah(t)}
                  style={s.tombolKecil}
                  accessibilityRole="button"
                >
                  <Text style={s.teksTombolKecil}>Ubah</Text>
                </Pressable>
                <Pressable
                  onPress={() => onHapus(t)}
                  style={s.tombolKecil}
                  accessibilityRole="button"
                >
                  <Text style={[s.teksTombolKecil, { color: C.lilac }]}>
                    Hapus
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  toggle: { fontSize: 13, fontWeight: "600", color: C.mist },
  isi: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.5)",
    gap: 12,
  },
  baris: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  barisTgl: { flexDirection: "row", alignItems: "center", gap: 8 },
  garisAtas: {
    gap: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  kecil: { fontSize: 12, color: C.mist },
  tebal: { fontSize: 14, fontWeight: "600", color: C.snow },
  lencana: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  lencanaJual: { borderColor: C.lilac },
  barisTombol: { flexDirection: "row", gap: 8, marginTop: 2 },
  tombolKecil: {
    paddingHorizontal: 14,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  teksTombolKecil: { fontSize: 12, fontWeight: "600", color: C.snow },
  teksLencana: { fontSize: 11, fontWeight: "700", color: C.snow },
});
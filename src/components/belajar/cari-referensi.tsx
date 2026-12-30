import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { aktifkanAI } from "../../lib/ai-tugas";
import type { HasilCariRef } from "../../lib/belajar-ai";
import { C } from "../dashboard/panel-kartu";

export default function CariReferensi({
  onCari,
}: {
  onCari: () => Promise<HasilCariRef>;
}) {
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");
  const [perluAktif, setPerluAktif] = useState(false);

  async function jalankan() {
    const h = await onCari();
    setPerluAktif(!h.ok && Boolean(h.perluAktif));
    setPesan(h.ok || h.perluAktif ? "" : h.pesan);
  }

  async function cari() {
    setPesan("");
    setSibuk(true);
    await jalankan();
    setSibuk(false);
  }

  async function aktifkan() {
    setPesan("");
    setSibuk(true);
    const a = await aktifkanAI();
    if (a.ok) await jalankan();
    else setPesan(a.pesan);
    setSibuk(false);
  }

  return (
    <View style={{ gap: 8 }}>
      <Pressable
        onPress={cari}
        disabled={sibuk}
        accessibilityRole="button"
        style={[s.tombol, sibuk && { opacity: 0.6 }]}
      >
        <Text style={s.teksTombol}>
          {sibuk ? "Mencari referensi..." : "Cari referensi dengan AI"}
        </Text>
      </Pressable>

      {perluAktif ? (
        <View style={s.kotak}>
          <Text style={s.ket}>
            Fitur ini memakai Google Gemini. Yang dikirim: judul tujuan, serta judul dan
            deskripsi topik ini.
          </Text>
          <Pressable
            onPress={aktifkan}
            disabled={sibuk}
            accessibilityRole="button"
            style={s.tombol}
          >
            <Text style={s.teksTombol}>Aktifkan AI</Text>
          </Pressable>
        </View>
      ) : null}

      {pesan ? (
        <Text accessibilityRole="alert" style={[s.kotak, s.ket]}>
          {pesan}
        </Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  tombol: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksTombol: { fontSize: 13, fontWeight: "600", color: C.snow },
  kotak: { gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.line },
  ket: { fontSize: 12, lineHeight: 17, color: C.mist },
});
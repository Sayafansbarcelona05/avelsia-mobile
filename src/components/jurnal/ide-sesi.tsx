import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { tanggalLokal, type JenisSesi } from "../../lib/jurnal";
import { supabase } from "../../lib/supabase";
import { C } from "../dashboard/panel-kartu";

export type AksiIde = {
  ubah: () => boolean; // ada ide yang perlu disimpan?
  simpan: () => Promise<string | null>; // null = berhasil
};

type Poin = { kunci: string; id?: string; teks: string };

export default function IdeSesi({
  ref,
  terbuka,
  userId,
  jenis,
  tanggal,
  hari,
  zona,
}: {
  ref: Ref<AksiIde>;
  terbuka: boolean;
  userId: string;
  jenis: JenisSesi;
  tanggal: string;
  hari: string;
  zona: string;
}) {
  const [poin, setPoin] = useState<Poin[] | null>(null); // null = belum termuat
  const awal = useRef<Poin[]>([]);
  const nomor = useRef(0);
  const bisaIsi = tanggal === hari;
  const sumber = `${jenis}.ide`;

  const muat = useCallback(async () => {
    const { data, error } = await supabase
      .from("ideas")
      .select("id, content")
      .eq("user_id", userId)
      .eq("journal_date", tanggal)
      .eq("source_question", sumber)
      .order("created_at", { ascending: true });
    if (error) return;
    awal.current = (data ?? []).map((r) => ({ kunci: r.id, id: r.id, teks: r.content }));
    setPoin(awal.current);
  }, [userId, tanggal, sumber]);

  useEffect(() => {
    if (!terbuka) return;
    setPoin(null);
    muat();
  }, [terbuka, muat]);

  const bersih = () =>
    (poin ?? []).map((p) => ({ ...p, teks: p.teks.trim() })).filter((p) => p.teks);

  const berubah = () => {
    if (!poin) return false;
    const kini = bersih();
    return (
      kini.length !== awal.current.length ||
      kini.some((p) => awal.current.find((a) => a.id === p.id)?.teks !== p.teks)
    );
  };

  async function simpan(): Promise<string | null> {
    if (!berubah()) return null;
    const gagal = "Ide belum tersimpan. Coba lagi.";
    if (tanggalLokal(zona) !== tanggal) return "Hari sudah berganti. Salin idemu lalu muat ulang.";
    const kini = bersih();

    const dihapus = awal.current.filter((a) => !kini.some((p) => p.id === a.id)).map((a) => a.id!);
    if (dihapus.length) {
      const { error } = await supabase
        .from("ideas")
        .delete()
        .in("id", dihapus)
        .eq("user_id", userId);
      if (error) return gagal;
    }

    for (const p of kini) {
      const lama = awal.current.find((a) => a.id === p.id);
      if (!lama || lama.teks === p.teks) continue;
      const { error } = await supabase
        .from("ideas")
        .update({ content: p.teks })
        .eq("id", p.id!)
        .eq("user_id", userId);
      if (error) return gagal;
    }

    const baru = kini.filter((p) => !p.id);
    if (baru.length) {
      const dasar = Date.now();
      const { error } = await supabase.from("ideas").insert(
        baru.map((p, i) => ({
          user_id: userId,
          kind: "new",
          status: "open",
          source_question: sumber,
          journal_date: tanggal,
          content: p.teks,
          created_at: new Date(dasar + i).toISOString(),
        })),
      );
      if (error) return gagal;
    }
    await muat();
    return null;
  }

  useImperativeHandle(ref, () => ({ ubah: berubah, simpan }));

  if (!bisaIsi && !poin?.length) return null;

  return (
    <View style={s.wadah}>
      <View style={s.kepala}>
        <Text style={s.judul}>Ide</Text>
        {bisaIsi ? (
          <Pressable
            onPress={() =>
              setPoin((d) => d && [...d, { kunci: `b${nomor.current++}`, teks: "" }])
            }
            disabled={!poin || poin.length >= 20}
            style={[s.tambah, (!poin || poin.length >= 20) && { opacity: 0.5 }]}
          >
            <Text style={s.teksTambah}>+ Tambah ide</Text>
          </Pressable>
        ) : null}
      </View>

      {(poin ?? []).map((p) =>
        bisaIsi ? (
          <View key={p.kunci} style={s.baris}>
            <TextInput
              value={p.teks}
              onChangeText={(v) =>
                setPoin((d) => d && d.map((x) => (x.kunci === p.kunci ? { ...x, teks: v } : x)))
              }
              maxLength={2000}
              multiline
              textAlignVertical="top"
              placeholder="Tulis idemu"
              placeholderTextColor={C.mist}
              style={s.input}
            />
            <Pressable
              onPress={() => setPoin((d) => d && d.filter((x) => x.kunci !== p.kunci))}
              accessibilityLabel="Hapus ide"
              hitSlop={8}
            >
              <Text style={s.hapus}>✕</Text>
            </Pressable>
          </View>
        ) : (
          <Text key={p.kunci} style={s.baca}>
            • {p.teks}
          </Text>
        ),
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wadah: { gap: 10, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.line },
  kepala: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  judul: { fontSize: 14, fontWeight: "600", color: C.snow },
  tambah: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
  },
  teksTambah: { fontSize: 12, fontWeight: "600", color: C.snow },
  baris: { flexDirection: "row", alignItems: "center", gap: 10 },
  input: {
    flex: 1,
    minHeight: 60,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.6)",
    padding: 12,
    fontSize: 14,
    color: C.snow,
  },
  hapus: { fontSize: 16, color: C.mist },
  baca: { fontSize: 14, lineHeight: 20, color: C.snow },
});
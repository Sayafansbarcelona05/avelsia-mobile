import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useAuth } from "../../lib/auth";
import type { DataDashboard } from "../../lib/dashboard";
import { SITUS_AI } from "../../lib/situs";
import { supabase } from "../../lib/supabase";
import { C } from "./panel-kartu";

type Balasan = { ok?: boolean; teks?: string; pesan?: string };
type Isi = { teks: string; redup?: boolean } | null;

async function mintaPesan(): Promise<Balasan> {
  const pengendali = new AbortController();
  const waktu = setTimeout(() => pengendali.abort(), 70000);
  try {
    const { data } = await supabase.auth.getSession();
    const res = await fetch(`${SITUS_AI}/api/mobile/motivasi`, {
      method: "POST",
      headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      signal: pengendali.signal,
    });
    return (await res.json()) as Balasan;
  } catch {
    return { ok: false, pesan: "Pesan semangat belum bisa dibuat." };
  } finally {
    clearTimeout(waktu);
  }
}

export default function PesanSemangat({ data }: { data: DataDashboard }) {
  const { session } = useAuth();
  const idUser = session?.user.id;
  const [isi, setIsi] = useState<Isi>(null); // null = disembunyikan
  const nomor = useRef(0);
  const janji = useRef<Promise<Balasan> | null>(null);

  useEffect(() => {
    if (!idUser) return;
    const ke = ++nomor.current;

    async function muat() {
      const d = new Date(`${data.hariIni}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() - 1);

      const { data: hari } = await supabase
        .from("journal_days")
        .select("conclusion, conclusion_at, motivasi, motivasi_at")
        .eq("user_id", idUser)
        .eq("local_date", d.toISOString().slice(0, 10))
        .maybeSingle();
      if (ke !== nomor.current) return;

      // Tanpa kesimpulan kemarin, bagian ini tidak ditampilkan
      if (!hari?.conclusion) return setIsi(null);

      const berlaku =
        !!hari.motivasi &&
        !!hari.motivasi_at &&
        (!hari.conclusion_at ||
          new Date(hari.motivasi_at).getTime() >= new Date(hari.conclusion_at).getTime());
      if (berlaku) return setIsi({ teks: hari.motivasi });

      setIsi({ teks: "Menyiapkan pesan semangat...", redup: true });
      janji.current ??= mintaPesan().finally(() => {
        janji.current = null;
      });
      const h = await janji.current;
      if (ke !== nomor.current) return;
      setIsi(
        h.ok && h.teks
          ? { teks: h.teks }
          : { teks: h.pesan ?? "Pesan semangat belum bisa dibuat.", redup: true },
      );
    }

    muat();
  }, [idUser, data]);

  if (!isi) return null;

  return (
    <View style={s.wadah}>
      <View style={s.bulat}>
        <Svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="none"
          stroke={C.ink}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
        </Svg>
      </View>
      <Text style={[s.teks, isi.redup && s.redup]}>{isi.teks}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wadah: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: C.line,
    backgroundColor: "rgba(8,11,22,0.4)",
  },
  bulat: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.lilac,
    alignItems: "center",
    justifyContent: "center",
  },
  teks: { flex: 1, fontSize: 14, lineHeight: 21, color: C.snow },
  redup: { fontSize: 12, lineHeight: 18, color: C.mist },
});
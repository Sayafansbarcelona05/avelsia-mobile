import { useRef, useState, type ReactNode } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
    type TextInputProps,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { C } from "../dashboard/panel-kartu";
import { LembarBawah } from "../tugas/lembar-bawah";

export type HasilForm = { ok: boolean; pesan: string };

export function hariIniLokal() {
  const d = new Date();
  const dua = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
}

/* ---------- Bagian formulir yang dipakai bersama ---------- */

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function Kolom({
  label,
  bantu,
  ...props
}: { label: string; bantu?: string } & TextInputProps) {
  return (
    <View>
      <Text style={s.label}>{label}</Text>
      <TextInput
        {...props}
        placeholderTextColor={C.mist}
        autoCorrect={false}
        style={s.input}
      />
      {bantu ? <Text style={s.bantu}>{bantu}</Text> : null}
    </View>
  );
}

export function Pil({
  label,
  aktif,
  onPress,
}: {
  label: string;
  aktif: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: aktif }}
      style={[s.pil, aktif ? s.pilAktif : null]}
    >
      <Text style={[s.teksPil, aktif ? s.teksPilAktif : null]}>{label}</Text>
    </Pressable>
  );
}

export function Perkiraan({ label, nilai }: { label: string; nilai: string }) {
  return (
    <View style={s.kotakPerkiraan}>
      <Text style={s.bantuPerkiraan}>{label}</Text>
      <Text style={s.nilaiPerkiraan}>{nilai}</Text>
    </View>
  );
}

function Tombol({
  label,
  utama,
  memuat,
  nonaktif,
  onPress,
}: {
  label: string;
  utama?: boolean;
  memuat?: boolean;
  nonaktif?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={nonaktif}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.tombol,
        utama ? s.tombolUtama : s.tombolGaris,
        nonaktif && !memuat && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
      ]}
    >
      {memuat ? (
        <ActivityIndicator color={utama ? C.ink : C.snow} />
      ) : (
        <Text style={[s.teksTombol, { color: utama ? C.ink : C.snow }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/* ---------- Lembar: kepala, isi bergulir, kaki ---------- */

export default function LembarForm({
  judul,
  subjudul,
  labelSimpan = "Simpan",
  onSimpan,
  onTutup,
  onSelesai,
  children,
}: {
  judul: string;
  subjudul?: string;
  labelSimpan?: string;
  onSimpan: () => Promise<HasilForm>;
  onTutup: () => void; // lembar sudah tertutup tanpa menyimpan
  onSelesai: (pesan: string) => void; // lembar sudah tertutup setelah berhasil menyimpan
  children: ReactNode;
}) {
  const [terbuka, setTerbuka] = useState(true);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const hasil = useRef<string | null>(null);

  function tutup() {
    if (proses) return;
    setTerbuka(false);
  }

  async function simpan() {
    if (proses) return;
    setProses(true);
    setGalat(null);
    try {
      const h = await onSimpan();
      if (h.ok) {
        hasil.current = h.pesan;
        setTerbuka(false);
      } else {
        setGalat(h.pesan);
      }
    } catch {
      setGalat("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setProses(false);
    }
  }

  // Setelah animasi tutup selesai
  function selesaiTutup() {
    if (hasil.current !== null) onSelesai(hasil.current);
    else onTutup();
  }

  return (
    <LembarBawah
      terbuka={terbuka}
      onTutup={tutup}
      onSelesaiTutup={selesaiTutup}
    >
      <View style={s.kepala}>
        <View style={{ flex: 1 }}>
          <Text style={s.judulForm}>{judul}</Text>
          {subjudul ? <Text style={s.subForm}>{subjudul}</Text> : null}
        </View>
        <Pressable
          onPress={tutup}
          accessibilityRole="button"
          accessibilityLabel="Tutup panel"
          style={s.tombolTutup}
        >
          <Svg
            width={16}
            height={16}
            viewBox="0 0 24 24"
            fill="none"
            stroke={C.mist}
            strokeWidth={2}
            strokeLinecap="round"
          >
            <Path d="M6 6l12 12M18 6L6 18" />
          </Svg>
        </Pressable>
      </View>

      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={s.isi}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
        {galat ? (
          <Text accessibilityRole="alert" style={s.galat}>
            {galat}
          </Text>
        ) : null}
      </ScrollView>

      <View style={s.kaki}>
        <Tombol label="Batal" nonaktif={proses} onPress={tutup} />
        <Tombol
          label={labelSimpan}
          utama
          memuat={proses}
          nonaktif={proses}
          onPress={simpan}
        />
      </View>
    </LembarBawah>
  );
}

const s = StyleSheet.create({
  kepala: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  judulForm: { fontSize: 18, fontWeight: "600", color: C.snow },
  subForm: { marginTop: 2, fontSize: 14, color: C.mist },
  tombolTutup: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  isi: { padding: 20, gap: 16 },
  label: { fontSize: 12, fontWeight: "500", color: C.mist },
  input: {
    marginTop: 6,
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.6)",
    paddingHorizontal: 14,
    fontSize: 16,
    color: C.snow,
  },
  bantu: { marginTop: 6, fontSize: 12, color: C.mist },
  pil: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  pilAktif: { backgroundColor: C.aqua, borderColor: C.aqua },
  teksPil: { fontSize: 13, fontWeight: "600", color: C.mist },
  teksPilAktif: { color: C.ink },
  kotakPerkiraan: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.5)",
    gap: 4,
  },
  bantuPerkiraan: { fontSize: 12, color: C.mist },
  nilaiPerkiraan: { fontSize: 18, fontWeight: "700", color: C.snow },
  galat: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    fontSize: 13,
    lineHeight: 18,
    color: C.snow,
  },
  kaki: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  tombol: {
    flex: 1,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  tombolUtama: { backgroundColor: C.aqua },
  tombolGaris: { borderWidth: 1, borderColor: C.line },
  teksTombol: { fontSize: 14, fontWeight: "600" },
});
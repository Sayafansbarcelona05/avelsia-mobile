import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import LembarForm from "../components/aset/lembar-form";
import { Avatar } from "../components/bar-atas";
import FormHapusAkun from "../components/pengaturan/form-hapus-akun";
import FormKataSandi from "../components/pengaturan/form-kata-sandi";
import { FormAI, FormZona } from "../components/pengaturan/form-preferensi";
import FormUsername from "../components/pengaturan/form-username";
import KartuPenggunaan from "../components/pengaturan/kartu-penggunaan";
import KartuPerangkat from "../components/pengaturan/kartu-perangkat";
import { toast, WadahToast } from "../components/toast";
import { useAuth } from "../lib/auth";
import { gantiFoto, hapusFotoSaya } from "../lib/foto-aksi";
import { useProfil } from "../lib/profil";
import { OPSI_ZONA } from "../lib/profil-aksi";
import { unduhData } from "../lib/unduh-data";

const INK = "#080B16";
const SURFACE = "#0F1527";
const LINE = "#1B2440";
const SNOW = "#F5F7FF";
const MIST = "#AAB4D0";
const AQUA = "#32D9FF";
const MERAH = "#F87171";

const NAMA_METODE: Record<string, string> = {
  email: "Email",
  google: "Google",
  github: "GitHub",
  discord: "Discord",
  apple: "Apple",
};

function Baris({ label, nilai }: { label: string; nilai: string }) {
  return (
    <View style={s.baris}>
      <Text style={s.labelBaris}>{label}</Text>
      <Text style={s.nilaiBaris} numberOfLines={1}>
        {nilai}
      </Text>
    </View>
  );
}

function BarisUbah({
  label,
  nilai,
  onUbah,
}: {
  label: string;
  nilai: string;
  onUbah: () => void;
}) {
  return (
    <View style={s.baris}>
      <Text style={s.labelBaris}>{label}</Text>
      <Text style={s.nilaiBaris} numberOfLines={1}>
        {nilai}
      </Text>
      <Pressable
        onPress={onUbah}
        accessibilityRole="button"
        accessibilityLabel={`Ubah ${label}`}
        hitSlop={8}
        style={s.tombolUbah}
      >
        <Text style={s.teksUbah}>Ubah</Text>
      </Pressable>
    </View>
  );
}

function BarisSakelar({
  label,
  nilai,
  onUbah,
}: {
  label: string;
  nilai: boolean;
  onUbah: (baru: boolean) => void;
}) {
  return (
    <View style={s.baris}>
      <Text style={s.labelBaris}>{label}</Text>
      <Text style={s.nilaiBaris}>{nilai ? "Aktif" : "Nonaktif"}</Text>
      <Switch
        value={nilai}
        onValueChange={onUbah}
        accessibilityLabel={label}
        trackColor={{ false: LINE, true: AQUA }}
        thumbColor={SNOW}
      />
    </View>
  );
}

function BarisUnduh({ sibuk, onUnduh }: { sibuk: boolean; onUnduh: () => void }) {
  return (
    <View style={s.baris}>
      <Text style={s.labelBaris}>Unduh data saya</Text>
      <Pressable
        onPress={onUnduh}
        disabled={sibuk}
        accessibilityRole="button"
        style={[s.tombolUbah, sibuk && { opacity: 0.6 }]}
      >
        <Text style={s.teksUbah}>{sibuk ? "Menyiapkan..." : "Unduh"}</Text>
      </Pressable>
    </View>
  );
}

function Kartu({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.judulKartu}>{judul}</Text>
      <View style={s.kartu}>{children}</View>
    </View>
  );
}

export default function Pengaturan() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, keluar } = useAuth();
  const { profil } = useProfil();
  const [formUsername, setFormUsername] = useState(false);
  const [formAI, setFormAI] = useState<boolean | null>(null);
  const [formZona, setFormZona] = useState(false);
  const [formSandi, setFormSandi] = useState(false);
  const [formHapus, setFormHapus] = useState(false);
  const [fotoSibuk, setFotoSibuk] = useState(false);
  const [formHapusFoto, setFormHapusFoto] = useState(false);
  const [unduhSibuk, setUnduhSibuk] = useState(false);

  async function unduh() {
    if (unduhSibuk) return;
    setUnduhSibuk(true);
    const h = await unduhData();
    setUnduhSibuk(false);
    if (!h.ok) Alert.alert("Unduh data", h.pesan);
  }

  const email = session?.user.email ?? "";
  const nama = profil.username || email.split("@")[0] || "Akun saya";
  const url = profil.avatarUrl?.startsWith("http") ? profil.avatarUrl : null;
  const labelZona =
    OPSI_ZONA.find((z) => z.nilai === profil.zona)?.label ?? profil.zona;

  const meta = session?.user.app_metadata as
    | { provider?: string; providers?: string[] }
    | undefined;
  const daftarMetode = Array.isArray(meta?.providers)
    ? meta.providers
    : meta?.provider
      ? [meta.provider]
      : [];
  const labelMetode = daftarMetode.length
    ? daftarMetode.map((m) => NAMA_METODE[m] ?? m).join(" + ")
    : "-";

  const bisaGantiSandi = daftarMetode.includes("email");

  async function ubahFoto() {
    if (fotoSibuk) return;
    setFotoSibuk(true);
    try {
      const h = await gantiFoto();
      if (!h) return; // dibatalkan di galeri
      if (h.ok) toast.sukses(h.pesan);
      else Alert.alert("Foto belum tersimpan", h.pesan);
    } finally {
      setFotoSibuk(false);
    }
  }

  function hapusFoto() {
    if (!fotoSibuk) setFormHapusFoto(true);
  }

  function kembali() {
    if (router.canGoBack()) router.back();
    else router.replace("/" as never);
  }

  return (
    <View style={[s.layar, { paddingTop: insets.top }]}>
      {/* Header: tombol kembali bulat + judul di tengah */}
      <View style={s.header}>
        <Pressable
          onPress={kembali}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          style={s.tombolKembali}
          hitSlop={8}
        >
          <Svg
            width={18}
            height={18}
            viewBox="0 0 24 24"
            fill="none"
            stroke={SNOW}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="m15 18-6-6 6-6" />
          </Svg>
        </Pressable>
        <Text style={s.judulHeader}>Pengaturan</Text>
      </View>

      <ScrollView
        contentContainerStyle={[s.isi, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Kartu profil */}
        <View style={s.kartuProfil}>
          <Avatar url={url} inisial={nama.charAt(0).toUpperCase()} ukuran={56} />
          <View style={{ flex: 1 }}>
            <Text style={s.namaProfil} numberOfLines={1}>
              {nama}
            </Text>
            <Text style={s.emailProfil} numberOfLines={1}>
              {email}
            </Text>
          </View>
        </View>

        <View style={s.barisFoto}>
          <Pressable
            onPress={ubahFoto}
            disabled={fotoSibuk}
            accessibilityRole="button"
            style={({ pressed }) => [
              s.tombolUbah,
              (pressed || fotoSibuk) && { opacity: 0.6 },
            ]}
          >
            <Text style={s.teksUbah}>
              {fotoSibuk ? "Memproses..." : "Ganti foto"}
            </Text>
          </Pressable>
          {url ? (
            <Pressable
              onPress={hapusFoto}
              disabled={fotoSibuk}
              accessibilityRole="button"
              style={({ pressed }) => [
                s.tombolUbah,
                (pressed || fotoSibuk) && { opacity: 0.6 },
              ]}
            >
              <Text style={s.teksUbah}>Hapus foto</Text>
            </Pressable>
          ) : null}
        </View>

        <Kartu judul="Akun">
          <BarisUbah
            label="Username"
            nilai={profil.username || "Belum diatur"}
            onUbah={() => setFormUsername(true)}
          />
          <View style={s.garis} />
          <Baris label="Email" nilai={email || "-"} />
          <View style={s.garis} />
          <Baris label="Masuk via" nilai={labelMetode} />
          <View style={s.garis} />
          {bisaGantiSandi ? (
            <BarisUbah
              label="Kata sandi"
              nilai="••••••••"
              onUbah={() => setFormSandi(true)}
            />
          ) : (
            <Baris label="Kata sandi" nilai="Dikelola Google" />
          )}
        </Kartu>

        <Kartu judul="Preferensi">
          <BarisSakelar
            label="Fitur AI"
            nilai={profil.aiAktif}
            onUbah={(baru) => setFormAI(baru)}
          />
          <View style={s.garis} />
          <BarisUbah
            label="Zona waktu"
            nilai={labelZona}
            onUbah={() => setFormZona(true)}
          />
          <View style={s.garis} />
          <Baris label="Bahasa" nilai="Indonesia" />
        </Kartu>

        <KartuPenggunaan />

        <KartuPerangkat zona={profil.zona} />

        <Kartu judul="Data">
          <BarisUnduh sibuk={unduhSibuk} onUnduh={unduh} />
        </Kartu>

        <Kartu judul="Bantuan">
          <View style={s.baris}>
            <Text style={s.labelBaris}>Lapor bug</Text>
            <Pressable
              onPress={() => router.push("/lapor-bug" as never)}
              accessibilityRole="button"
              style={s.tombolUbah}
            >
              <Text style={s.teksUbah}>Buka</Text>
            </Pressable>
          </View>
        </Kartu>

        <Pressable onPress={keluar} style={s.tombolKeluar}>
          <Text style={s.teksKeluar}>Keluar</Text>
        </Pressable>

        <View style={s.kartuBahaya}>
          <Text style={s.judulBahaya}>Hapus akun</Text>
          <Text style={s.catatan}>
            Menghapus akunmu beserta semua tugas, acara, foto profil, dan
            pengaturan secara permanen. Tindakan ini tidak bisa dibatalkan.
          </Text>
          <Pressable
            onPress={() => setFormHapus(true)}
            accessibilityRole="button"
            style={({ pressed }) => [s.tombolHapus, pressed && { opacity: 0.8 }]}
          >
            <Text style={s.teksHapus}>Hapus akun saya</Text>
          </Pressable>
        </View>
      </ScrollView>

      {formUsername && session ? (
        <FormUsername
          idUser={session.user.id}
          usernameAwal={profil.username ?? ""}
          onTutup={() => setFormUsername(false)}
          onSelesai={(pesan) => {
            setFormUsername(false);
            toast.sukses(pesan);
          }}
        />
      ) : null}
      {formAI !== null && session ? (
        <FormAI
          idUser={session.user.id}
          aktif={formAI}
          onTutup={() => setFormAI(null)}
          onSelesai={(pesan) => {
            setFormAI(null);
            toast.sukses(pesan);
          }}
        />
      ) : null}
      {formZona && session ? (
        <FormZona
          idUser={session.user.id}
          zonaAwal={profil.zona}
          onTutup={() => setFormZona(false)}
          onSelesai={(pesan) => {
            setFormZona(false);
            toast.sukses(pesan);
          }}
        />
      ) : null}
      {formHapusFoto ? (
        <LembarForm
          judul="Hapus foto profil?"
          labelSimpan="Ya, hapus"
          onSimpan={hapusFotoSaya}
          onTutup={() => setFormHapusFoto(false)}
          onSelesai={(pesan) => {
            setFormHapusFoto(false);
            toast.sukses(pesan);
          }}
        >
          <Text style={s.catatan}>
            Foto profilmu akan dihapus dan diganti inisial.
          </Text>
        </LembarForm>
      ) : null}
      {formHapus ? (
        <FormHapusAkun
          onTutup={() => setFormHapus(false)}
          onSelesai={() => {
            setFormHapus(false);
            keluar();
          }}
        />
      ) : null}
      {formSandi ? (
        <FormKataSandi
          onTutup={() => setFormSandi(false)}
          onSelesai={(pesan) => {
            setFormSandi(false);
            toast.sukses(pesan);
          }}
        />
      ) : null}
      <WadahToast atas={insets.top + 8} />
    </View>
  );
}

const s = StyleSheet.create({
  layar: { flex: 1, backgroundColor: INK },
  header: {
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  tombolKembali: {
    position: "absolute",
    left: 20,
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: SURFACE,
    alignItems: "center",
    justifyContent: "center",
  },
  judulHeader: { fontSize: 16, fontWeight: "600", color: SNOW },
  isi: { paddingHorizontal: 20, paddingTop: 8, gap: 20 },
  kartuProfil: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: SURFACE,
  },
  namaProfil: { fontSize: 15, fontWeight: "600", color: SNOW },
  emailProfil: { fontSize: 12, color: MIST, marginTop: 2 },
  judulKartu: { fontSize: 13, fontWeight: "600", color: MIST, paddingHorizontal: 4 },
  kartu: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: SURFACE,
    paddingHorizontal: 16,
  },
  baris: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  labelBaris: { fontSize: 14, color: MIST },
  nilaiBaris: { flex: 1, textAlign: "right", fontSize: 14, color: SNOW },
  garis: { height: 1, backgroundColor: LINE },
  barisFoto: { flexDirection: "row", gap: 8 },
  tombolUbah: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: LINE,
  },
  teksUbah: { fontSize: 12, fontWeight: "500", color: AQUA },
  catatan: { fontSize: 12, color: MIST, lineHeight: 18, paddingHorizontal: 4 },
  tombolKeluar: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: SURFACE,
    alignItems: "center",
    justifyContent: "center",
  },
  teksKeluar: { color: MERAH, fontSize: 15, fontWeight: "600" },
  kartuBahaya: {
    gap: 10,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: SURFACE,
  },
  judulBahaya: { fontSize: 14, fontWeight: "600", color: SNOW },
  tombolHapus: {
    height: 44,
    borderRadius: 22,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
  },
  teksHapus: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
});
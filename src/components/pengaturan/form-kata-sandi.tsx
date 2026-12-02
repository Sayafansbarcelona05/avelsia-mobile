import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { gantiKataSandi } from "../../lib/profil-aksi";
import { SITUS } from "../../lib/situs";
import LembarForm, { Kolom, Pil } from "../aset/lembar-form";
import { C } from "../dashboard/panel-kartu";

const HOST_BOLEH = ["avelsia.vercel.app", "challenges.cloudflare.com"];
const PETUNJUK_AWAL =
  "Minimal 8 karakter. Makin panjang dan bervariasi, makin aman.";

// WebView hanya boleh memuat halaman Avelsia dan Cloudflare Turnstile
function bolehMuat(url: string): boolean {
  if (url === "about:blank") return true;
  const host = /^https:\/\/([^/?#:]+)/i.exec(url)?.[1]?.toLowerCase();
  return !!host && HOST_BOLEH.includes(host);
}

export default function FormKataSandi({
  onTutup,
  onSelesai,
}: {
  onTutup: () => void;
  onSelesai: (pesan: string) => void;
}) {
  const [sekarang, setSekarang] = useState("");
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");
  const [lihat, setLihat] = useState(false);
  const [captchaAktif, setCaptchaAktif] = useState(false);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [token, setToken] = useState("");
  const [galatCaptcha, setGalatCaptcha] = useState<string | null>(null);

  const panjangOk = baru.length >= 8 && baru.length <= 72;
  const cocok = baru === ulang;
  const beda = baru !== sekarang;

  const petunjuk =
    baru && !panjangOk
      ? "Kata sandi baru harus 8 sampai 72 karakter."
      : baru && sekarang && !beda
        ? "Kata sandi baru harus berbeda dari yang sekarang."
        : ulang && !cocok
          ? "Konfirmasi kata sandi belum sama."
          : PETUNJUK_AWAL;
  const adaMasalah = petunjuk !== PETUNJUK_AWAL;

  function onPesanCaptcha(e: WebViewMessageEvent) {
    try {
      const d = JSON.parse(e.nativeEvent.data) as {
        type?: string;
        token?: string;
        code?: string;
      };
      if (d.type === "token" && typeof d.token === "string") {
        setToken(d.token);
        setGalatCaptcha(null);
      } else if (d.type === "expired") {
        setToken("");
      } else if (d.type === "error") {
        setToken("");
        setGalatCaptcha(d.code ?? "unknown");
      }
    } catch {
      // pesan yang bukan dari halaman CAPTCHA diabaikan
    }
  }

  async function simpan() {
    if (sekarang.length === 0) {
      return { ok: false, pesan: "Isi kata sandi saat ini." };
    }
    if (!panjangOk) {
      return { ok: false, pesan: "Kata sandi baru harus 8 sampai 72 karakter." };
    }
    if (!beda) {
      return {
        ok: false,
        pesan: "Kata sandi baru harus berbeda dari yang sekarang.",
      };
    }
    if (!cocok) return { ok: false, pesan: "Konfirmasi kata sandi belum sama." };
    if (!token) {
      return {
        ok: false,
        pesan: "Tunggu sampai verifikasi captcha selesai, lalu coba lagi.",
      };
    }

    const h = await gantiKataSandi(sekarang, baru, token);
    // Token captcha hanya berlaku sekali: pasang widget baru
    setToken("");
    setGalatCaptcha(null);
    setCaptchaKey((k) => k + 1);
    return h;
  }

  return (
    <LembarForm
      judul="Ganti kata sandi"
      subjudul="Setelah diganti, semua perangkat lain otomatis keluar. Perangkat ini tetap masuk."
      labelSimpan="Ganti kata sandi"
      onSimpan={simpan}
      onTutup={onTutup}
      onSelesai={onSelesai}
    >
      <Kolom
        label="Kata sandi saat ini"
        value={sekarang}
        onChangeText={(v) => {
          setSekarang(v);
          setCaptchaAktif(true);
        }}
        onFocus={() => setCaptchaAktif(true)}
        secureTextEntry={!lihat}
        autoCapitalize="none"
        maxLength={128}
      />
      <Kolom
        label="Kata sandi baru"
        value={baru}
        onChangeText={setBaru}
        secureTextEntry={!lihat}
        autoCapitalize="none"
        maxLength={72}
      />
      <Kolom
        label="Ulangi kata sandi baru"
        value={ulang}
        onChangeText={setUlang}
        secureTextEntry={!lihat}
        autoCapitalize="none"
        maxLength={72}
      />

      <Text style={[s.petunjuk, adaMasalah && { color: C.snow }]}>
        {petunjuk}
      </Text>

      <View style={s.barisPil}>
        <Pil
          label="Tampilkan kata sandi"
          aktif={lihat}
          onPress={() => setLihat(!lihat)}
        />
      </View>

      {captchaAktif ? (
        <View style={s.captchaKotak}>
          <WebView
            key={captchaKey}
            source={{ uri: `${SITUS}/mobile-captcha` }}
            originWhitelist={["https://*"]}
            onMessage={onPesanCaptcha}
            onShouldStartLoadWithRequest={(req) => bolehMuat(req.url)}
            javaScriptEnabled
            domStorageEnabled
            scrollEnabled={false}
            setSupportMultipleWindows={false}
            style={s.captcha}
          />
        </View>
      ) : null}
      {galatCaptcha ? (
        <Text style={s.petunjuk}>
          Verifikasi gagal dimuat (kode: {galatCaptcha}).
        </Text>
      ) : null}
      {token ? <Text style={s.sukses}>Verifikasi selesai.</Text> : null}
    </LembarForm>
  );
}

const s = StyleSheet.create({
  petunjuk: { fontSize: 12, lineHeight: 18, color: C.mist },
  sukses: { fontSize: 12, color: "#4ADE80" },
  barisPil: { flexDirection: "row" },
  captchaKotak: {
    height: 84,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: C.ink,
  },
  captcha: { backgroundColor: C.ink },
});
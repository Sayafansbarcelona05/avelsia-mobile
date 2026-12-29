import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { useAuth } from "../../lib/auth";
import { hapusAkunSaya } from "../../lib/profil-aksi";
import { SITUS } from "../../lib/situs";
import LembarForm, { Kolom } from "../aset/lembar-form";
import { C } from "../dashboard/panel-kartu";

const HOST_BOLEH = ["avelsia.vercel.app", "challenges.cloudflare.com"];

// WebView hanya boleh memuat halaman Avelsia dan Cloudflare Turnstile
function bolehMuat(url: string): boolean {
  if (url === "about:blank") return true;
  const host = /^https:\/\/([^/?#:]+)/i.exec(url)?.[1]?.toLowerCase();
  return !!host && HOST_BOLEH.includes(host);
}

export default function FormHapusAkun({
  onTutup,
  onSelesai,
}: {
  onTutup: () => void;
  onSelesai: () => void;
}) {
  const { session } = useAuth();
  const meta = session?.user.app_metadata as
    | { provider?: string; providers?: string[] }
    | undefined;
  const pakaiSandi = (meta?.providers ?? [meta?.provider]).includes("email");

  const [teks, setTeks] = useState("");
  const [sandi, setSandi] = useState("");
  const [token, setToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);

  function onPesanCaptcha(e: WebViewMessageEvent) {
    try {
      const d = JSON.parse(e.nativeEvent.data) as { type?: string; token?: string };
      if (d.type === "token" && typeof d.token === "string") setToken(d.token);
      else if (d.type === "expired" || d.type === "error") setToken("");
    } catch {
      // pesan yang bukan dari halaman CAPTCHA diabaikan
    }
  }

  async function simpan() {
    if (teks !== "HAPUS") {
      return { ok: false, pesan: "Ketik HAPUS untuk mengonfirmasi." };
    }
    if (!pakaiSandi) return hapusAkunSaya(teks);
    if (!sandi) return { ok: false, pesan: "Isi kata sandimu untuk menghapus akun." };
    if (!token) {
      return { ok: false, pesan: "Tunggu sampai verifikasi captcha selesai, lalu coba lagi." };
    }

    const h = await hapusAkunSaya(teks, sandi, token);
    // Token captcha hanya berlaku sekali: pasang widget baru
    setToken("");
    setCaptchaKey((k) => k + 1);
    return h;
  }

  return (
    <LembarForm
      judul="Hapus akun secara permanen?"
      subjudul="Semua datamu akan hilang dan tidak bisa dikembalikan. Kalau masih perlu, unduh datamu dulu dari Pengaturan."
      labelSimpan="Ya, hapus akun"
      onSimpan={simpan}
      onTutup={onTutup}
      onSelesai={() => onSelesai()}
    >
      <Kolom
        label="Ketik HAPUS untuk melanjutkan"
        value={teks}
        onChangeText={setTeks}
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="HAPUS"
      />
      {pakaiSandi ? (
        <>
          <Kolom
            label="Kata sandi"
            value={sandi}
            onChangeText={setSandi}
            secureTextEntry
            autoCapitalize="none"
            maxLength={128}
          />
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
          {token ? <Text style={s.sukses}>Verifikasi selesai.</Text> : null}
        </>
      ) : null}
    </LembarForm>
  );
}

const s = StyleSheet.create({
  captchaKotak: { height: 84, borderRadius: 12, overflow: "hidden", backgroundColor: C.ink },
  captcha: { backgroundColor: C.ink },
  sukses: { fontSize: 12, color: "#4ADE80" },
});
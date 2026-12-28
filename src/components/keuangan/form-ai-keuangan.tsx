import { useRef, useState, type ReactNode } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
    type TextInputProps,
} from "react-native";
import {
    aktifkanAIKeuangan,
    ambilKategori,
    ambilKurs,
    drafKeuangan,
    KELAS,
    keRaw,
    rapikanAngka,
    simpanKeuangan,
    type AsetAda,
    type Draf,
    type DrafAset,
    type DrafHutang,
    type Kategori,
    type KelasAset,
    type Terbuka,
} from "../../lib/ai-keuangan";
import { hariIniLokal } from "../aset/lembar-form";
import KolomTanggal from "../aset/pemilih-tanggal";
import { C } from "../dashboard/panel-kartu";
import { toast } from "../toast";
import { LembarBawah } from "../tugas/lembar-bawah";

const CONTOH = [
  "makan siang 25 ribu",
  "pinjam 200 ribu dari Andi",
  "beli emas 2 gram 3 juta",
];

type Data = {
  draf: Draf[];
  hutang: DrafHutang[];
  terbuka: Terbuka[];
  aset: DrafAset[];
  asetAda: AsetAda[];
};

const ribuan = (n: number) => rapikanAngka(String(Math.round(n)), 0);
const angkaBulat = (t: string) => Number(t.replace(/\D/g, "").slice(0, 15));

function Tombol({
  label,
  utama,
  nonaktif,
  onPress,
}: {
  label: string;
  utama?: boolean;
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
        nonaktif && { opacity: 0.6 },
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text style={[s.teksTombol, { color: utama ? C.ink : C.snow }]}>{label}</Text>
    </Pressable>
  );
}

function Pilihan({
  label,
  nilai,
  opsi,
  onUbah,
}: {
  label: string;
  nilai: string;
  opsi: { nilai: string; label: string }[];
  onUbah: (v: string) => void;
}) {
  return (
    <View style={s.grup}>
      <Text style={s.label}>{label}</Text>
      <View style={s.deretChip}>
        {opsi.map((o) => {
          const aktif = o.nilai === nilai;
          return (
            <Pressable
              key={o.nilai}
              onPress={() => onUbah(o.nilai)}
              accessibilityRole="button"
              accessibilityState={{ selected: aktif }}
              style={[s.chip, aktif && s.chipAktif]}
            >
              <Text style={[s.teksChip, aktif && { color: C.snow, fontWeight: "600" }]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Isian({ label, ...props }: { label: string } & TextInputProps) {
  return (
    <View style={s.grup}>
      <Text style={s.label}>{label}</Text>
      <TextInput {...props} placeholderTextColor={C.mist} style={s.isian} />
    </View>
  );
}

function Kartu({
  judul,
  onBuang,
  children,
}: {
  judul: string;
  onBuang: () => void;
  children: ReactNode;
}) {
  return (
    <View style={s.kartu}>
      <View style={s.kartuAtas}>
        <Text style={s.judulKartu}>{judul}</Text>
        <Pressable onPress={onBuang} accessibilityRole="button" style={s.tombolBuang}>
          <Text style={s.teksBuang}>Buang</Text>
        </Pressable>
      </View>
      {children}
    </View>
  );
}

export default function FormAIKeuangan({
  terbuka,
  onTutup,
  onTersimpan,
}: {
  terbuka: boolean;
  onTutup: () => void;
  onTersimpan: () => void | Promise<void>;
}) {
  const [teks, setTeks] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [kategori, setKategori] = useState<Kategori[]>([]);
  const [pesan, setPesan] = useState("");
  const [perluAktif, setPerluAktif] = useState(false);
  const [proses, setProses] = useState(false);
  const tersimpan = useRef(0);

  const jumlah = data ? data.draf.length + data.hutang.length + data.aset.length : 0;
  const siap =
    !!data &&
    jumlah > 0 &&
    data.draf.every((d) => d.nominal > 0) &&
    data.hutang.every(
      (h) => h.jumlah > 0 && (h.aksi === "bayar" ? h.hutangId : h.nama.trim()),
    ) &&
    data.aset.every(
      (a) =>
        (a.asetId || a.nama.trim()) &&
        keRaw(a.kuantitas) &&
        keRaw(a.harga) &&
        (a.mata === "IDR" || a.kurs),
    );

  function reset() {
    const n = tersimpan.current;
    tersimpan.current = 0;
    setTeks("");
    setData(null);
    setPesan("");
    setPerluAktif(false);
    setProses(false);
    if (n > 0) {
      toast.sukses(`${n} catatan tersimpan`);
      Promise.resolve(onTersimpan()).catch(() => {});
    }
  }

  function tutup() {
    if (!proses) onTutup();
  }

  const ubahDraf = (id: string, isi: Partial<Draf>) =>
    setData((d) => d && { ...d, draf: d.draf.map((x) => (x.id === id ? { ...x, ...isi } : x)) });
  const ubahHutang = (id: string, isi: Partial<DrafHutang>) =>
    setData((d) => d && { ...d, hutang: d.hutang.map((x) => (x.id === id ? { ...x, ...isi } : x)) });
  const ubahAset = (id: string, isi: Partial<DrafAset>) =>
    setData((d) => d && { ...d, aset: d.aset.map((x) => (x.id === id ? { ...x, ...isi } : x)) });

  function buang(bagian: "draf" | "hutang" | "aset", id: string) {
    setData((d) => {
      if (!d) return d;
      const baru: Data = { ...d, [bagian]: d[bagian].filter((x) => x.id !== id) };
      return baru.draf.length + baru.hutang.length + baru.aset.length ? baru : null;
    });
  }

  // Kurs dikosongkan dulu supaya kurs tanggal lama tidak ikut tersimpan
  async function isiKurs(id: string, tanggal: string) {
    ubahAset(id, { kurs: "" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return;
    const kurs = await ambilKurs(tanggal);
    setData(
      (d) =>
        d && {
          ...d,
          aset: d.aset.map((x) =>
            x.id === id && x.tanggal === tanggal ? { ...x, kurs } : x,
          ),
        },
    );
  }

  async function ajukan() {
    const [h, kat] = await Promise.all([drafKeuangan(teks), ambilKategori()]);
    if (!h.ok) {
      setPerluAktif(Boolean(h.perluAktif));
      setPesan(h.perluAktif ? "" : h.pesan);
      return;
    }
    setPerluAktif(false);
    setKategori(kat);
    if (h.draf.length + h.hutang.length + h.aset.length === 0) {
      setPesan(
        "Tidak ada yang bisa dibuat. Tulis juga nominalnya, misalnya: makan di warteg 20 ribu.",
      );
      return;
    }
    setData({
      draf: h.draf,
      hutang: h.hutang,
      terbuka: h.terbuka,
      aset: h.aset,
      asetAda: h.asetAda,
    });
    setPesan(h.info);
  }

  async function prosesKalimat() {
    if (proses) return;
    setProses(true);
    setPesan("");
    if (perluAktif) {
      const a = await aktifkanAIKeuangan();
      if (!a.ok) {
        setPesan(a.pesan);
        setProses(false);
        return;
      }
    }
    await ajukan();
    setProses(false);
  }

  async function simpan() {
    if (!data || !siap || proses) return;
    setProses(true);
    setPesan("");
    const h = await simpanKeuangan(data.draf, data.hutang, data.aset);
    if (!h.ok) {
      setPesan(h.pesan);
      setProses(false);
      return;
    }
    const berhasil = new Set(h.hasil.filter((x) => x.ok).map((x) => x.id));
    tersimpan.current += berhasil.size;
    const sisa: Data = {
      ...data,
      draf: data.draf.filter((x) => !berhasil.has(x.id)),
      hutang: data.hutang.filter((x) => !berhasil.has(x.id)),
      aset: data.aset.filter((x) => !berhasil.has(x.id)),
    };
    setProses(false);
    if (sisa.draf.length + sisa.hutang.length + sisa.aset.length === 0) {
      onTutup();
      return;
    }
    setData(sisa);
    setPesan(h.hasil.find((x) => !x.ok)?.pesan ?? "Gagal menyimpan.");
  }

  return (
    <LembarBawah terbuka={terbuka} onTutup={tutup} onSelesaiTutup={reset}>
      <View style={s.kepala}>
        <Text style={s.judulForm}>Tambah dengan AI</Text>
        <Text style={s.sub}>
          {data ? "Cek dulu sebelum disimpan." : "Tulis dengan kalimat biasa."}
        </Text>
      </View>

      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={s.isi}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!data ? (
          <>
            <Text style={s.sub}>
              Kalimatmu (termasuk nama orang yang kamu sebut), tanggal hari ini,
              dan nama kategorimu dikirim ke Google Gemini. Tidak ada yang
              disimpan sebelum kamu konfirmasi.
            </Text>
            {CONTOH.map((c) => (
              <Pressable key={c} onPress={() => setTeks(c)} disabled={proses} style={s.contoh}>
                <Text style={s.teksContoh}>{c}</Text>
              </Pressable>
            ))}
            <TextInput
              value={teks}
              onChangeText={setTeks}
              maxLength={500}
              multiline
              editable={!proses}
              textAlignVertical="top"
              placeholder="Contoh: makan siang 25 ribu, bensin 30 ribu"
              placeholderTextColor={C.mist}
              style={[s.isian, { minHeight: 120 }]}
            />
          </>
        ) : (
          <>
            {data.draf.map((d) => (
              <Kartu key={d.id} judul="Transaksi" onBuang={() => buang("draf", d.id)}>
                <Pilihan
                  label="Jenis"
                  nilai={d.jenis}
                  opsi={[
                    { nilai: "expense", label: "Pengeluaran" },
                    { nilai: "income", label: "Pemasukan" },
                  ]}
                  onUbah={(v) => ubahDraf(d.id, { jenis: v as Draf["jenis"], kategoriId: "" })}
                />
                <Isian
                  label="Nominal"
                  keyboardType="number-pad"
                  value={d.nominal ? ribuan(d.nominal) : ""}
                  onChangeText={(v) => ubahDraf(d.id, { nominal: angkaBulat(v) })}
                />
                <Pilihan
                  label="Kategori"
                  nilai={d.kategoriId}
                  opsi={[
                    { nilai: "", label: "Tanpa kategori" },
                    ...kategori
                      .filter((k) => k.kind === d.jenis)
                      .map((k) => ({ nilai: k.id, label: k.name })),
                  ]}
                  onUbah={(v) => ubahDraf(d.id, { kategoriId: v })}
                />
                <KolomTanggal
                  label="Tanggal"
                  value={d.tanggal}
                  onChange={(v) => ubahDraf(d.id, { tanggal: v })}
                />
                <Isian
                  label="Catatan"
                  value={d.catatan}
                  maxLength={300}
                  onChangeText={(v) => ubahDraf(d.id, { catatan: v })}
                />
              </Kartu>
            ))}

            {data.hutang.map((d) => (
              <Kartu key={d.id} judul="Pinjaman" onBuang={() => buang("hutang", d.id)}>
                <Pilihan
                  label="Jenis"
                  nilai={d.aksi}
                  opsi={[
                    { nilai: "hutang", label: "Saya berhutang" },
                    { nilai: "piutang", label: "Saya meminjamkan" },
                    { nilai: "bayar", label: "Cicilan / pelunasan" },
                  ]}
                  onUbah={(v) =>
                    ubahHutang(d.id, { aksi: v as DrafHutang["aksi"], hutangId: "" })
                  }
                />
                <Isian
                  label="Nominal"
                  keyboardType="number-pad"
                  value={d.jumlah ? ribuan(d.jumlah) : ""}
                  onChangeText={(v) => ubahHutang(d.id, { jumlah: angkaBulat(v) })}
                />
                {d.aksi === "bayar" ? (
                  <Pilihan
                    label={data.terbuka.length ? "Pilih pinjaman" : "Tidak ada pinjaman terbuka"}
                    nilai={d.hutangId}
                    opsi={data.terbuka.map((t) => ({
                      nilai: t.id,
                      label: `${t.person} (${t.kind}, sisa ${ribuan(t.sisa)})`,
                    }))}
                    onUbah={(v) => ubahHutang(d.id, { hutangId: v })}
                  />
                ) : (
                  <Isian
                    label="Nama"
                    value={d.nama}
                    maxLength={60}
                    onChangeText={(v) => ubahHutang(d.id, { nama: v })}
                  />
                )}
                <KolomTanggal
                  label="Tanggal"
                  value={d.tanggal}
                  onChange={(v) => ubahHutang(d.id, { tanggal: v })}
                />
                <Isian
                  label="Catatan"
                  value={d.catatan}
                  maxLength={300}
                  onChangeText={(v) => ubahHutang(d.id, { catatan: v })}
                />
                {d.aksi !== "bayar" ? (
                  <>
                    {d.tempo ? (
                      <KolomTanggal
                        label="Jatuh tempo"
                        value={d.tempo}
                        onChange={(v) => ubahHutang(d.id, { tempo: v })}
                      />
                    ) : null}
                    <Pressable
                      onPress={() => ubahHutang(d.id, { tempo: d.tempo ? "" : hariIniLokal() })}
                    >
                      <Text style={s.tautan}>
                        {d.tempo ? "Hapus jatuh tempo" : "+ Jatuh tempo"}
                      </Text>
                    </Pressable>
                    <Pilihan
                      label="Saldo dompet"
                      nilai={d.lama ? "tetap" : "ubah"}
                      opsi={[
                        { nilai: "ubah", label: "Ikut berubah" },
                        { nilai: "tetap", label: "Pinjaman lama, tidak diubah" },
                      ]}
                      onUbah={(v) => ubahHutang(d.id, { lama: v === "tetap" })}
                    />
                  </>
                ) : null}
              </Kartu>
            ))}

            {data.aset.map((d) => {
              const K = KELAS[d.kelas];
              const total =
                Number(keRaw(d.kuantitas)) * K.kelipatan * Number(keRaw(d.harga));
              return (
                <Kartu key={d.id} judul="Beli aset" onBuang={() => buang("aset", d.id)}>
                  <Pilihan
                    label="Jenis aset"
                    nilai={d.kelas}
                    opsi={(Object.keys(KELAS) as KelasAset[]).map((k) => ({
                      nilai: k,
                      label: KELAS[k].label,
                    }))}
                    onUbah={(v) => {
                      const kelas = v as KelasAset;
                      const mata = KELAS[kelas].mata === "USD" ? "USD" : "IDR";
                      ubahAset(d.id, { kelas, asetId: "", mata, harga: "", kuantitas: "" });
                      if (mata === "USD") isiKurs(d.id, d.tanggal);
                    }}
                  />
                  <Pilihan
                    label="Aset"
                    nilai={d.asetId}
                    opsi={[
                      { nilai: "", label: "Aset baru" },
                      ...data.asetAda
                        .filter((a) => a.kelas === d.kelas)
                        .map((a) => ({ nilai: a.id, label: a.nama })),
                    ]}
                    onUbah={(v) => {
                      const a = data.asetAda.find((x) => x.id === v);
                      if (!a) return ubahAset(d.id, { asetId: "" });
                      const mata = a.mata as "IDR" | "USD";
                      ubahAset(d.id, {
                        asetId: a.id,
                        nama: a.nama,
                        ticker: a.ticker ?? "",
                        mata,
                        harga: mata === d.mata ? d.harga : "",
                      });
                      if (mata === "USD") isiKurs(d.id, d.tanggal);
                    }}
                  />
                  {!d.asetId ? (
                    <>
                      <Isian
                        label="Nama"
                        value={d.nama}
                        maxLength={80}
                        onChangeText={(v) => ubahAset(d.id, { nama: v })}
                      />
                      {K.pakaiTicker ? (
                        <Isian
                          label="Kode"
                          value={d.ticker}
                          maxLength={20}
                          autoCapitalize="characters"
                          onChangeText={(v) => ubahAset(d.id, { ticker: v.toUpperCase() })}
                        />
                      ) : null}
                      {K.mata === "pilih" ? (
                        <Pilihan
                          label="Mata uang"
                          nilai={d.mata}
                          opsi={[
                            { nilai: "IDR", label: "Rupiah" },
                            { nilai: "USD", label: "Dolar AS" },
                          ]}
                          onUbah={(v) => {
                            ubahAset(d.id, { mata: v as "IDR" | "USD", harga: "" });
                            if (v === "USD") isiKurs(d.id, d.tanggal);
                          }}
                        />
                      ) : null}
                    </>
                  ) : null}
                  <Isian
                    label={K.labelKuantitas}
                    keyboardType="decimal-pad"
                    value={d.kuantitas}
                    onChangeText={(v) =>
                      ubahAset(d.id, { kuantitas: rapikanAngka(v, K.desimalKuantitas) })
                    }
                  />
                  <Isian
                    label={`${K.labelHarga} (${d.mata}), desimal pakai koma`}
                    keyboardType="decimal-pad"
                    value={d.harga}
                    onChangeText={(v) =>
                      ubahAset(d.id, { harga: rapikanAngka(v, K.desimalHarga) })
                    }
                  />
                  {d.mata === "USD" ? (
                    <Isian
                      label="Kurs USD ke IDR"
                      keyboardType="decimal-pad"
                      value={d.kurs}
                      onChangeText={(v) => ubahAset(d.id, { kurs: rapikanAngka(v, 4) })}
                    />
                  ) : null}
                  <KolomTanggal
                    label="Tanggal"
                    value={d.tanggal}
                    onChange={(v) => {
                      ubahAset(d.id, { tanggal: v });
                      if (d.mata === "USD") isiKurs(d.id, v);
                    }}
                  />
                  <Text style={s.sub}>
                    Total: {rapikanAngka(String(Math.round(total * 100) / 100).replace(".", ","), 2)}{" "}
                    {d.mata}
                  </Text>
                </Kartu>
              );
            })}
          </>
        )}

        {perluAktif ? <Text style={s.galat}>Fitur AI belum aktif.</Text> : null}
        {pesan ? (
          <Text accessibilityRole="alert" style={s.galat}>
            {pesan}
          </Text>
        ) : null}
      </ScrollView>

      <View style={s.kaki}>
        <Tombol
          label={data ? "Ubah kalimat" : "Batal"}
          nonaktif={proses}
          onPress={() => {
            if (!data) return tutup();
            setData(null);
            setPesan("");
          }}
        />
        <Tombol
          label={
            proses
              ? "Memproses..."
              : data
                ? `Simpan ${jumlah} catatan`
                : perluAktif
                  ? "Aktifkan AI"
                  : "Proses"
          }
          utama
          nonaktif={proses || (data ? !siap : teks.trim().length < 3)}
          onPress={data ? simpan : prosesKalimat}
        />
      </View>
    </LembarBawah>
  );
}

const s = StyleSheet.create({
  kepala: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  judulForm: { fontSize: 18, fontWeight: "600", color: C.snow },
  sub: { fontSize: 13, lineHeight: 19, color: C.mist },
  isi: { padding: 20, gap: 14 },
  contoh: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  teksContoh: { fontSize: 13, color: C.snow },
  kartu: {
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.baris,
  },
  kartuAtas: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  judulKartu: { fontSize: 14, fontWeight: "600", color: C.aqua },
  tombolBuang: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  teksBuang: { fontSize: 12, fontWeight: "500", color: C.snow },
  grup: { gap: 6 },
  label: { fontSize: 12, color: C.mist },
  deretChip: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipAktif: { backgroundColor: C.brand, borderColor: C.brand },
  teksChip: { fontSize: 12, color: C.mist },
  isian: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(8,11,22,0.6)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: C.snow,
  },
  tautan: { fontSize: 12, fontWeight: "600", color: C.lilac },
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
  },
  tombolUtama: { backgroundColor: C.aqua },
  tombolGaris: { borderWidth: 1, borderColor: C.line },
  teksTombol: { fontSize: 14, fontWeight: "600" },
});
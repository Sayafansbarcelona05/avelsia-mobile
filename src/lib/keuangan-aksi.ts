import { supabase } from "./supabase";

export type HasilKeuangan = { ok: boolean; pesan: string };

export type JenisTransaksi = "expense" | "income" | "tabungan" | "tarik";

export type MasukanTransaksi = {
  jenis: JenisTransaksi;
  nominal: number;
  tanggal: string; // YYYY-MM-DD
  kategoriId: string; // "" = tanpa kategori
  catatan: string;
  tujuanId: string; // "" = tanpa tujuan
  tujuanBaru: string; // nama tujuan baru ("" = tidak membuat)
  targetBaru: number | null;
};

const NOMINAL_MAKS = 99_999_999_999;

function tanggalValid(t: string) {
  const cek = new Date(`${t}T00:00:00Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(t) &&
    !Number.isNaN(cek.getTime()) &&
    cek.toISOString().slice(0, 10) === t
  );
}

// Pesan database berawalan "KEUANGAN: " aman ditampilkan ke pengguna
function pesanDb(error: { message?: string } | null, cadangan: string) {
  const m = error?.message ?? "";
  if (!m.startsWith("KEUANGAN: ")) return cadangan;
  const isi = m.slice("KEUANGAN: ".length);
  return isi.charAt(0).toUpperCase() + isi.slice(1) + ".";
}

async function akunDompetDanTabungan(userId: string) {
  const ambil = async () => {
    const { data } = await supabase
      .from("accounts")
      .select("id, name, kind")
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("created_at");
    return data ?? [];
  };

  let akun = await ambil();
  let tabungan = akun.find((a) => a.kind === "savings");
  const dompet = akun.find((a) => a.kind !== "savings");

  // Belum ada akun tabungan: buatkan otomatis (indeks unik mencegah ganda)
  if (!tabungan) {
    await supabase.from("accounts").insert({
      user_id: userId,
      name: "Tabungan",
      kind: "savings",
      opening_balance: 0,
    });
    akun = await ambil();
    tabungan = akun.find((a) => a.kind === "savings");
  }

  return { dompet, tabungan };
}

type HasilTujuan = { ok: true; id: string | null } | { ok: false; pesan: string };

// Buat tujuan baru (jika ada nama), pakai yang ada, atau tanpa tujuan
async function tentukanTujuan(
  userId: string,
  tujuanId: string,
  namaBaru: string,
  targetBaru: number | null
): Promise<HasilTujuan> {
  if (namaBaru) {
    const nama = namaBaru.trim();
    if (nama.length < 1 || nama.length > 60) {
      return { ok: false, pesan: "Nama tujuan harus 1 sampai 60 karakter." };
    }
    if (targetBaru !== null && (targetBaru <= 0 || targetBaru > NOMINAL_MAKS)) {
      return { ok: false, pesan: "Target tabungan harus lebih dari 0." };
    }

    const { data, error } = await supabase
      .from("savings_goals")
      .insert({ user_id: userId, title: nama, target_amount: targetBaru })
      .select("id")
      .single();

    if (error || !data) {
      if (error?.code === "23505") {
        return { ok: false, pesan: "Tujuan dengan nama itu sudah ada." };
      }
      return { ok: false, pesan: "Tujuan baru gagal dibuat." };
    }
    return { ok: true, id: data.id };
  }

  if (!tujuanId) return { ok: true, id: null };

  const { data } = await supabase
    .from("savings_goals")
    .select("id")
    .eq("id", tujuanId)
    .eq("user_id", userId)
    .is("archived_at", null)
    .maybeSingle();
  if (!data) return { ok: false, pesan: "Tujuan tabungan tidak ditemukan." };
  return { ok: true, id: data.id };
}

export async function buatTransaksi(
  userId: string,
  n: MasukanTransaksi
): Promise<HasilKeuangan> {
  if (!userId) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };
  if (!n.tanggal || !tanggalValid(n.tanggal)) {
    return { ok: false, pesan: "Tanggal tidak valid." };
  }
  if (!n.nominal || n.nominal <= 0 || n.nominal > NOMINAL_MAKS) {
    return { ok: false, pesan: "Nominal harus lebih dari 0." };
  }

  const { dompet, tabungan } = await akunDompetDanTabungan(userId);
  if (!dompet) {
    return { ok: false, pesan: "Akun dompet belum siap. Coba muat ulang halaman." };
  }

  if (n.jenis === "tabungan" || n.jenis === "tarik") {
    if (!tabungan) {
      return { ok: false, pesan: "Gagal menyiapkan akun tabungan. Coba lagi." };
    }
    const masuk = n.jenis === "tabungan";
    const tujuan = await tentukanTujuan(
      userId,
      n.tujuanId,
      masuk ? n.tujuanBaru : "",
      masuk ? n.targetBaru : null
    );
    if (!tujuan.ok) return { ok: false, pesan: tujuan.pesan };

    const { error } = await supabase.from("transactions").insert({
      type: "transfer",
      amount: n.nominal,
      occurred_on: n.tanggal,
      account_id: masuk ? dompet.id : tabungan.id,
      to_account_id: masuk ? tabungan.id : dompet.id,
      category_id: null,
      savings_goal_id: tujuan.id,
      note: n.catatan.slice(0, 300) || (masuk ? "Masuk ke tabungan" : "Tarik dari tabungan"),
      source: "manual",
    });
    if (error) {
      return {
        ok: false,
        pesan: pesanDb(
          error,
          masuk ? "Gagal menyimpan ke tabungan." : "Gagal menarik tabungan."
        ),
      };
    }
  } else {
    if (n.kategoriId) {
      const { data: cekKat } = await supabase
        .from("categories")
        .select("id")
        .eq("id", n.kategoriId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!cekKat) return { ok: false, pesan: "Kategori tidak ditemukan." };
    }

    const { error } = await supabase.from("transactions").insert({
      type: n.jenis,
      amount: n.nominal,
      occurred_on: n.tanggal,
      account_id: dompet.id,
      to_account_id: null,
      category_id: n.kategoriId || null,
      note: n.catatan.slice(0, 300) || null,
      source: "manual",
    });
    if (error) {
      return { ok: false, pesan: pesanDb(error, "Transaksi gagal disimpan. Coba lagi.") };
    }
  }

  return {
    ok: true,
    pesan:
      n.jenis === "tabungan"
        ? "Berhasil disisihkan ke tabungan."
        : n.jenis === "tarik"
          ? "Tabungan berhasil ditarik ke dompet."
          : "Transaksi tersimpan.",
  };
}

// Transaksi yang sedang diubah (mode edit)
export type EditTransaksi = {
  id: string;
  type: string; // income | expense | transfer
  arah: "setor" | "tarik" | null;
  amount: number;
  occurred_on: string; // YYYY-MM-DD
  note: string | null;
  category_id: string | null;
  savings_goal_id: string | null;
};

export type MasukanUbah = {
  id: string;
  nominal: number;
  tanggal: string;
  kategoriId: string;
  catatan: string;
  tujuanId: string;
};

export async function ubahTransaksi(
  userId: string,
  n: MasukanUbah
): Promise<HasilKeuangan> {
  if (!userId) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };
  if (!n.id) return { ok: false, pesan: "Transaksi tidak ditemukan." };
  if (!n.tanggal || !tanggalValid(n.tanggal)) {
    return { ok: false, pesan: "Tanggal tidak valid." };
  }
  if (!n.nominal || n.nominal <= 0 || n.nominal > NOMINAL_MAKS) {
    return { ok: false, pesan: "Nominal harus lebih dari 0." };
  }

  // Jenis transaksi tidak bisa diubah: ambil dari data yang tersimpan
  const { data: lama } = await supabase
    .from("transactions")
    .select("id, type, savings_goal_id")
    .eq("id", n.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (!lama) return { ok: false, pesan: "Transaksi tidak ditemukan." };

  const perubahan: Record<string, string | number | null> = {
    amount: n.nominal,
    occurred_on: n.tanggal,
    note: n.catatan.slice(0, 300) || null,
  };

  if (lama.type === "income" || lama.type === "expense") {
    perubahan.category_id = n.kategoriId || null;
  } else if (lama.type === "transfer") {
    if (n.tujuanId && n.tujuanId === lama.savings_goal_id) {
      // Tujuan tidak berubah (termasuk kalau tujuannya sudah diarsipkan)
      perubahan.savings_goal_id = n.tujuanId;
    } else {
      const tujuan = await tentukanTujuan(userId, n.tujuanId, "", null);
      if (!tujuan.ok) return { ok: false, pesan: tujuan.pesan };
      perubahan.savings_goal_id = tujuan.id;
    }
  } else {
    return {
      ok: false,
      pesan: "Jenis transaksi ini tidak bisa diubah dari daftar.",
    };
  }

  const { data, error } = await supabase
    .from("transactions")
    .update(perubahan)
    .eq("id", n.id)
    .eq("user_id", userId)
    .select("id");

  if (error || !data?.length) {
    return { ok: false, pesan: pesanDb(error, "Transaksi gagal diubah.") };
  }
  return { ok: true, pesan: "Perubahan tersimpan." };
}

export async function hapusTransaksi(
  userId: string,
  id: string
): Promise<HasilKeuangan> {
  if (!userId) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };

  // Transaksi beli/jual aset terhubung ke riwayat investasi, jangan dihapus dari sini
  const { data: cek } = await supabase
    .from("transactions")
    .select("type")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (cek?.type === "debt_in" || cek?.type === "debt_out") {
    return {
      ok: false,
      pesan: "Transaksi hutang/piutang hanya bisa diubah dari menu Hutang.",
    };
  }
  if (cek?.type === "invest_buy" || cek?.type === "invest_sell") {
    return {
      ok: false,
      pesan: "Transaksi investasi tidak bisa dihapus dari daftar ini.",
    };
  }

  const { data, error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error || !data?.length) {
    return { ok: false, pesan: pesanDb(error, "Transaksi gagal dihapus.") };
  }
  return { ok: true, pesan: "Transaksi dihapus." };
}

export async function simpanAnggaran(
  userId: string,
  bulan: string, // "YYYY-MM-01"
  batas: number
): Promise<HasilKeuangan> {
  if (!userId) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };
  if (!bulan || !tanggalValid(bulan)) {
    return { ok: false, pesan: "Bulan tidak valid." };
  }
  if (!batas || batas <= 0 || batas > NOMINAL_MAKS) {
    return { ok: false, pesan: "Batas anggaran harus lebih dari 0." };
  }

  const { error } = await supabase
    .from("budgets")
    .upsert(
      { user_id: userId, month: bulan, limit_amount: batas },
      { onConflict: "user_id,month" }
    );

  if (error) {
    return { ok: false, pesan: "Anggaran gagal disimpan. Coba lagi." };
  }
  return { ok: true, pesan: "Anggaran tersimpan." };
}

export async function arsipkanTujuan(
  userId: string,
  id: string
): Promise<HasilKeuangan> {
  if (!userId) return { ok: false, pesan: "Sesi berakhir. Silakan masuk lagi." };

  const { data, error } = await supabase
    .from("savings_goals")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .is("archived_at", null)
    .select("id");

  if (error || !data?.length) {
    return { ok: false, pesan: pesanDb(error, "Tujuan gagal diarsipkan.") };
  }
  return { ok: true, pesan: "Tujuan diarsipkan." };
}
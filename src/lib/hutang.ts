import { useCallback, useState } from "react";
import { useAuth } from "./auth";
import { supabase } from "./supabase";
import { rentangHariIni } from "./waktu";

export type JenisHutang = "hutang" | "piutang";
export type Cicilan = { id: string; jumlah: number; tanggal: string; catatan: string };
export type CatatanHutang = {
  id: string;
  jenis: JenisHutang;
  nama: string;
  jumlah: number;
  sisa: number;
  tanggal: string;
  tempo: string;
  catatan: string;
  lama: boolean;
  bayar: Cicilan[];
};
export type DataHutang = {
  daftar: CatatanHutang[];
  hariIni: string;
  mataUang: string;
};

export function useHutang() {
  const { session } = useAuth();
  const idUser = session?.user.id;
  const [data, setData] = useState<DataHutang | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState(false);

  const muat = useCallback(async () => {
    if (!idUser) return;
    try {
      const [prefs, hutang, cicilan] = await Promise.all([
        supabase
          .from("user_preferences")
          .select("timezone, base_currency")
          .eq("user_id", idUser)
          .maybeSingle(),
        supabase
          .from("debts")
          .select("id, kind, person, amount, borrowed_on, due_on, note, is_old")
          .eq("user_id", idUser)
          .order("borrowed_on", { ascending: false }),
        supabase
          .from("debt_payments")
          .select("id, debt_id, amount, paid_on, note")
          .eq("user_id", idUser)
          .order("paid_on", { ascending: false }),
      ]);
      if (hutang.error || cicilan.error) {
        setGalat(true);
        return;
      }

      const daftar: CatatanHutang[] = (hutang.data ?? []).map((d) => {
        const bayar = (cicilan.data ?? [])
          .filter((c) => c.debt_id === d.id)
          .map((c) => ({
            id: String(c.id),
            jumlah: Number(c.amount),
            tanggal: String(c.paid_on),
            catatan: c.note ?? "",
          }));
        const jumlah = Number(d.amount);
        const dibayar =
          bayar.reduce((n, b) => n + Math.round(b.jumlah * 100), 0) / 100;
        return {
          id: String(d.id),
          jenis: d.kind as JenisHutang,
          nama: String(d.person),
          jumlah,
          sisa: Math.round((jumlah - dibayar) * 100) / 100,
          tanggal: String(d.borrowed_on),
          tempo: d.due_on ?? "",
          catatan: d.note ?? "",
          lama: Boolean(d.is_old),
          bayar,
        };
      });

      setData({
        daftar,
        hariIni: rentangHariIni(prefs.data?.timezone ?? "Asia/Jakarta").hariIni,
        mataUang: prefs.data?.base_currency ?? "IDR",
      });
      setGalat(false);
    } catch {
      setGalat(true);
    } finally {
      setMemuat(false);
    }
  }, [idUser]);

  return { data, memuat, galat, muat };
}
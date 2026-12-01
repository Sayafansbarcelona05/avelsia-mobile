import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { buatFormatUang } from "./format";

// Kunci sama dengan sebelumnya, jadi pilihan yang sudah tersimpan tetap terbaca
const KUNCI_PRIVASI = "keuangan-sembunyi";

let nilai = false;
let sudahDimuat = false;
const pendengar = new Set<() => void>();

function umumkan() {
  pendengar.forEach((f) => f());
}

function langganan(f: () => void) {
  pendengar.add(f);
  return () => {
    pendengar.delete(f);
  };
}

function muatAwal() {
  if (sudahDimuat) return;
  sudahDimuat = true;
  AsyncStorage.getItem(KUNCI_PRIVASI)
    .then((v) => {
      nilai = v === "1";
      umumkan();
    })
    .catch(() => {});
}

// Mode privasi: tersimpan di HP (di web tersimpan di kuki), dipakai bersama
// oleh Keuangan, Aset, dan layar lain
export function usePrivasi() {
  const sembunyi = useSyncExternalStore(
    langganan,
    () => nilai,
    () => false
  );

  useEffect(() => {
    muatAwal();
  }, []);

  const ganti = useCallback(() => {
    nilai = !nilai;
    umumkan();
    AsyncStorage.setItem(KUNCI_PRIVASI, nilai ? "1" : "0").catch(() => {});
  }, []);

  return { sembunyi, ganti };
}

const formatRp = buatFormatUang("IDR");
const TOPENG_RP = "Rp ••••••••";

// Pemformat rupiah yang otomatis menutup angka saat mode privasi aktif
export function useUangIdr() {
  const { sembunyi } = usePrivasi();
  return useCallback(
    (n: number) => (sembunyi ? TOPENG_RP : formatRp(n)),
    [sembunyi]
  );
}
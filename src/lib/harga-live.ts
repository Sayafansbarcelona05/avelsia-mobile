import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState } from "react-native";
import { supabase } from "./supabase";

// Paling sering sekali per jeda ini data dimuat ulang, walau kabar harga datang beruntun
const JEDA_MS = 3000;

export function useHargaLive(muat: () => void) {
  const [live, setLive] = useState(false);
  const [, setDetak] = useState(0);

  // Hanya tersambung selama layar ini terbuka
  useFocusEffect(
    useCallback(() => {
      let selesai = false;
      let channel: ReturnType<typeof supabase.channel> | null = null;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let terakhirSegar = 0;

      const segarkan = () => {
        // App di latar belakang: dimuat lagi saat dibuka
        if (AppState.currentState !== "active") return;
        const sisa = JEDA_MS - (Date.now() - terakhirSegar);
        if (sisa <= 0) {
          terakhirSegar = Date.now();
          muat();
          return;
        }
        if (timer) return;
        timer = setTimeout(() => {
          timer = null;
          segarkan();
        }, sisa);
      };

      const langganan = AppState.addEventListener("change", (status) => {
        if (status === "active") segarkan();
      });

      // Supaya "X menit lalu" ikut bergerak
      const detak = setInterval(() => setDetak((n) => n + 1), 30_000);

      (async () => {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (selesai) return;
        if (session?.access_token) {
          supabase.realtime.setAuth(session.access_token);
        }

        channel = supabase
          .channel(`harga-aset-hp-${Date.now()}`)
          .on(
            "postgres_changes",
            { event: "UPDATE", schema: "public", table: "investment_assets" },
            segarkan,
          )
          .subscribe((status) => {
            if (!selesai) setLive(status === "SUBSCRIBED");
          });
      })();

      return () => {
        selesai = true;
        setLive(false);
        langganan.remove();
        clearInterval(detak);
        if (timer) clearTimeout(timer);
        if (channel) supabase.removeChannel(channel);
      };
    }, [muat]),
  );

  return live;
}
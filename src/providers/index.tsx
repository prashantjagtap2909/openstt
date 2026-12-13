"use client";

import * as React from "react";
import { useSttStore } from "@/store/sttStore";

export function Providers({ children }: { children: React.ReactNode }) {
  const theme = useSttStore((s) => s.settings.theme);
  const hydrated = useSttStore((s) => s.hydrated);
  const setHydrated = useSttStore((s) => s.setHydrated);

  React.useEffect(() => {
    if (!hydrated) setHydrated();
  }, [hydrated, setHydrated]);

  React.useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
    };
    apply();
    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [theme, hydrated]);

  return <>{children}</>;
}

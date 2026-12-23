"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Moon, Sun } from "lucide-react";
import { useLocalPreference } from "@/lib/local-preference";

export function ThemeToggle() {
  const t = useTranslations("Theme");
  const [theme, setTheme] = useLocalPreference("theme");
  const dark = theme === "dark";

  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <button
      type="button"
      aria-label={dark ? t("light") : t("dark")}
      title={dark ? t("light") : t("dark")}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700"
    >
      {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </button>
  );
}

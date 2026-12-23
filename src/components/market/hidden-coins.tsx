"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useLocalPreference } from "@/lib/local-preference";

export function useHiddenCoins() {
  const [stored, setStored] = useLocalPreference("hidden-coins");
  const hidden = useMemo(() => new Set(stored.split(",").filter(Boolean)), [stored]);

  return {
    hidden,
    isHidden: (pair: string) => hidden.has(pair.split("-")[0]),
    hide: (pair: string) =>
      setStored([...new Set([...hidden, pair.split("-")[0]])].join(",")),
    show: (coin: string) =>
      setStored([...hidden].filter((item) => item !== coin).join(",")),
    clear: () => setStored(""),
  };
}

export function HideCoinButton({ pair }: { pair: string }) {
  const t = useTranslations("Blacklist");
  const { hide } = useHiddenCoins();
  const label = t("hide", { coin: pair.split("-")[0] });

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => hide(pair)}
      className="ml-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"
    >
      ✕
    </button>
  );
}

export function HiddenCoinsBar() {
  const t = useTranslations("Blacklist");
  const { hidden, show, clear } = useHiddenCoins();
  if (hidden.size === 0) return null;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
      <span>{t("hidden")}</span>
      {[...hidden].map((coin) => (
        <button
          key={coin}
          type="button"
          title={t("show", { coin })}
          onClick={() => show(coin)}
          className="cursor-pointer rounded-full border border-zinc-200 px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-50"
        >
          {coin} ✕
        </button>
      ))}
      <button type="button" onClick={clear} className="cursor-pointer underline">
        {t("clear")}
      </button>
    </div>
  );
}

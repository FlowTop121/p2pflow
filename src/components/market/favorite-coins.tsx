"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Star } from "lucide-react";
import { useLocalPreference } from "@/lib/local-preference";

export function useFavoriteCoins() {
  const [stored, setStored] = useLocalPreference("favorite-coins");
  const favorites = useMemo(() => new Set(stored.split(",").filter(Boolean)), [stored]);

  return {
    favorites,
    toggle: (coin: string) =>
      setStored(
        (favorites.has(coin)
          ? [...favorites].filter((item) => item !== coin)
          : [...favorites, coin]
        ).join(","),
      ),
  };
}

/** Moves favorite coins to the top and keeps the order inside both groups. */
export function favoritesFirst<T extends { pair: string }>(rows: T[], favorites: Set<string>): T[] {
  const starred = (row: T) => Number(favorites.has(row.pair.split("-")[0]));
  return [...rows].sort((a, b) => starred(b) - starred(a));
}

export function FavoriteButton({ pair }: { pair: string }) {
  const t = useTranslations("Favorites");
  const { favorites, toggle } = useFavoriteCoins();
  const coin = pair.split("-")[0];
  const active = favorites.has(coin);
  const label = t(active ? "remove" : "add", { coin });

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={() => toggle(coin)}
      className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-zinc-100 ${
        active ? "text-amber-400" : "text-zinc-400"
      }`}
    >
      <Star size={16} aria-hidden fill={active ? "currentColor" : "none"} />
    </button>
  );
}

"use client";

import { useTranslations } from "next-intl";
import { useLocalPreference } from "@/lib/local-preference";

const KEY = "calc-amount";

export function useCalculatorAmount(): number {
  const [stored] = useLocalPreference(KEY);
  return Number(stored);
}

export function CalculatorInput() {
  const t = useTranslations("Calculator");
  const [amount, setAmount] = useLocalPreference(KEY);

  return (
    <label className="flex items-center gap-2">
      {t("amount")}
      <input
        type="text"
        inputMode="numeric"
        value={amount}
        placeholder="1000"
        onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 8))}
        className="h-8 w-28 rounded-lg border border-zinc-200 bg-white px-2 text-sm text-zinc-900 tabular-nums"
      />
    </label>
  );
}

/** Estimate for the user's own amount: the percent is applied linearly. */
export function CalculatedProfit({ pct, available }: { pct: number; available: number }) {
  const t = useTranslations("Calculator");
  const [stored] = useLocalPreference(KEY);
  const amount = Number(stored);
  if (!amount) return null;

  const profit = (amount * pct) / 100;

  return (
    <span className="mt-1 block text-xs font-normal text-zinc-500">
      <span className="block">
        {t("yours", { amount })}{" "}
        <b className={profit >= 0 ? "text-(--color-green)" : "text-(--color-red)"}>
          ≈ ${profit.toFixed(2)}
        </b>
      </span>
      {amount > available ? (
        <span className="block text-amber-700">
          {t("thin", { available: Math.round(available) })}
        </span>
      ) : null}
    </span>
  );
}

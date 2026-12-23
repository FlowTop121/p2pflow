"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  LocaleSwitcher,
  toolbarSelectClassName,
} from "@/components/locale-switcher";
import { MarketTabs } from "@/components/market/market-tabs";
import type { FuturesLeg, FuturesResponse, FuturesRow } from "@/types/futures";

const REFRESH_SECONDS = [0, 5, 10, 15, 30] as const;
const SORT_KEYS = ["profitPct", "spreadPct", "fundingNextPct", "lifetimeMs"] as const;
type SortKey = (typeof SORT_KEYS)[number];

const controlClass =
  "h-9 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 shadow-sm";
const th =
  "border-b border-zinc-200 bg-zinc-50 px-3 py-3.5 text-center text-[13px] font-semibold text-zinc-600";
const td =
  "border-b border-zinc-100 px-3 py-3 text-center align-middle text-sm tabular-nums text-zinc-800";

function formatPrice(value: number): string {
  return value < 0.01 ? value.toFixed(8) : value.toFixed(4);
}

function signed(value: number, digits: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

function tone(value: number): string {
  return value >= 0 ? "text-(--color-green)" : "text-(--color-red)";
}

export function FuturesTableClient() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("Futures");
  const tm = useTranslations("Market");

  const [rows, setRows] = useState<FuturesRow[]>([]);
  const [updatedAt, setUpdatedAt] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("profitPct");
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshSeconds, setRefreshSeconds] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch("/api/market/futures", {
          signal: controller.signal,
        });
        if (response.status === 401) return router.push("/login");
        if (response.status === 403) return router.push("/waiting-access");
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as FuturesResponse;
        setRows(data.rows);
        setUpdatedAt(data.updatedAt);
        setNow(Date.parse(data.updatedAt));
        setError(data.error ?? "");
      } catch (caught) {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught.message : "error");
      }
      setLoading(false);
    }

    load();
    return () => controller.abort();
  }, [refreshKey, router]);

  useEffect(() => {
    if (refreshSeconds <= 0) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setRefreshKey((key) => key + 1);
      }
    }, refreshSeconds * 1000);
    return () => window.clearInterval(id);
  }, [refreshSeconds]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows
      .filter((row) =>
        `${row.pair} ${row.long.exchange} ${row.short.exchange}`
          .toLowerCase()
          .includes(query),
      )
      .sort((a, b) => (b[sortBy] ?? -Infinity) - (a[sortBy] ?? -Infinity));
  }, [rows, search, sortBy]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function lifetime(ms: number): string {
    const total = Math.floor(ms / 1000);
    return tm("lifetime", {
      minutes: Math.floor(total / 60),
      seconds: total % 60,
    });
  }

  function leg(side: FuturesLeg) {
    const name = side.exchange.toUpperCase();
    return (
      <div>
        {side.url ? (
          <a href={side.url} target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-2 hover:underline">
            {name}
          </a>
        ) : (
          <span className="font-medium">{name}</span>
        )}
        <div className="text-xs text-zinc-500">{formatPrice(side.price)}</div>
        {side.fundingRatePct != null ? (
          <div className="text-[11px] text-zinc-400">
            {signed(side.fundingRatePct, 4)}
            {side.fundingIntervalHours ? ` / ${side.fundingIntervalHours}h` : ""}
          </div>
        ) : null}
      </div>
    );
  }

  function funding(row: FuturesRow) {
    if (row.fundingNextPct == null) return "—";
    const minutes = row.fundingNextTsMs
      ? Math.max(0, Math.round((row.fundingNextTsMs - now) / 60000))
      : null;
    return (
      <div>
        <div className={`font-medium ${tone(row.fundingNextPct)}`}>
          {signed(row.fundingNextPct, 4)}
        </div>
        {minutes != null ? (
          <div className="text-xs text-zinc-500">{t("in", { minutes })}</div>
        ) : null}
        {row.fundingDailyPct != null ? (
          <div className="text-[11px] text-zinc-400">
            {t("perDay")} {signed(row.fundingDailyPct, 2)}
          </div>
        ) : null}
      </div>
    );
  }

  function profit(row: FuturesRow) {
    return (
      <div>
        <div className={`font-medium ${tone(row.profitUsd)}`}>
          ${row.profitUsd.toFixed(2)} ({row.profitPct.toFixed(2)}%)
        </div>
        <div className="text-xs text-zinc-500">
          {t("on")} ${row.entryUsd.toFixed(0)}
        </div>
      </div>
    );
  }

  function pair(row: FuturesRow) {
    return (
      <div className="font-semibold whitespace-nowrap text-zinc-950">
        {row.pair}
        {row.risks.includes("funding_against") ? (
          <div className="text-[11px] font-medium text-amber-600">{t("fundingAgainst")}</div>
        ) : null}
        {row.risks.includes("wide_spread") ? (
          <div className="text-[11px] font-medium text-amber-600">{t("wideSpread")}</div>
        ) : null}
        {row.risks.includes("pre_market") ? (
          <div className="text-[11px] font-medium text-amber-600">Pre-market</div>
        ) : null}
      </div>
    );
  }

  return (
    <main className="min-h-screen p-3 md:p-6">
      <section className="mx-auto w-full min-w-0 max-w-7xl rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm md:p-6">
        <MarketTabs />
        <h1 className="mb-4 text-2xl font-bold tracking-tight text-zinc-950">
          {t("title")}
        </h1>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <LocaleSwitcher className="w-full sm:w-auto" />
          <select
            value={refreshSeconds}
            onChange={(e) => setRefreshSeconds(Number(e.target.value))}
            className={toolbarSelectClassName}
          >
            {REFRESH_SECONDS.map((value) => (
              <option key={value} value={value}>
                {value === 0 ? tm("autoRefresh.off") : tm(`autoRefresh.sec${value}`)}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className={toolbarSelectClassName}
          >
            {SORT_KEYS.map((key) => (
              <option key={key} value={key}>
                {t("sortBy")} {t(`sort.${key}`)}
              </option>
            ))}
          </select>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className={`${controlClass} min-w-0 sm:flex-1`}
          />
          <button type="button" className={controlClass} onClick={() => setRefreshKey((k) => k + 1)}>
            {tm("refresh")}
          </button>
          <button type="button" className={controlClass} onClick={logout}>
            {tm("logout")}
          </button>
        </div>

        <div className="mb-4 text-xs text-zinc-500">
          {updatedAt
            ? tm("lastUpdated", {
                time: new Date(updatedAt).toLocaleString(locale),
                source: tm("dataSourceLive"),
              })
            : ""}
        </div>
        {error ? (
          <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {tm("loadErrorPrefix")} {error}
          </div>
        ) : null}

        {loading ? (
          <div className="py-8 text-sm text-zinc-500">{tm("loading")}</div>
        ) : visible.length === 0 ? (
          <div className="py-8 text-center text-sm text-zinc-500">{tm("empty")}</div>
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {visible.map((row) => (
                <article key={row.id} className="rounded-xl border border-zinc-100 p-4 text-sm shadow-sm">
                  <div className="mb-3 flex items-start justify-between gap-2">
                    {pair(row)}
                    <div className="text-right">{profit(row)}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><div className="text-xs text-zinc-400">{t("long")}</div>{leg(row.long)}</div>
                    <div><div className="text-xs text-zinc-400">{t("short")}</div>{leg(row.short)}</div>
                    <div><div className="text-xs text-zinc-400">{t("funding")}</div>{funding(row)}</div>
                    <div>
                      <div className="text-xs text-zinc-400">{t("spread")}</div>
                      <div className={tone(row.spreadPct)}>{signed(row.spreadPct, 2)}</div>
                      <div className="text-xs text-zinc-500">{lifetime(row.lifetimeMs)}</div>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <div className="hidden overflow-x-auto rounded-xl border border-zinc-100 md:block">
              <table className="w-max min-w-full border-collapse">
                <thead>
                  <tr>
                    {(["pair", "long", "short", "spread", "funding", "profit", "lifetime"] as const).map((key) => (
                      <th key={key} className={th}>{t(key)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <tr key={row.id} className="hover:bg-zinc-50/80">
                      <td className={td}>{pair(row)}</td>
                      <td className={td}>{leg(row.long)}</td>
                      <td className={td}>{leg(row.short)}</td>
                      <td className={`${td} ${tone(row.spreadPct)}`}>{signed(row.spreadPct, 2)}</td>
                      <td className={td}>{funding(row)}</td>
                      <td className={td}>{profit(row)}</td>
                      <td className={td}>{lifetime(row.lifetimeMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

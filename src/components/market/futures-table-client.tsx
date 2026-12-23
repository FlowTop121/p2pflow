"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { arcwaysUrl } from "@/lib/arcways-url";
import { isSpreadExchange } from "@/lib/spread-exchanges";
import {
  LocaleSwitcher,
  toolbarSelectClassName,
} from "@/components/locale-switcher";
import { CoinIcon } from "@/components/market/coin-icon";
import {
  HiddenCoinsBar,
  HideCoinButton,
  useHiddenCoins,
} from "@/components/market/hidden-coins";
import {
  CalculatedProfit,
  CalculatorInput,
  useCalculatorAmount,
} from "@/components/market/calculator";
import { MarketTabs } from "@/components/market/market-tabs";
import type { FuturesLeg, FuturesResponse, FuturesRow } from "@/types/futures";

const REFRESH_SECONDS = [0, 5, 10, 15, 30] as const;
const SORT_KEYS = ["profitPct", "dayTotalPct", "spreadPct", "fundingNextPct", "lifetimeMs"] as const;
type SortKey = (typeof SORT_KEYS)[number] | "pair";
const COLUMNS: ReadonlyArray<{ label: string; sort?: SortKey }> = [
  { label: "pair", sort: "pair" },
  { label: "route" },
  { label: "spread", sort: "spreadPct" },
  { label: "funding", sort: "fundingNextPct" },
  { label: "profit", sort: "profitPct" },
  { label: "total", sort: "dayTotalPct" },
  { label: "lifetime", sort: "lifetimeMs" },
];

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
  const [ascending, setAscending] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshSeconds, setRefreshSeconds] = useState(0);
  const [now, setNow] = useState(0);
  const { hidden } = useHiddenCoins();
  const amount = useCalculatorAmount();
  const [onePerToken, setOnePerToken] = useState(false);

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
    const sorted = rows
      .filter((row) => !hidden.has(row.pair.split("-")[0]))
      .filter((row) =>
        `${row.pair} ${row.long.exchange} ${row.short.exchange}`
          .toLowerCase()
          .includes(query),
      )
      .sort((a, b) => {
        const diff =
          sortBy === "pair"
            ? a.pair.localeCompare(b.pair)
            : (a[sortBy] ?? -Infinity) - (b[sortBy] ?? -Infinity);
        return ascending ? diff : -diff;
      });
    if (!onePerToken) return sorted;
    const seen = new Set<string>();
    return sorted.filter((row) => {
      if (seen.has(row.pair)) return false;
      seen.add(row.pair);
      return true;
    });
  }, [rows, search, sortBy, ascending, onePerToken, hidden]);

  const best = visible.reduce<FuturesRow | null>(
    (top, row) => (top && top.spreadPct >= row.spreadPct ? top : row),
    null,
  );
  const maxSpread = best?.spreadPct || 1;

  function toggleSort(key: SortKey) {
    if (key === sortBy) return setAscending((value) => !value);
    setSortBy(key);
    setAscending(key === "pair");
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function lifetime(ms: number): string {
    const total = Math.floor(ms / 60000);
    const hours = Math.floor(total / 60);
    const minutes = total % 60;
    return hours > 0
      ? t("hoursMinutes", { hours, minutes })
      : t("minutes", { minutes });
  }

  function leg(side: FuturesLeg, kind: "long" | "short") {
    const name = side.exchange.toUpperCase();
    return (
      <div className="flex items-center gap-2 py-0.5">
        <span
          title={t(kind)}
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-xs ${
            kind === "long"
              ? "bg-(--color-green-bg) text-(--color-green)"
              : "bg-(--color-red-bg) text-(--color-red)"
          }`}
        >
          {kind === "long" ? "↙" : "↗"}
        </span>
        {side.url ? (
          <a href={side.url} target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-2 hover:underline">
            {name}
          </a>
        ) : (
          <span className="font-medium">{name}</span>
        )}
        <span className="ml-auto pl-4 text-zinc-500">${formatPrice(side.price)}</span>
      </div>
    );
  }

  function route(row: FuturesRow) {
    return (
      <div className="min-w-[11rem] text-left text-sm">
        {leg(row.long, "long")}
        {leg(row.short, "short")}
      </div>
    );
  }

  function spread(row: FuturesRow) {
    const width = Math.max(4, Math.min(100, (row.spreadPct / maxSpread) * 100));
    return (
      <div className="mx-auto w-20">
        <div className={`text-base font-semibold ${tone(row.spreadPct)}`}>
          {signed(row.spreadPct, 2)}
        </div>
        <div className="mt-1 h-1 rounded-full bg-zinc-100">
          <div className="h-1 rounded-full bg-(--color-green)" style={{ width: `${width}%` }} />
        </div>
      </div>
    );
  }

  function funding(row: FuturesRow) {
    if (row.fundingNextPct == null) return "—";
    const minutes = row.fundingNextTsMs
      ? Math.max(0, Math.round((row.fundingNextTsMs - now) / 60000))
      : null;
    const intervals = [row.long, row.short]
      .map((side) => (side.fundingIntervalHours ? `${side.fundingIntervalHours}h` : "—"))
      .join(" / ");
    return (
      <div>
        <div className={`font-semibold ${tone(row.fundingNextPct)}`}>
          {signed(row.fundingNextPct, 4)}
        </div>
        {minutes != null ? (
          <div className="text-xs text-zinc-500">{t("in", { minutes })}</div>
        ) : null}
        <div className="text-xs text-zinc-400">{intervals}</div>
      </div>
    );
  }

  function profit(row: FuturesRow) {
    return (
      <div>
        <div className={`text-base font-semibold ${tone(row.profitUsd)}`}>
          ${row.profitUsd.toFixed(2)}
        </div>
        <div className="text-xs text-zinc-500">
          {row.profitPct.toFixed(2)}% {t("on")} ${row.entryUsd.toFixed(0)}
        </div>
        <CalculatedProfit pct={row.profitPct} available={row.entryUsd} />
      </div>
    );
  }

  function total(row: FuturesRow) {
    if (row.dayTotalPct == null) return "—";
    const size = amount || row.entryUsd;
    return (
      <div>
        <div className={`text-base font-semibold ${tone(row.dayTotalPct)}`}>
          {signed(row.dayTotalPct, 2)}
        </div>
        <div className="text-xs text-zinc-500">
          ≈ ${((size * row.dayTotalPct) / 100).toFixed(2)} {t("on")} ${size.toFixed(0)}
        </div>
        {row.fundingEatsHours != null ? (
          <div className="text-xs text-amber-700">
            {t("eats", { hours: Math.max(1, Math.floor(row.fundingEatsHours)) })}
          </div>
        ) : null}
      </div>
    );
  }

  function chartLink(row: FuturesRow) {
    const [coin, quote] = row.pair.split("-");
    const long = row.long.exchange;
    const short = row.short.exchange;
    if (quote !== "USDT" || !isSpreadExchange(long) || !isSpreadExchange(short)) return null;
    return (
      <Link
        href={{ pathname: `/futures/${coin}`, query: { long, short } }}
        className="rounded-lg border border-zinc-200 px-2 py-1 text-xs font-medium whitespace-nowrap text-zinc-700 hover:bg-zinc-50"
      >
        📈 {t("chart")}
      </Link>
    );
  }

  function pair(row: FuturesRow) {
    const badges = [
      row.risks.includes("wide_spread") ? t("wideSpread") : null,
      row.risks.includes("funding_against") ? t("fundingAgainst") : null,
      row.risks.includes("pre_market") ? "Pre-market" : null,
    ].filter(Boolean);
    return (
      <div className="flex items-center gap-2.5 text-left">
        <CoinIcon key={row.pair} pair={row.pair} />
        <div>
          <div className="font-semibold whitespace-nowrap text-zinc-950">
            {row.pair.replace("-", "/")}
          </div>
          {badges.map((badge) => (
            <span key={badge} className="mt-1 mr-1 inline-block rounded border border-amber-300 px-1.5 text-[10px] font-medium text-amber-700">
              {badge}
            </span>
          ))}
        </div>
        {chartLink(row)}
        <a
          href={arcwaysUrl(row.pair.split("-")[0], row.long.exchange, row.short.exchange)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg border border-zinc-200 px-2 py-1 text-xs font-medium whitespace-nowrap text-zinc-700 hover:bg-zinc-50"
        >
          Arcways ↗
        </a>
        <HideCoinButton pair={row.pair} />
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
            onChange={(e) => {
              setSortBy(e.target.value as SortKey);
              setAscending(false);
            }}
            className={`${toolbarSelectClassName} md:hidden`}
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

        <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-zinc-50 px-4 py-3 text-sm text-zinc-500">
          <span>
            {t("count")} <b className="text-zinc-950">{visible.length}</b>
          </span>
          {best ? (
            <span>
              {t("bestSpread")}{" "}
              <b className={tone(best.spreadPct)}>{signed(best.spreadPct, 2)}</b>{" "}
              <b className="text-zinc-950">{best.pair.replace("-", "/")}</b>
            </span>
          ) : null}
          <CalculatorInput />
          <label className="flex cursor-pointer items-center gap-2 sm:ml-auto">
            <input type="checkbox" checked={onePerToken} onChange={(e) => setOnePerToken(e.target.checked)} />
            {t("onePerToken")}
          </label>
        </div>

        <HiddenCoinsBar />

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
                  {route(row)}
                  <div className="mt-3 grid grid-cols-2 gap-3 border-t border-zinc-100 pt-3">
                    <div><div className="text-xs text-zinc-400">{t("spread")}</div>{spread(row)}</div>
                    <div><div className="text-xs text-zinc-400">{t("funding")}</div>{funding(row)}</div>
                    <div><div className="text-xs text-zinc-400">{t("total")}</div>{total(row)}</div>
                    <div><div className="text-xs text-zinc-400">{t("lifetime")}</div>{lifetime(row.lifetimeMs)}</div>
                  </div>
                </article>
              ))}
            </div>

            <div className="hidden overflow-x-auto rounded-xl border border-zinc-100 md:block">
              <table className="w-max min-w-full border-collapse">
                <thead>
                  <tr>
                    {COLUMNS.map(({ label, sort }) => (
                      <th key={label} className={th}>
                        {sort ? (
                          <button type="button" onClick={() => toggleSort(sort)} className="inline-flex cursor-pointer items-center gap-1 hover:text-zinc-900">
                            {t(label)}
                            <span aria-hidden className={sortBy === sort ? "text-zinc-900" : "text-zinc-300"}>
                              {sortBy === sort ? (ascending ? "↑" : "↓") : "↕"}
                            </span>
                          </button>
                        ) : (
                          t(label)
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <tr key={row.id} className="hover:bg-zinc-50/80">
                      <td className={td}>{pair(row)}</td>
                      <td className={td}>{route(row)}</td>
                      <td className={td}>{spread(row)}</td>
                      <td className={td}>{funding(row)}</td>
                      <td className={td}>{profit(row)}</td>
                      <td className={td}>{total(row)}</td>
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

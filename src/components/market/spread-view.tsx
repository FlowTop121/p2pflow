"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CoinIcon } from "@/components/market/coin-icon";
import { MarketTabs } from "@/components/market/market-tabs";
import { SpreadChart, type SpreadPoint } from "@/components/market/spread-chart";
import { Link, useRouter } from "@/i18n/navigation";
import { arcwaysUrl } from "@/lib/arcways-url";
import { SPREAD_RANGES, type SpreadRange } from "@/lib/spread-ranges";
import type { BookLevel, OrderBook, SpreadResponse } from "@/types/spread";

const POLL_MS = 3000;
const MAX_POINTS = 1200;

type Props = { coin: string; long: string; short: string };

function percent(value: number | undefined, digits = 2): string {
  if (value == null) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

export function SpreadView({ coin, long, short }: Props) {
  const router = useRouter();
  const t = useTranslations("Spread");
  const [data, setData] = useState<SpreadResponse | null>(null);
  const [points, setPoints] = useState<Array<Required<Pick<SpreadPoint, "at" | "entry" | "exit">>>>([]);
  const [failed, setFailed] = useState("");
  const [myEntry, setMyEntry] = useState("");
  const [range, setRange] = useState<SpreadRange>("1h");
  const [history, setHistory] = useState<SpreadPoint[]>([]);
  const locale = useLocale();

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const params = new URLSearchParams({ asset: coin, long, short, range });
        const response = await fetch(`/api/market/spread/history?${params}`, {
          signal: controller.signal,
        });
        const body = (await response.json()) as { points?: Array<{ at: number; spread: number }> };
        setHistory((body.points ?? []).map((p) => ({ at: p.at, past: p.spread })));
      } catch {
        if (!controller.signal.aborted) setHistory([]);
      }
    }
    load();
    return () => controller.abort();
  }, [coin, long, short, range]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;

    async function poll() {
      try {
        if (document.visibilityState === "visible") {
          const params = new URLSearchParams({ asset: coin, long, short });
          const response = await fetch(`/api/market/spread?${params}`, { signal: controller.signal });
          if (response.status === 401) return router.push("/login");
          if (response.status === 403) return router.push("/waiting-access");
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const next = (await response.json()) as SpreadResponse;
          setData(next);
          setFailed("");
          if (next.long && next.short) {
            const point = {
              at: next.at,
              entry: (next.short.bids[0][0] / next.long.asks[0][0] - 1) * 100,
              exit: (next.short.asks[0][0] / next.long.bids[0][0] - 1) * 100,
            };
            setPoints((previous) => [...previous, point].slice(-MAX_POINTS));
          }
        }
      } catch (caught) {
        if (controller.signal.aborted) return;
        setFailed(caught instanceof Error ? caught.message : "error");
      }
      if (!controller.signal.aborted) timer = window.setTimeout(poll, POLL_MS);
    }

    poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [coin, long, short, router]);

  const { minutes: candle, count } = SPREAD_RANGES[range];
  const since = (data?.at ?? 0) - candle * count * 60000;
  const chart = [...history, ...points.filter((p) => p.at >= since)].sort((a, b) => a.at - b.at);
  const live = data?.long && data?.short ? points.at(-1) : undefined;
  const mine = Number(myEntry.replace(",", "."));
  const result = myEntry.trim() && live && Number.isFinite(mine) ? mine - live.exit : undefined;
  const funding = data?.funding;
  const minutes =
    funding?.nextTsMs && data ? Math.max(0, Math.round((funding.nextTsMs - data.at) / 60000)) : null;

  function side(title: string, exchange: string, book: OrderBook | null | undefined) {
    const max = book ? Math.max(...[...book.bids, ...book.asks].map(([p, q]) => p * q)) : 1;
    const rows = (levels: BookLevel[], color: string, bar: string) =>
      levels.map(([price, size]) => (
        <div key={price} className="relative flex justify-between px-2 py-0.5">
          <span className={`absolute inset-y-0 right-0 ${bar}`} style={{ width: `${((price * size) / max) * 100}%` }} />
          <span className={`relative ${color}`}>${price}</span>
          <span className="relative">${Math.round(price * size).toLocaleString("en-US")}</span>
        </div>
      ));

    return (
      <div className="min-w-0 rounded-xl border border-zinc-100 p-2 text-xs tabular-nums text-zinc-700">
        <div className="mb-2 px-2 font-semibold text-zinc-950">
          {exchange.toUpperCase()} <span className="font-normal text-zinc-500">{title}</span>
        </div>
        {book ? (
          <>
            {rows(book.asks.slice(0, 7).reverse(), "text-(--color-red)", "bg-(--color-red-bg)")}
            <div className="my-1 border-t border-zinc-200" />
            {rows(book.bids.slice(0, 7), "text-(--color-green)", "bg-(--color-green-bg)")}
          </>
        ) : (
          <div className="px-2 py-4 text-zinc-500">{t("noBook")}</div>
        )}
      </div>
    );
  }

  function stat(label: string, value: string, tone: string, hint: string) {
    return (
      <div className="rounded-xl bg-zinc-50 p-3">
        <div className="text-xs text-zinc-500">{label}</div>
        <div className={`text-2xl font-bold tabular-nums ${tone}`}>{value}</div>
        <div className="text-xs text-zinc-500">{hint}</div>
      </div>
    );
  }

  return (
    <main className="min-h-screen p-3 md:p-6">
      <section className="mx-auto w-full min-w-0 max-w-5xl rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm md:p-6">
        <MarketTabs />
        <Link href="/futures" className="text-sm text-zinc-500 hover:text-zinc-900">
          ← {t("back")}
        </Link>
        <h1 className="my-3 flex flex-wrap items-center gap-2 text-2xl font-bold text-zinc-950">
          <CoinIcon pair={coin} />
          {coin}/USDT
          <span className="text-sm font-medium text-zinc-500">
            {long.toUpperCase()} → {short.toUpperCase()}
          </span>
          <a
            href={arcwaysUrl(coin, long, short)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Arcways ↗
          </a>
        </h1>

        {failed || data?.errors.length ? (
          <div role="alert" className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {failed || data?.errors.join("; ")}
          </div>
        ) : null}

        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
          {stat(t("entry"), percent(live?.entry), "text-(--color-green)", t("entryHint"))}
          {stat(t("exit"), percent(live?.exit), "text-(--color-red)", t("exitHint"))}
          {stat(
            t("funding"),
            percent(funding?.nextPct ?? undefined, 4),
            (funding?.nextPct ?? 0) >= 0 ? "text-(--color-green)" : "text-(--color-red)",
            funding
              ? [
                  minutes != null ? t("in", { minutes }) : null,
                  funding.dailyPct != null ? `${t("perDay")} ${percent(funding.dailyPct)}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : t("noFunding"),
          )}
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-zinc-100 p-3 text-sm text-zinc-700">
          <label className="flex items-center gap-2">
            {t("myEntry")}
            <input
              inputMode="decimal"
              value={myEntry}
              onChange={(e) => setMyEntry(e.target.value)}
              placeholder={live ? live.entry.toFixed(2) : "0.00"}
              className="h-8 w-24 rounded-lg border border-zinc-200 bg-white px-2 tabular-nums text-zinc-900"
            />
          </label>
          {result != null ? (
            <span>
              {t("result")}{" "}
              <b className={result >= 0 ? "text-(--color-green)" : "text-(--color-red)"}>{percent(result)}</b>{" "}
              <span className="text-xs text-zinc-500">{t("noFees")}</span>
            </span>
          ) : null}
        </div>

        <div className="mb-4 rounded-xl border border-zinc-100 p-3">
          <div className="mb-2 flex gap-1">
            {(Object.keys(SPREAD_RANGES) as SpreadRange[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={range === key}
                onClick={() => {
                  setHistory([]);
                  setRange(key);
                }}
                className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium ${
                  range === key ? "bg-zinc-100 text-zinc-950" : "text-zinc-500"
                }`}
              >
                {t(`range.${key}`)}
              </button>
            ))}
          </div>
          <SpreadChart points={chart} locale={locale} />
          <div className="mt-2 text-xs text-zinc-500">{t("chartNote")}</div>
        </div>

        <div className="grid grid-cols-2 gap-2 md:gap-3">
          {side(t("long"), long, data?.long)}
          {side(t("short"), short, data?.short)}
        </div>
      </section>
    </main>
  );
}

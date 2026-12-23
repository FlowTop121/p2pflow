"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArcwaysFrame } from "@/components/market/arcways-frame";
import { CoinIcon } from "@/components/market/coin-icon";
import { MarketTabs } from "@/components/market/market-tabs";
import { Link, useRouter } from "@/i18n/navigation";
import type { SpreadResponse } from "@/types/spread";

const POLL_MS = 3000;

type Props = { coin: string; long: string; short: string };

function percent(value: number | undefined, digits = 2): string {
  if (value == null) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

export function SpreadView({ coin, long, short }: Props) {
  const router = useRouter();
  const t = useTranslations("Spread");
  const [data, setData] = useState<SpreadResponse | null>(null);
  const [failed, setFailed] = useState("");
  const [myEntry, setMyEntry] = useState("");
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

  const live =
    data?.long && data?.short
      ? {
          entry: (data.short.bids[0][0] / data.long.asks[0][0] - 1) * 100,
          exit: (data.short.asks[0][0] / data.long.bids[0][0] - 1) * 100,
        }
      : undefined;
  const mine = Number(myEntry.replace(",", "."));
  const result = myEntry.trim() && live && Number.isFinite(mine) ? mine - live.exit : undefined;
  const funding = data?.funding;
  const minutes =
    funding?.nextTsMs && data ? Math.max(0, Math.round((funding.nextTsMs - data.at) / 60000)) : null;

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
      <section className="mx-auto w-full min-w-0 max-w-7xl rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm md:p-6">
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
        </h1>

        <ArcwaysFrame coin={coin} long={long} short={short} />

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

      </section>
    </main>
  );
}

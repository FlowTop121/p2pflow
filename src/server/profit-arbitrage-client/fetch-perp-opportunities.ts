import type { FuturesLeg, FuturesRow } from "@/types/futures";

export type RawPerpSide = {
  exchange: string;
  price: number;
  url?: string | null;
  funding?: { rate?: number; intervalHours?: number };
};

export type RawPerpOpportunity = {
  asset: string;
  quote: string;
  buy: RawPerpSide;
  sell: RawPerpSide;
  bestEntry?: { costUsd?: number; profitPct?: number; profitUsd?: number };
  netSpreadPct?: number;
  fundingNextPct?: number | null;
  fundingNextTsMs?: number | null;
  fundingDailyPct?: number | null;
  openForMs?: number;
  risks?: string[];
};

function toLeg(side: RawPerpSide): FuturesLeg {
  const rate = side.funding?.rate;
  return {
    exchange: side.exchange,
    price: side.price,
    // Only https links go into the page.
    url: side.url?.startsWith("https://") ? side.url : null,
    fundingRatePct: rate == null ? null : rate * 100,
    fundingIntervalHours: side.funding?.intervalHours ?? null,
  };
}

export function toFuturesRow(item: RawPerpOpportunity): FuturesRow {
  const entryPct = item.bestEntry?.profitPct ?? 0;
  const dailyPct = item.fundingDailyPct ?? null;
  return {
    id: `${item.asset}-${item.quote}-${item.buy.exchange}-${item.sell.exchange}`,
    pair: `${item.asset}-${item.quote}`,
    long: toLeg(item.buy),
    short: toLeg(item.sell),
    spreadPct: item.netSpreadPct ?? 0,
    entryUsd: item.bestEntry?.costUsd ?? 0,
    profitUsd: item.bestEntry?.profitUsd ?? 0,
    profitPct: item.bestEntry?.profitPct ?? 0,
    fundingNextPct: item.fundingNextPct ?? null,
    fundingNextTsMs: item.fundingNextTsMs ?? null,
    fundingDailyPct: item.fundingDailyPct ?? null,
    lifetimeMs: item.openForMs ?? 0,
    risks: item.risks ?? [],
    dayTotalPct: dailyPct == null ? null : entryPct + dailyPct,
    fundingEatsHours:
      dailyPct != null && dailyPct < 0 && entryPct > 0
        ? (entryPct / -dailyPct) * 24
        : null,
  };
}

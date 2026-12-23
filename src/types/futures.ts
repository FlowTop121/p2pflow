export type FuturesLeg = {
  exchange: string;
  price: number;
  url: string | null;
  fundingRatePct: number | null;
  fundingIntervalHours: number | null;
};

export type FuturesRow = {
  id: string;
  pair: string;
  long: FuturesLeg;
  short: FuturesLeg;
  spreadPct: number;
  entryUsd: number;
  profitUsd: number;
  profitPct: number;
  fundingNextPct: number | null;
  fundingNextTsMs: number | null;
  fundingDailyPct: number | null;
  lifetimeMs: number;
  risks: string[];
};

export type FuturesResponse = {
  rows: FuturesRow[];
  updatedAt: string;
  error: string | null;
};

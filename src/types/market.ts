export type SortBy =
  | "pair"
  | "buyRate"
  | "sellRate"
  | "volume24hUsd"
  | "profitPercent"
  | "spreadPercent"
  | "lifetimeMs";

export type SortOrder = "asc" | "desc";

export type MarketTransfer = {
  network: string;
  /** Withdrawal and deposit are both reported as enabled. */
  open: boolean;
  withdraw: boolean | null;
  deposit: boolean | null;
  verified: boolean;
  feeUsd: number | null;
  minutes: number | null;
  minUsd: number | null;
};

export type MarketRow = {
  id: string;
  pair: string;
  cmcid?: number | null;
  buyExchange: string;
  sellExchange: string;
  buyRate: number;
  sellRate: number;
  volume24hUsd: number;
  profitPercent: number;
  profitDisplay: string;
  spreadPercent: number;
  lifetimeMs: number;
  network: string;
  transfers?: MarketTransfer[];
  withdrawalNetworkEntries: Array<{
    text: string;
    expectedProfitIndex: number;
  }>;
};

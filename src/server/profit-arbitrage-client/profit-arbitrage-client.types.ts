export type ProfitArbitrageLoginResponse = {
  access_token?: string;
};

export type ProfitArbitrageRawChain = {
  chain?: string;
  withdrawEnabled?: boolean;
  withdrawFeeUsd?: number;
  minTransferTimeMinutes?: number;
  maxTransferTimeMinutes?: number;
  expectedProfitIndex?: number;
  expectedProfitUsd?: number;
};

export type ProfitArbitrageRawWebDataRow = {
  transfers?: import("@/types/market").MarketTransfer[];
  cmcid?: number | string;
  symbol?: string;
  uniSymbol?: string;
  originalSymbol?: string;
  exchangeBuySymbol?: string;
  exchangeSellSymbol?: string;
  exchangeBuy?: string;
  exchangeSell?: string;
  buyPriceMin?: number;
  buyPriceMax?: number;
  buyPriceAvg?: number;
  sellPriceMin?: number;
  sellPriceMax?: number;
  sellPriceAvg?: number;
  volumeUsd?: number;
  volume?: number;
  profitIndexAvg?: number;
  exitProfitIndex?: number;
  expectedProfitUsd?: number;
  lifetime?: number;
  chainsBuy?: ProfitArbitrageRawChain[];
  chainsSell?: ProfitArbitrageRawChain[];
};

export type ProfitArbitrageAuthCache = {
  token: string;
  expiresAtMs: number;
} | null;

export type ProfitArbitrageSide = {
  exchange: string;
  price: number;
  avgPrice?: number;
};

export type ProfitArbitrageRoute = {
  confidence?: string | null;
  withdrawMin?: number | null;
  network: string;
  withdrawEnabled?: boolean;
  depositEnabled?: boolean;
  withdrawFeeUsd?: number | null;
  depositMinutes?: number | null;
  expectedProfitPct?: number;
  expectedProfitUsd?: number;
};

export type ProfitArbitrageOpportunity = {
  asset: string;
  quote: string;
  buy: ProfitArbitrageSide;
  sell: ProfitArbitrageSide;
  bestEntry?: { costUsd?: number; profitPct?: number; profitUsd?: number };
  openForMs?: number;
  transfer?: { routes?: ProfitArbitrageRoute[] };
};

export type ProfitArbitrageResponse = {
  strategies?: { "spot-spot"?: ProfitArbitrageOpportunity[] };
};

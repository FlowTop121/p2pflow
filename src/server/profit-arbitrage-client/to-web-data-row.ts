import type {
  ProfitArbitrageOpportunity,
  ProfitArbitrageRawChain,
  ProfitArbitrageRawWebDataRow,
  ProfitArbitrageRoute,
} from "@/server/profit-arbitrage-client/profit-arbitrage-client.types";

function toChain(route: ProfitArbitrageRoute): ProfitArbitrageRawChain {
  return {
    chain: route.network,
    withdrawEnabled: route.withdrawEnabled,
    // null must become undefined, otherwise Number(null) shows as 0.
    withdrawFeeUsd: route.withdrawFeeUsd ?? undefined,
    minTransferTimeMinutes: route.depositMinutes ?? undefined,
    maxTransferTimeMinutes: route.depositMinutes ?? undefined,
    expectedProfitIndex: route.expectedProfitPct,
    expectedProfitUsd: route.expectedProfitUsd,
  };
}

export function toWebDataRow(
  item: ProfitArbitrageOpportunity,
): ProfitArbitrageRawWebDataRow {
  const chains = (item.transfer?.routes ?? [])
    .filter((r) => r.withdrawEnabled !== false && r.depositEnabled !== false)
    .sort((a, b) => (b.expectedProfitUsd ?? 0) - (a.expectedProfitUsd ?? 0))
    .map(toChain);

  return {
    symbol: item.asset,
    exchangeBuySymbol: `${item.asset}-${item.quote}`,
    exchangeBuy: item.buy.exchange,
    exchangeSell: item.sell.exchange,
    buyPriceMin: item.buy.price,
    buyPriceAvg: item.buy.avgPrice,
    sellPriceMax: item.sell.price,
    sellPriceAvg: item.sell.avgPrice,
    volumeUsd: item.bestEntry?.costUsd,
    expectedProfitUsd: item.bestEntry?.profitUsd,
    profitIndexAvg: item.bestEntry?.profitPct,
    lifetime: item.openForMs,
    chainsBuy: chains,
    chainsSell: chains,
    transfers: (item.transfer?.routes ?? [])
      .filter((r) => r.withdrawEnabled !== false && r.depositEnabled !== false)
      .sort((a, b) => (b.expectedProfitUsd ?? 0) - (a.expectedProfitUsd ?? 0))
      .map((r) => ({
        network: r.network,
        open: r.withdrawEnabled === true && r.depositEnabled === true,
        withdraw: r.withdrawEnabled ?? null,
        deposit: r.depositEnabled ?? null,
        verified: r.confidence === "verified",
        feeUsd: r.withdrawFeeUsd ?? null,
        minutes: r.depositMinutes ?? null,
        minUsd: r.withdrawMin != null ? r.withdrawMin * item.buy.price : null,
      })),
  };
}

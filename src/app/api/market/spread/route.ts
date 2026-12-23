import type { NextRequest } from "next/server";
import { API_ERROR_CODE } from "@/lib/api-error-codes";
import { responseJsonError, responseServerError } from "@/lib/api-error-response";
import { isSpreadExchange } from "@/lib/spread-exchanges";
import { getAuthenticatedUserFromRequest } from "@/server/auth/auth.service";
import { hasApprovedAccess } from "@/server/access/access.service";
import { fetchPerpOrderBook } from "@/server/orderbook/perp-order-book";
import { fetchPerpRows } from "@/server/profit-arbitrage-client/profit-arbitrage-client";
import type { SpreadResponse } from "@/types/spread";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);
    if (!user) return responseJsonError(401, API_ERROR_CODE.UNAUTHORIZED);
    const approved = await hasApprovedAccess(user.id, user.email, user.deviceId);
    if (!approved) return responseJsonError(403, API_ERROR_CODE.FORBIDDEN);

    const query = request.nextUrl.searchParams;
    const coin = query.get("asset") ?? "";
    const longName = query.get("long") ?? "";
    const shortName = query.get("short") ?? "";
    // These values become part of exchange URLs, so only known shapes pass.
    if (!/^[A-Z0-9]{1,20}$/.test(coin) || !isSpreadExchange(longName) || !isSpreadExchange(shortName)) {
      return Response.json({ error: "Bad request" }, { status: 400 });
    }

    const [long, short, rows] = await Promise.allSettled([
      fetchPerpOrderBook(longName, coin),
      fetchPerpOrderBook(shortName, coin),
      fetchPerpRows(),
    ]);

    const errors: string[] = [];
    for (const [name, result] of [[longName, long], [shortName, short]] as const) {
      if (result.status === "rejected") {
        const reason = result.reason instanceof Error ? result.reason.message : "failed";
        console.warn(`order book ${name} ${coin}: ${reason}`);
        errors.push(`${name.toUpperCase()}: ${reason}`);
      }
    }

    const row =
      rows.status === "fulfilled"
        ? rows.value.find(
            (item) =>
              item.pair === `${coin}-USDT` &&
              item.long.exchange === longName &&
              item.short.exchange === shortName,
          )
        : undefined;

    const payload: SpreadResponse = {
      long: long.status === "fulfilled" ? long.value : null,
      short: short.status === "fulfilled" ? short.value : null,
      errors,
      funding: row
        ? { nextPct: row.fundingNextPct, nextTsMs: row.fundingNextTsMs, dailyPct: row.fundingDailyPct }
        : null,
      at: Date.now(),
    };
    return Response.json(payload);
  } catch (caught) {
    return responseServerError(caught);
  }
}

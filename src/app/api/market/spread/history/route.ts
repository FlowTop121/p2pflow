import type { NextRequest } from "next/server";
import { API_ERROR_CODE } from "@/lib/api-error-codes";
import { responseJsonError, responseServerError } from "@/lib/api-error-response";
import { isSpreadExchange } from "@/lib/spread-exchanges";
import { SPREAD_RANGES, type SpreadRange } from "@/lib/spread-ranges";
import { getAuthenticatedUserFromRequest } from "@/server/auth/auth.service";
import { hasApprovedAccess } from "@/server/access/access.service";
import { fetchPerpCandles } from "@/server/orderbook/perp-candles";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);
    if (!user) return responseJsonError(401, API_ERROR_CODE.UNAUTHORIZED);
    const approved = await hasApprovedAccess(user.id, user.email, user.deviceId);
    if (!approved) return responseJsonError(403, API_ERROR_CODE.FORBIDDEN);

    const query = request.nextUrl.searchParams;
    const coin = query.get("asset") ?? "";
    const long = query.get("long") ?? "";
    const short = query.get("short") ?? "";
    const range = query.get("range") ?? "";
    if (
      !/^[A-Z0-9]{1,20}$/.test(coin) ||
      !isSpreadExchange(long) ||
      !isSpreadExchange(short) ||
      !Object.hasOwn(SPREAD_RANGES, range)
    ) {
      return Response.json({ error: "Bad request" }, { status: 400 });
    }
    const { minutes, count } = SPREAD_RANGES[range as SpreadRange];

    try {
      const [longCandles, shortCandles] = await Promise.all([
        fetchPerpCandles(long, coin, minutes, count),
        fetchPerpCandles(short, coin, minutes, count),
      ]);
      const shortClose = new Map(shortCandles);
      const points = longCandles
        .flatMap(([at, close]) => {
          const other = shortClose.get(at);
          return other && close ? [{ at, spread: (other / close - 1) * 100 }] : [];
        })
        .sort((a, b) => a.at - b.at);
      return Response.json({ points });
    } catch (caught) {
      const reason = caught instanceof Error ? caught.message : "failed";
      console.warn(`candles ${long}/${short} ${coin}: ${reason}`);
      return Response.json({ points: [], error: reason });
    }
  } catch (caught) {
    return responseServerError(caught);
  }
}

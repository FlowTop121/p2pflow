import type {
  ProfitArbitrageAuthCache,
  ProfitArbitrageLoginResponse,
  ProfitArbitrageRawWebDataRow,
  ProfitArbitrageResponse,
} from "@/server/profit-arbitrage-client/profit-arbitrage-client.types";
import {
  PROFIT_ARBITRAGE_DEFAULT_BLACKLISTED_CURRENCIES,
  PROFIT_ARBITRAGE_DEFAULT_EXCHANGES,
  PROFIT_ARBITRAGE_DEFAULT_FID,
  PROFIT_ARBITRAGE_DEFAULT_PERP_EXCHANGES,
  PROFIT_ARBITRAGE_DEFAULT_SELL_EXCHANGES,
  PROFIT_ARBITRAGE_LOGIN_URL,
  PROFIT_ARBITRAGE_MAX_ROWS,
  PROFIT_ARBITRAGE_MIN_REQUEST_INTERVAL_MS_DEFAULT,
  PROFIT_ARBITRAGE_TOKEN_TTL_FALLBACK_MS,
  PROFIT_ARBITRAGE_WEBDATA_URL,
} from "@/server/profit-arbitrage-client/profit-arbitrage-client.constants";
import {
  toFuturesRow,
  type RawPerpOpportunity,
} from "@/server/profit-arbitrage-client/fetch-perp-opportunities";
import type { FuturesRow } from "@/types/futures";
import { toWebDataRow } from "@/server/profit-arbitrage-client/to-web-data-row";
import { decodeJwtExp } from "@/server/profit-arbitrage-client/profit-arbitrage-client.utils";

let cachedAuth: ProfitArbitrageAuthCache = null;
let webDataCache: {
  key: string;
  expiresAtMs: number;
  payload: ProfitArbitrageRawWebDataRow[];
} | null = null;
let webDataInFlight: {
  key: string;
  promise: Promise<ProfitArbitrageRawWebDataRow[]>;
} | null = null;

function getMinRequestIntervalMs(): number {
  const fromEnv = Number(process.env.PROFIT_ARBITRAGE_MIN_REQUEST_INTERVAL_MS);
  if (Number.isFinite(fromEnv) && fromEnv >= 1000) {
    return Math.floor(fromEnv);
  }
  return PROFIT_ARBITRAGE_MIN_REQUEST_INTERVAL_MS_DEFAULT;
}

async function fetchAccessToken(): Promise<string> {
  const email = process.env.PROFIT_ARBITRAGE_LOGIN;
  const password = process.env.PROFIT_ARBITRAGE_PASSWORD;
  if (!email || !password) {
    throw new Error(
      "Missing PROFIT_ARBITRAGE_LOGIN or PROFIT_ARBITRAGE_PASSWORD",
    );
  }

  if (cachedAuth && cachedAuth.expiresAtMs > Date.now() + 5_000) {
    return cachedAuth.token;
  }

  const response = await fetch(PROFIT_ARBITRAGE_LOGIN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Login failed with ${response.status}`);
  }

  const payload = (await response.json()) as ProfitArbitrageLoginResponse;
  if (!payload.access_token) {
    throw new Error("Login response did not contain access_token");
  }

  const expiryFromJwt = decodeJwtExp(payload.access_token);
  cachedAuth = {
    token: payload.access_token,
    expiresAtMs:
      expiryFromJwt ?? Date.now() + PROFIT_ARBITRAGE_TOKEN_TTL_FALLBACK_MS,
  };
  return cachedAuth.token;
}

// Names used by the old API (and possibly still set in env vars).
const RENAMED_EXCHANGES: Record<string, string> = { okex: "okx", huobi: "htx" };

function toSpotVenues(list: string): string {
  return list
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .map((name) => `${RENAMED_EXCHANGES[name] ?? name}:spot`)
    .join(",");
}

function makeWebDataParams(): URLSearchParams {
  return new URLSearchParams({
    strategies: "spot-spot",
    limit: String(PROFIT_ARBITRAGE_MAX_ROWS),
    minEntryUsd: "0",
    buyExchanges: toSpotVenues(
      process.env.PROFIT_ARBITRAGE_BUY_EXCHANGES ??
        PROFIT_ARBITRAGE_DEFAULT_EXCHANGES,
    ),
    sellExchanges: toSpotVenues(
      process.env.PROFIT_ARBITRAGE_SELL_EXCHANGES ??
        PROFIT_ARBITRAGE_DEFAULT_SELL_EXCHANGES,
    ),
    excludeAssets:
      process.env.PROFIT_ARBITRAGE_BLACKLISTED_CURRENCIES ??
      PROFIT_ARBITRAGE_DEFAULT_BLACKLISTED_CURRENCIES,
    includeProbable: "true",
    requireTransfer: "true",
    fid: process.env.PROFIT_ARBITRAGE_FID ?? PROFIT_ARBITRAGE_DEFAULT_FID,
  });
}

export async function fetchProfitArbitrageWebData(): Promise<ProfitArbitrageRawWebDataRow[]> {
  const token = await fetchAccessToken();
  const params = makeWebDataParams();
  const cacheKey = params.toString();
  const now = Date.now();

  if (
    webDataCache &&
    webDataCache.key === cacheKey &&
    webDataCache.expiresAtMs > now
  ) {
    return webDataCache.payload;
  }

  if (webDataInFlight && webDataInFlight.key === cacheKey) {
    return webDataInFlight.promise;
  }

  const requestPromise = (async () => {
    const response = await fetch(
      `${PROFIT_ARBITRAGE_WEBDATA_URL}?${cacheKey}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      throw new Error(`Webdata request failed with ${response.status}`);
    }

    const body = (await response.json()) as ProfitArbitrageResponse;
    const items = body.strategies?.["spot-spot"];
    if (!Array.isArray(items)) {
      throw new Error("Unexpected webdata response format");
    }
    const payload = items.map(toWebDataRow);

    webDataCache = {
      key: cacheKey,
      payload,
      expiresAtMs: Date.now() + getMinRequestIntervalMs(),
    };
    return payload;
  })();

  webDataInFlight = {
    key: cacheKey,
    promise: requestPromise,
  };

  try {
    return await requestPromise;
  } finally {
    if (webDataInFlight?.promise === requestPromise) {
      webDataInFlight = null;
    }
  }
}

let perpCache: { expiresAtMs: number; rows: FuturesRow[] } | null = null;
let perpInFlight: Promise<FuturesRow[]> | null = null;

async function requestPerpRows(): Promise<FuturesRow[]> {
  const token = await fetchAccessToken();
  const venues = PROFIT_ARBITRAGE_DEFAULT_PERP_EXCHANGES.split(",")
    .map((name) => `${name}:perp`)
    .join(",");
  const params = new URLSearchParams({
    strategies: "perp-perp",
    limit: String(PROFIT_ARBITRAGE_MAX_ROWS),
    minEntryUsd: "0",
    buyExchanges: venues,
    sellExchanges: venues,
    excludeAssets:
      process.env.PROFIT_ARBITRAGE_BLACKLISTED_CURRENCIES ??
      PROFIT_ARBITRAGE_DEFAULT_BLACKLISTED_CURRENCIES,
    profit: "entry",
    sort: "total",
    fid: process.env.PROFIT_ARBITRAGE_FID ?? PROFIT_ARBITRAGE_DEFAULT_FID,
  });

  const response = await fetch(`${PROFIT_ARBITRAGE_WEBDATA_URL}?${params}`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Futures request failed with ${response.status}`);
  }
  const body = (await response.json()) as {
    strategies?: { "perp-perp"?: RawPerpOpportunity[] };
  };
  const items = body.strategies?.["perp-perp"];
  if (!Array.isArray(items)) {
    throw new Error("Unexpected futures response format");
  }
  const rows = items.map(toFuturesRow);
  perpCache = { rows, expiresAtMs: Date.now() + getMinRequestIntervalMs() };
  return rows;
}

export async function fetchPerpRows(): Promise<FuturesRow[]> {
  if (perpCache && perpCache.expiresAtMs > Date.now()) {
    return perpCache.rows;
  }
  perpInFlight ??= requestPerpRows().finally(() => {
    perpInFlight = null;
  });
  return perpInFlight;
}

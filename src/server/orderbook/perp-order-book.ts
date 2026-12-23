import type { SpreadExchange } from "@/lib/spread-exchanges";
import type { BookLevel, OrderBook } from "@/types/spread";

const DEPTH = 10;
const contractSizes = new Map<string, number>();

type Raw = ReadonlyArray<ReadonlyArray<string | number>>;

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

/** Some exchanges quote size in contracts, so it is multiplied into coins. */
function levels(raw: Raw | undefined, size = 1): BookLevel[] {
  if (!raw?.length) throw new Error("empty order book");
  return raw
    .slice(0, DEPTH)
    .map((level): BookLevel => [Number(level[0]), Number(level[1]) * size]);
}

function book(bids: Raw | undefined, asks: Raw | undefined, size = 1): OrderBook {
  return { bids: levels(bids, size), asks: levels(asks, size) };
}

async function contractSize(key: string, load: () => Promise<unknown>): Promise<number> {
  const known = contractSizes.get(key);
  if (known) return known;
  const value = Number(await load());
  if (!(value > 0)) throw new Error("unknown contract size");
  contractSizes.set(key, value);
  return value;
}

const readers: Record<SpreadExchange, (coin: string) => Promise<OrderBook>> = {
  async binance(coin) {
    const data = await getJson<{ bids?: Raw; asks?: Raw }>(
      `https://fapi.binance.com/fapi/v1/depth?symbol=${coin}USDT&limit=10`,
    );
    return book(data.bids, data.asks);
  },
  async bybit(coin) {
    const data = await getJson<{ result?: { b?: Raw; a?: Raw } }>(
      `https://api.bybit.com/v5/market/orderbook?category=linear&symbol=${coin}USDT&limit=25`,
    );
    return book(data.result?.b, data.result?.a);
  },
  async okx(coin) {
    const id = `${coin}-USDT-SWAP`;
    const [data, size] = await Promise.all([
      getJson<{ data?: Array<{ bids: Raw; asks: Raw }> }>(
        `https://www.okx.com/api/v5/market/books?instId=${id}&sz=10`,
      ),
      contractSize(`okx:${coin}`, async () => {
        const info = await getJson<{ data?: Array<{ ctVal: string }> }>(
          `https://www.okx.com/api/v5/public/instruments?instType=SWAP&instId=${id}`,
        );
        return info.data?.[0]?.ctVal;
      }),
    ]);
    return book(data.data?.[0]?.bids, data.data?.[0]?.asks, size);
  },
  async gate(coin) {
    const contract = `${coin}_USDT`;
    const [data, size] = await Promise.all([
      getJson<{ bids?: Array<{ p: string; s: number }>; asks?: Array<{ p: string; s: number }> }>(
        `https://api.gateio.ws/api/v4/futures/usdt/order_book?contract=${contract}&limit=10`,
      ),
      contractSize(`gate:${coin}`, async () => {
        const info = await getJson<{ quanto_multiplier?: string }>(
          `https://api.gateio.ws/api/v4/futures/usdt/contracts/${contract}`,
        );
        return info.quanto_multiplier;
      }),
    ]);
    const pairs = (side?: Array<{ p: string; s: number }>) => side?.map((l) => [l.p, l.s]);
    return book(pairs(data.bids), pairs(data.asks), size);
  },
  async mexc(coin) {
    const symbol = `${coin}_USDT`;
    const [data, size] = await Promise.all([
      getJson<{ data?: { bids?: Raw; asks?: Raw } }>(
        `https://contract.mexc.com/api/v1/contract/depth/${symbol}?limit=10`,
      ),
      contractSize(`mexc:${coin}`, async () => {
        const info = await getJson<{ data?: { contractSize?: number } }>(
          `https://contract.mexc.com/api/v1/contract/detail?symbol=${symbol}`,
        );
        return info.data?.contractSize;
      }),
    ]);
    return book(data.data?.bids, data.data?.asks, size);
  },
  async bitget(coin) {
    const data = await getJson<{ data?: { bids?: Raw; asks?: Raw } }>(
      `https://api.bitget.com/api/v2/mix/market/merge-depth?symbol=${coin}USDT&productType=usdt-futures&limit=15`,
    );
    return book(data.data?.bids, data.data?.asks);
  },
};

export function fetchPerpOrderBook(exchange: SpreadExchange, coin: string) {
  return readers[exchange](coin);
}

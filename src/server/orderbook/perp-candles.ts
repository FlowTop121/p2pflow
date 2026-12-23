import type { SpreadExchange } from "@/lib/spread-exchanges";

/** [open time in ms, close price] */
export type Candle = [number, number];

type Rows = Array<Array<string | number>>;

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

function fromRows(rows: Rows | undefined): Candle[] {
  if (!rows?.length) throw new Error("no history");
  return rows.map((row): Candle => [Number(row[0]), Number(row[4])]);
}

const readers: Record<
  SpreadExchange,
  (coin: string, minutes: number, count: number) => Promise<Candle[]>
> = {
  async binance(coin, minutes, count) {
    return fromRows(
      await getJson<Rows>(
        `https://fapi.binance.com/fapi/v1/klines?symbol=${coin}USDT&interval=${minutes}m&limit=${count}`,
      ),
    );
  },
  async bybit(coin, minutes, count) {
    const data = await getJson<{ result?: { list?: Rows } }>(
      `https://api.bybit.com/v5/market/kline?category=linear&symbol=${coin}USDT&interval=${minutes}&limit=${count}`,
    );
    return fromRows(data.result?.list);
  },
  async okx(coin, minutes, count) {
    const data = await getJson<{ data?: Rows }>(
      `https://www.okx.com/api/v5/market/candles?instId=${coin}-USDT-SWAP&bar=${minutes}m&limit=${count}`,
    );
    return fromRows(data.data);
  },
  async gate(coin, minutes, count) {
    const data = await getJson<Array<{ t: number; c: string }>>(
      `https://api.gateio.ws/api/v4/futures/usdt/candlesticks?contract=${coin}_USDT&interval=${minutes}m&limit=${count}`,
    );
    return fromRows(data.map((c) => [c.t * 1000, 0, 0, 0, c.c]));
  },
  async mexc(coin, minutes, count) {
    const end = Math.floor(Date.now() / 1000);
    const data = await getJson<{ data?: { time?: number[]; close?: number[] } }>(
      `https://contract.mexc.com/api/v1/contract/kline/${coin}_USDT?interval=Min${minutes}&start=${end - minutes * count * 60}&end=${end}`,
    );
    const { time = [], close = [] } = data.data ?? {};
    return fromRows(time.map((t, i) => [t * 1000, 0, 0, 0, close[i]]));
  },
  async bitget(coin, minutes, count) {
    const data = await getJson<{ data?: Rows }>(
      `https://api.bitget.com/api/v2/mix/market/candles?symbol=${coin}USDT&productType=usdt-futures&granularity=${minutes}m&limit=${count}`,
    );
    return fromRows(data.data);
  },
};

export function fetchPerpCandles(
  exchange: SpreadExchange,
  coin: string,
  minutes: number,
  count: number,
) {
  return readers[exchange](coin, minutes, count);
}

/** Partner chart for the same coin and the same pair of exchanges. */
export function arcwaysUrl(coin: string, long: string, short: string): string {
  const query = new URLSearchParams({ coin, exchanges: `${long},${short}` });
  return `https://arcways.io/chart/futures?${query}`;
}

"use client";

import { useState } from "react";

export function CoinIcon({ pair }: { pair: string }) {
  const symbol = pair.split("-")[0] ?? pair;
  const [failed, setFailed] = useState(false);

  return (
    <span className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-200 text-xs font-semibold text-zinc-600">
      {symbol.charAt(0).toUpperCase()}
      {failed ? null : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`https://logo.octav.fi/api/icon/${encodeURIComponent(symbol.toLowerCase())}.png`}
          alt=""
          width={28}
          height={28}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full bg-white object-cover"
        />
      )}
    </span>
  );
}

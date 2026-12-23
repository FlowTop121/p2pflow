"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { arcwaysUrl } from "@/lib/arcways-url";
import { useLocalPreference } from "@/lib/local-preference";

/*
 * The partner page is rendered at a fixed desktop size and only the area with
 * prices, chart and order books is shown. The numbers were measured on their
 * layout at this size, so they need updating if the partner moves things.
 */
const PAGE = { width: 1850, height: 992 };
const AREA = { left: 20, top: 142, width: 1394, height: 833 };
/** Below this width the cropped desktop page would be too small to read. */
const MIN_CROP_WIDTH = 700;

export function ArcwaysFrame({ coin, long, short }: { coin: string; long: string; short: string }) {
  const url = arcwaysUrl(coin, long, short);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const t = useTranslations("Spread");
  // The frame is cross-origin, so only the viewer can tell that it came up empty.
  const [stored, setStored] = useLocalPreference("routes-without-chart");
  const route = `${coin}:${long}:${short}`;
  const routes = stored.split(",").filter(Boolean);
  const hidden = routes.includes(route);

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [hidden]);

  const crop = width >= MIN_CROP_WIDTH;
  const scale = width / AREA.width;

  if (hidden) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-50 p-3 text-sm text-zinc-500">
        <span>{t("noChart")}</span>
        <button type="button" className="cursor-pointer underline" onClick={() => setStored(routes.filter((r) => r !== route).join(","))}>
          {t("showChart")}
        </button>
      </div>
    );
  }

  return (
    <div className="mb-4">
      <button
        type="button"
        className="mb-2 block cursor-pointer text-xs text-zinc-500 underline"
        onClick={() => setStored([...routes, route].join(","))}
      >
        {t("hideChart")}
      </button>
      <div
        ref={box}
        className="relative overflow-hidden rounded-xl border border-zinc-100"
        style={{ height: crop ? AREA.height * scale : "75vh" }}
      >
        {width > 0 ? (
          <iframe
            src={url}
            title="Arcways"
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            scrolling={crop ? "no" : "auto"}
            className="absolute border-0"
            style={
              crop
                ? {
                    width: PAGE.width,
                    height: PAGE.height,
                    maxWidth: "none",
                    transformOrigin: "0 0",
                    transform: `scale(${scale}) translate(${-AREA.left}px, ${-AREA.top}px)`,
                  }
                : { width: "100%", height: "100%" }
            }
          />
        ) : null}
      </div>
    </div>
  );
}

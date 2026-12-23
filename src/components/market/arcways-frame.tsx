"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { arcwaysUrl } from "@/lib/arcways-url";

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
  const t = useTranslations("Spread");
  const url = arcwaysUrl(coin, long, short);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const crop = width >= MIN_CROP_WIDTH;
  const scale = width / AREA.width;

  return (
    <div className="mb-4">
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
      <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-zinc-500 underline">
        {t("partnerNote")} ↗
      </a>
    </div>
  );
}

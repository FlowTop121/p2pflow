"use client";

import { useTranslations } from "next-intl";
import { arcwaysUrl } from "@/lib/arcways-url";

/** The partner's own live chart, shown inside our page. */
export function ArcwaysFrame({ coin, long, short }: { coin: string; long: string; short: string }) {
  const t = useTranslations("Spread");
  const url = arcwaysUrl(coin, long, short);

  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-zinc-100">
      <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-zinc-500">
        <span>{t("partnerNote")}</span>
        <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium whitespace-nowrap underline">
          Arcways ↗
        </a>
      </div>
      <iframe
        src={url}
        title="Arcways"
        className="h-[75vh] min-h-[520px] w-full border-0"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      />
    </div>
  );
}

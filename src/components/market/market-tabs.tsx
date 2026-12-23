"use client";

import { useTranslations } from "next-intl";
import { ThemeToggle } from "@/components/theme-toggle";
import { Link, usePathname } from "@/i18n/navigation";

const TABS = [
  { href: "/", key: "spot" },
  { href: "/futures", key: "futures" },
] as const;

export function MarketTabs() {
  const pathname = usePathname();
  const t = useTranslations("Tabs");

  return (
    <div className="mb-5 flex items-center justify-between gap-2">
    <nav className="flex flex-1 gap-1 rounded-lg bg-zinc-100 p-1 sm:flex-none">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`flex-1 rounded-md px-4 py-1.5 text-center text-sm font-medium whitespace-nowrap sm:flex-none ${
              active
                ? "bg-white text-zinc-950 shadow-sm"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {t(tab.key)}
          </Link>
        );
      })}
    </nav>
    <ThemeToggle />
    </div>
  );
}

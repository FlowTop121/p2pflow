import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ArcwaysFrame } from "@/components/market/arcways-frame";
import { MarketTabs } from "@/components/market/market-tabs";
import { SpreadView } from "@/components/market/spread-view";
import { redirect } from "@/i18n/navigation";
import { isSpreadExchange } from "@/lib/spread-exchanges";
import { getAuthenticatedUserFromServerCookies } from "@/server/auth/auth.service";
import { getAccessState } from "@/server/access/access.service";

type Props = {
  params: Promise<{ locale: string; asset: string }>;
  searchParams: Promise<{ long?: string; short?: string }>;
};

export default async function SpreadPage({ params, searchParams }: Props) {
  const { locale, asset } = await params;
  setRequestLocale(locale);

  const user = await getAuthenticatedUserFromServerCookies();
  if (!user) {
    return redirect({ href: "/login", locale });
  }
  const access = await getAccessState(user.id, user.email, user.deviceId);
  if (!access.approved) {
    return redirect({ href: "/waiting-access", locale });
  }

  const { long = "", short = "" } = await searchParams;
  const name = /^[a-z]{2,20}$/;
  if (!/^[A-Z0-9]{1,20}$/.test(asset) || !name.test(long) || !name.test(short)) {
    notFound();
  }

  // Without our own order books for an exchange, only the partner chart is shown.
  if (!isSpreadExchange(long) || !isSpreadExchange(short)) {
    return (
      <main className="min-h-screen p-3 md:p-6">
        <section className="mx-auto w-full max-w-7xl rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm md:p-6">
          <MarketTabs />
          <h1 className="mb-3 text-2xl font-bold text-zinc-950">
            {asset}/USDT{" "}
            <span className="text-sm font-medium text-zinc-500">
              {long.toUpperCase()} → {short.toUpperCase()}
            </span>
          </h1>
          <ArcwaysFrame coin={asset} long={long} short={short} />
        </section>
      </main>
    );
  }

  return <SpreadView coin={asset} long={long} short={short} />;
}

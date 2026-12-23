import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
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
  if (!/^[A-Z0-9]{1,20}$/.test(asset) || !isSpreadExchange(long) || !isSpreadExchange(short)) {
    notFound();
  }

  return <SpreadView coin={asset} long={long} short={short} />;
}

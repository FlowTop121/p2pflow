import { setRequestLocale } from "next-intl/server";
import { FuturesTableClient } from "@/components/market/futures-table-client";
import { redirect } from "@/i18n/navigation";
import { getAuthenticatedUserFromServerCookies } from "@/server/auth/auth.service";
import { getAccessState } from "@/server/access/access.service";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function FuturesPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await getAuthenticatedUserFromServerCookies();
  if (!user) {
    return redirect({ href: "/login", locale });
  }

  const access = await getAccessState(user.id, user.email, user.deviceId);
  if (!access.approved) {
    return redirect({ href: "/waiting-access", locale });
  }

  return <FuturesTableClient />;
}

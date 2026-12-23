import type { NextRequest } from "next/server";
import { API_ERROR_CODE } from "@/lib/api-error-codes";
import { responseJsonError, responseServerError } from "@/lib/api-error-response";
import { getAuthenticatedUserFromRequest } from "@/server/auth/auth.service";
import { hasApprovedAccess } from "@/server/access/access.service";
import { fetchPerpRows } from "@/server/profit-arbitrage-client/profit-arbitrage-client";
import type { FuturesResponse, FuturesRow } from "@/types/futures";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUserFromRequest(request);
    if (!user) {
      return responseJsonError(401, API_ERROR_CODE.UNAUTHORIZED);
    }

    const approved = await hasApprovedAccess(user.id, user.email, user.deviceId);
    if (!approved) {
      return responseJsonError(403, API_ERROR_CODE.FORBIDDEN);
    }

    let rows: FuturesRow[] = [];
    let error: string | null = null;
    try {
      rows = await fetchPerpRows();
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "Unknown live error";
    }
    const payload: FuturesResponse = {
      rows,
      error,
      updatedAt: new Date().toISOString(),
    };
    return Response.json(payload);
  } catch (caught) {
    return responseServerError(caught);
  }
}

"use server";

import { redirect } from "next/navigation";
import { apiFetch, isUnauthorized } from "@/lib/apiClient";
import { analyticsApiQuery, type AnalyticsFilters } from "@/lib/analytics/filters";
import type { DashboardRevenue, Loaded } from "@/lib/types/analytics";
import type {
  AdminDashboardLoadResult,
  AdminDashboardResponse,
  DashboardOverviewData,
} from "@/lib/types/dashboard";

export async function getAdminDashboardData(): Promise<AdminDashboardLoadResult> {
  const res = await apiFetch<AdminDashboardResponse>("/dashboard/admin", {
    auth: "required",
    cache: "no-store",
  });
  // Defense in depth: a 401 mid-render means the session token is dead and the
  // navigation-time signout (F1) has not fired. Never surface the raw backend
  // auth message — route through /signout so the loop-free auto-signout runs.
  if (isUnauthorized(res)) redirect("/signout?reason=session-expired");
  if (!res.success || !res.data) {
    return { success: false, message: res.message, requestId: res.requestId };
  }
  return { success: true, data: res.data, requestId: res.requestId };
}

export type DashboardOverviewLoadResult =
  | { success: true; data: DashboardOverviewData; requestId?: string }
  | { success: false; message: string; requestId?: string };

export async function getDashboardOverview(): Promise<DashboardOverviewLoadResult> {
  const res = await apiFetch<DashboardOverviewData & { tenantName?: string }>(
    "/dashboard/operations-cockpit",
    {
      auth: "required",
      cache: "no-store",
    }
  );
  if (isUnauthorized(res)) redirect("/signout?reason=session-expired");
  if (!res.success || !res.data) {
    return { success: false, message: res.message, requestId: res.requestId };
  }

  return {
    success: true,
    data: {
      ...res.data,
      companyName: res.data.companyName ?? res.data.tenantName ?? "",
      // lists absent from an older or partial answer render as empty, never crash the page
      renewalsDue: res.data.renewalsDue ?? [],
      routerTraffic: res.data.routerTraffic ?? [],
      todayRecentPayments: res.data.todayRecentPayments ?? [],
      // the backend sends a Java boolean "isUrgent" as "urgent"
      whatsNextQueue: (res.data.whatsNextQueue ?? []).map((item) => ({
        ...item,
        isUrgent: item.isUrgent ?? item.urgent ?? false,
      })),
    },
    requestId: res.requestId,
  };
}

/**
 * The Overview's revenue charts for the selected dates (`GET /dashboard/revenue`). The backend
 * answers 403 to a role without the REVENUE_DASHBOARD right; the page asks only when the role holds it.
 */
export async function getDashboardRevenue(filters: AnalyticsFilters): Promise<Loaded<DashboardRevenue>> {
  const res = await apiFetch<DashboardRevenue>(`/dashboard/revenue?${analyticsApiQuery(filters, { interval: true })}`, {
    auth: "required",
    cache: "no-store",
  });
  if (isUnauthorized(res)) redirect("/signout?reason=session-expired");
  if (!res.success || !res.data) {
    return { success: false, message: res.message, requestId: res.requestId };
  }
  return { success: true, data: res.data, requestId: res.requestId };
}

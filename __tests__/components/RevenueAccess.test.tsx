import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { AmountsVisibilityProvider } from "@/components/analytics/AmountsVisibility";
import { KpiRow } from "@/components/analytics/KpiRow";
import { LiveTransactionTicker } from "@/components/dashboard/LiveTransactionTicker";
import { DailyRevenueBody, DayComparisonBody } from "@/components/dashboard/RevenueCharts";
import type { AnalyticsKpis, Collections, DayComparison, Panel } from "@/lib/types/analytics";

const ok = <T,>(data: T): Panel<T> => ({ status: "AVAILABLE", reason: null, message: null, data });
const withheld = <T,>(): Panel<T> => ({
  status: "UNAVAILABLE",
  reason: "REVENUE_ACCESS_REQUIRED",
  message: "Your role does not include revenue figures.",
  data: null,
});

const kpis: AnalyticsKpis = {
  activeSubscribers: ok({ count: 36, newInPeriod: 4 }),
  revenue: withheld(),
  arpu: withheld(),
  sessions: ok({ count: 18, averageDurationSeconds: 7800 }),
  dataUsage: ok({ totalBytes: 1, downloadBytes: 1, uploadBytes: 0 }),
  onlineNow: ok({ openSessionCount: 3, asOf: "2026-11-29T08:00:00Z", refreshSeconds: 60 }),
  payments: ok({ count: 6 }),
  overdue: withheld(),
};

const hours = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  label: `${String(hour).padStart(2, "0")}:00`,
  amount: hour <= 14 ? "100.00" : null,
  cumulative: hour <= 14 ? String((hour + 1) * 100) + ".00" : null,
  previousAmount: "50.00",
  previousCumulative: String((hour + 1) * 50) + ".00",
}));

const day: DayComparison = {
  date: "2026-11-29",
  previousDate: "2026-11-28",
  inProgress: true,
  amount: "1500.00",
  payments: 15,
  previousAmount: "1200.00",
  previousPayments: 24,
  previousSameTimeAmount: "750.00",
  previousSameTimePayments: 15,
  comparedWith: "SAME_TIME",
  deltaPercent: "100.00",
  comparison: "UP",
  currency: "KES",
  hours,
};

const collections: Collections = {
  amount: "3500.00",
  payments: 10,
  previousAmount: "2000.00",
  previousPayments: 5,
  deltaPercent: "75.00",
  comparison: "UP",
  paymentsDeltaPercent: "100.00",
  averagePayment: "350.00",
  best: { bucketStart: "2026-11-03T00:00+03:00", label: "3 Nov", amount: "2500.00", payments: 6, previousBucketStart: null, previousAmount: "0.00", previousPayments: 0 },
  currency: "KES",
  interval: "DAY",
  points: [
    { bucketStart: "2026-11-01T00:00+03:00", label: "1 Nov", amount: "1000.00", payments: 4, previousBucketStart: "2026-10-29T00:00+03:00", previousAmount: "2000.00", previousPayments: 5 },
    { bucketStart: "2026-11-03T00:00+03:00", label: "3 Nov", amount: "2500.00", payments: 6, previousBucketStart: "2026-10-31T00:00+03:00", previousAmount: "0.00", previousPayments: 0 },
  ],
};

describe("revenue access on the dashboards", () => {
  it("leaves the money figures out of the KPI row for a role without revenue access", () => {
    render(
      <AmountsVisibilityProvider>
        <KpiRow kpis={kpis} period="Daily" showMoney={false} />
      </AmountsVisibilityProvider>
    );
    expect(screen.queryByText("Revenue")).not.toBeInTheDocument();
    expect(screen.queryByText("ARPU")).not.toBeInTheDocument();
    expect(screen.queryByText("Overdue")).not.toBeInTheDocument();
    expect(screen.getByText("Payments")).toBeInTheDocument();
    expect(screen.getByText("Sessions")).toBeInTheDocument();
  });

  it("shows the latest payment without its amount when the API withholds it", () => {
    render(
      <LiveTransactionTicker
        ticker={{ amount: null, account: "subscriber-1", timeAgo: "2m ago", healthyRouters: 1, totalRouters: 1 }}
        routerTraffic={[]}
      />
    );
    expect(screen.getByText(/Payment received from/)).toBeInTheDocument();
    expect(screen.queryByText(/Ksh/)).not.toBeInTheDocument();
  });

  it("compares today with yesterday up to the same time", () => {
    render(
      <AmountsVisibilityProvider>
        <DayComparisonBody day={day} />
      </AmountsVisibilityProvider>
    );
    expect(screen.getAllByText("Today so far")).toHaveLength(2); // headline and legend
    expect(screen.getByText("Ksh 1,500")).toBeInTheDocument();
    expect(screen.getByText("Yesterday by this time")).toBeInTheDocument();
    expect(screen.getByText("Ksh 750")).toBeInTheDocument();
    expect(screen.getByText(/▲ 100%/)).toBeInTheDocument();
    expect(screen.getByText(/more than/)).toBeInTheDocument();
  });

  it("sums the collections with the best day and average payment", () => {
    render(
      <AmountsVisibilityProvider>
        <DailyRevenueBody collections={collections} />
      </AmountsVisibilityProvider>
    );
    expect(screen.getByText("Ksh 3,500")).toBeInTheDocument();
    expect(screen.getByText("Ksh 350")).toBeInTheDocument();
    expect(screen.getByText("Ksh 2,500")).toBeInTheDocument();
    expect(screen.getByText("Best day")).toBeInTheDocument();
  });
});

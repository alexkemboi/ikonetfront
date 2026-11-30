import { getDashboardRevenue } from "@/actions/dashboard";
import { Amount, AmountsToggle } from "@/components/analytics/AmountsVisibility";
import { PanelBody, PanelCard, SectionError } from "@/components/analytics/PanelCard";
import { DeltaBadge } from "@/components/analytics/TrendPanels";
import { DailyRevenueBody, DayComparisonBody, PaymentTrendBody } from "@/components/dashboard/RevenueCharts";
import type { AnalyticsFilters } from "@/lib/analytics/filters";
import { dateRangeLabel, formatCount, periodLabel } from "@/lib/analytics/format";

/**
 * Revenue on the Overview: collections over the selected dates, payment volumes, and the last day
 * against the day before. Rendered only for roles holding REVENUE_DASHBOARD; the API refuses the
 * figures to anyone else.
 */
export async function RevenueAnalyticsSection({ filters }: { filters: AnalyticsFilters }) {
  const result = await getDashboardRevenue(filters);
  if (!result.success) return <SectionError message={result.message} requestId={result.requestId} />;
  const { context, collections, dayComparison } = result.data;
  const period = periodLabel(context);
  const comparedWith = `Compared with ${dateRangeLabel(context.previousFrom, context.previousTo)}`;
  const totals = collections.status === "AVAILABLE" ? collections.data : null;

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        {context.routerName ?? "All routers"} · {period}
        {context.period !== "CUSTOM" && <> · {dateRangeLabel(context.from, context.to)}</>} ({context.timezone}) · Successful
        payments only, net of refunds
      </p>

      {totals && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Collected" toggle detail={<DeltaBadge deltaPercent={totals.deltaPercent} comparison={totals.comparison} />}>
            <Amount value={totals.amount} currency={totals.currency} />
          </Tile>
          <Tile label="Previous" detail={dateRangeLabel(context.previousFrom, context.previousTo)}>
            <Amount value={totals.previousAmount} currency={totals.currency} />
          </Tile>
          <Tile label="Payments" detail={`${formatCount(totals.previousPayments)} before`}>
            {formatCount(totals.payments)}
          </Tile>
          <Tile label="Average payment" detail={period}>
            {totals.averagePayment == null ? "—" : <Amount value={totals.averagePayment} currency={totals.currency} />}
          </Tile>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PanelCard
          className="lg:col-span-2"
          title={context.interval === "HOUR" ? "Revenue by hour" : "Daily revenue"}
          period={period}
          helper={`${comparedWith}. Money actually collected.`}
          action={totals && <DeltaBadge deltaPercent={totals.deltaPercent} comparison={totals.comparison} />}
        >
          <PanelBody panel={collections}>{(data) => <DailyRevenueBody collections={data} />}</PanelBody>
        </PanelCard>

        <PanelCard title="Payment trend" period={period} helper={`Payments received and the amount they brought. ${comparedWith}.`}>
          <PanelBody panel={collections}>{(data) => <PaymentTrendBody collections={data} />}</PanelBody>
        </PanelCard>

        <PanelCard
          title="Day against the day before"
          helper={
            dayComparison.data?.inProgress
              ? "Today so far against yesterday up to the same time of day"
              : "The last selected day against the day before it"
          }
        >
          <PanelBody panel={dayComparison}>{(data) => <DayComparisonBody day={data} />}</PanelBody>
        </PanelCard>
      </div>
    </div>
  );
}

function Tile({
  label,
  toggle = false,
  detail,
  children,
}: {
  label: string;
  toggle?: boolean;
  detail: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        {toggle && <AmountsToggle />}
      </div>
      <p className="mt-2 truncate text-2xl font-semibold tabular-nums text-foreground">{children}</p>
      <div className="mt-1 truncate text-xs text-muted-foreground">{detail}</div>
    </div>
  );
}

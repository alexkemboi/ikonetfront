"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Amount, useAmountsHidden } from "@/components/analytics/AmountsVisibility";
import { ComparisonChart } from "@/components/analytics/ComparisonChart";
import { bucketTitle, DeltaBadge, Totals } from "@/components/analytics/TrendPanels";
import { dateRangeLabel, formatCompact, formatCount, formatMoney } from "@/lib/analytics/format";
import type { Collections, DayComparison } from "@/lib/types/analytics";

/*
 * The Overview's revenue charts. Every figure is money actually collected (successful payments,
 * net of processed refunds), as GET /dashboard/revenue sends it. Each chart has one axis: payment
 * counts and amounts are two charts on the same time line, never one chart with two scales.
 */

const amountOf = (value: string | null | undefined) => (value == null ? 0 : Number.parseFloat(value) || 0);

/** Money collected per day (per hour for one day), against the comparison dates. */
export function DailyRevenueBody({ collections }: { collections: Collections }) {
  const money = (value: string | null) => <Amount value={value} currency={collections.currency} />;
  return (
    <>
      <ComparisonChart
        money
        height={260}
        currentLabel="Collected"
        previousLabel="Comparison dates"
        format={(value) => formatMoney(value.toFixed(2), collections.currency)}
        formatAxis={formatCompact}
        points={collections.points.map((point) => ({
          label: point.label,
          title: bucketTitle(point.bucketStart, collections.interval),
          previousTitle: bucketTitle(point.previousBucketStart, collections.interval),
          current: amountOf(point.amount),
          previous: amountOf(point.previousAmount),
        }))}
      />
      <Totals
        items={[
          { label: "Collected", value: money(collections.amount) },
          { label: "Prev", value: money(collections.previousAmount) },
          { label: "Average payment", value: collections.averagePayment == null ? "—" : money(collections.averagePayment) },
          {
            label: collections.interval === "HOUR" ? "Best hour" : "Best day",
            value: collections.best ? (
              <>
                {money(collections.best.amount)}
                <span className="ml-1 font-normal text-muted-foreground">{collections.best.label}</span>
              </>
            ) : (
              "—"
            ),
          },
        ]}
      />
    </>
  );
}

/** How many payments came in, and how much they brought, per bucket: two charts on one time line. */
export function PaymentTrendBody({ collections }: { collections: Collections }) {
  const hidden = useAmountsHidden();
  const points = collections.points.map((point) => ({
    label: point.label,
    title: bucketTitle(point.bucketStart, collections.interval),
    previousTitle: bucketTitle(point.previousBucketStart, collections.interval),
    current: point.payments,
    previous: point.previousPayments,
  }));
  const amounts = collections.points.map((point) => ({
    label: point.label,
    title: bucketTitle(point.bucketStart, collections.interval) ?? point.label,
    amount: amountOf(point.amount),
  }));

  return (
    <>
      <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Payments received</p>
      <ComparisonChart
        height={180}
        currentLabel="Payments"
        previousLabel="Comparison dates"
        format={(value) => `${formatCount(value)} ${value === 1 ? "payment" : "payments"}`}
        formatAxis={formatCompact}
        points={points}
      />
      <p className="mb-1 mt-4 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Amount collected</p>
      <div style={{ height: 140 }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={amounts} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
            <YAxis
              width={48}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tickFormatter={(value: number) => (hidden ? "" : formatCompact(value))}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const point = payload[0].payload as (typeof amounts)[number];
                return (
                  <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                    <p className="font-medium">{point.title}</p>
                    <p className="mt-1 tabular-nums">
                      {hidden ? "••••" : formatMoney(point.amount.toFixed(2), collections.currency)}
                    </p>
                  </div>
                );
              }}
            />
            <Line
              dataKey="amount"
              name="Amount collected"
              type="linear"
              stroke="var(--viz-1)"
              strokeWidth={2}
              dot={amounts.length <= 31 ? { r: 3, fill: "var(--viz-1)", stroke: "var(--card)", strokeWidth: 2 } : false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <Totals
        items={[
          { label: "Payments", value: formatCount(collections.payments) },
          {
            label: "Prev",
            value: formatCount(collections.previousPayments),
          },
          {
            label: "Change",
            value:
              collections.paymentsDeltaPercent == null ? (
                "—"
              ) : (
                <DeltaBadge
                  deltaPercent={collections.paymentsDeltaPercent}
                  comparison={
                    collections.payments > collections.previousPayments
                      ? "UP"
                      : collections.payments < collections.previousPayments
                        ? "DOWN"
                        : "FLAT"
                  }
                />
              ),
          },
          { label: "Amount", value: <Amount value={collections.amount} currency={collections.currency} /> },
        ]}
      />
    </>
  );
}

const shortDay = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

/** The last selected day against the day before: headline amounts, the change, and the day's running total. */
export function DayComparisonBody({ day }: { day: DayComparison }) {
  const hidden = useAmountsHidden();
  const money = (value: string | null) => <Amount value={value} currency={day.currency} />;
  const dayLabel = day.inProgress ? "Today so far" : shortDay(day.date);
  const previousLabel = day.inProgress ? "Yesterday" : shortDay(day.previousDate);
  const base = day.comparedWith === "SAME_TIME" ? day.previousSameTimeAmount : day.previousAmount;
  const points = day.hours.map((hour) => ({
    label: hour.label,
    current: hour.cumulative == null ? null : amountOf(hour.cumulative),
    previous: amountOf(hour.previousCumulative),
  }));

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{dayLabel}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{money(day.amount)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatCount(day.payments)} {day.payments === 1 ? "payment" : "payments"}
          </p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            {previousLabel}
            {day.comparedWith === "SAME_TIME" ? " by this time" : ""}
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-muted-foreground">{money(base)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {day.comparedWith === "SAME_TIME" ? (
              <>
                {formatCount(day.previousSameTimePayments)} payments · whole day {money(day.previousAmount)}
              </>
            ) : (
              <>
                {formatCount(day.previousPayments)} {day.previousPayments === 1 ? "payment" : "payments"}
              </>
            )}
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {day.comparison === "NO_PREVIOUS" ? (
          `Nothing was collected on ${previousLabel.toLowerCase()}${day.comparedWith === "SAME_TIME" ? " by this time" : ""} to compare with.`
        ) : (
          <>
            <DeltaBadge deltaPercent={day.deltaPercent} comparison={day.comparison} />{" "}
            {day.comparison === "FLAT" ? "the same as" : day.comparison === "UP" ? "more than" : "less than"}{" "}
            {previousLabel.toLowerCase()}
            {day.comparedWith === "SAME_TIME" ? " up to the same time" : ""} ({dateRangeLabel(day.previousDate, day.previousDate)})
          </>
        )}
      </p>

      <p className="mb-1 mt-4 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Running total through the day</p>
      <div style={{ height: 180 }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
            <YAxis
              width={48}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tickFormatter={(value: number) => (hidden ? "" : formatCompact(value))}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const point = payload[0].payload as (typeof points)[number];
                const show = (value: number) => (hidden ? "••••" : formatMoney(value.toFixed(2), day.currency));
                return (
                  <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                    <p className="font-medium">By {point.label}</p>
                    {point.current != null && (
                      <p className="mt-1 flex items-center gap-2">
                        <span className="h-0.5 w-2" style={{ background: "var(--viz-1)" }} />
                        {dayLabel}: <span className="tabular-nums">{show(point.current)}</span>
                      </p>
                    )}
                    <p className="flex items-center gap-2 text-muted-foreground">
                      <span className="h-0.5 w-2" style={{ background: "var(--viz-previous)" }} />
                      {previousLabel}: <span className="tabular-nums">{show(point.previous)}</span>
                    </p>
                  </div>
                );
              }}
            />
            <Line dataKey="previous" name={previousLabel} type="monotone" stroke="var(--viz-previous)" strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line dataKey="current" name={dayLabel} type="monotone" stroke="var(--viz-1)" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-3.5" style={{ background: "var(--viz-1)" }} />
          {dayLabel}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-3.5" style={{ background: "var(--viz-previous)" }} />
          {previousLabel}
        </li>
      </ul>
    </>
  );
}

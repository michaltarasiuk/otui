import { RGBA } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import { ErrorBoundary } from "#ui/ErrorBoundary.tsx";
import { LineChart } from "#ui/LineChart.tsx";
import { Section } from "#ui/Section.tsx";
import { THEME } from "#ui/theme.ts";
import { formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { MINUTE_MS } from "#utils/time.ts";

import { counterIntervals, distributionIntervals } from "./intervals.ts";
import { isDelta, type Metric } from "./metric.ts";
import { seriesPointsQuery } from "./metricQueries.ts";
import { formatMetricRate, formatMetricValue } from "./metricValue.ts";
import type { DistributionPoint, NumberPoint, Series, SeriesPoints } from "./series.ts";
import { type ChartWindow, gapSlots, meanLine, quantileLines, rateLine } from "./seriesLines.ts";
import { type Percentile, PERCENTILES, QUANTILES } from "./seriesStats.ts";

const MIN_WINDOW_MS = MINUTE_MS;

const black = RGBA.fromHex("#000000");
const white = RGBA.fromHex("#FFFFFF");
const PERCENTILE_SHADES = {
  p50: { toward: black, amount: 0.4 },
  p95: { toward: black, amount: 0 },
  p99: { toward: white, amount: 0.5 },
} satisfies Record<Percentile, { toward: RGBA; amount: number }>;

function percentileColor(color: string, percentile: Percentile) {
  const { r, g, b } = RGBA.fromHex(color);
  const { toward, amount } = PERCENTILE_SHADES[percentile];
  return RGBA.fromValues(
    r + (toward.r - r) * amount,
    g + (toward.g - g) * amount,
    b + (toward.b - b) * amount,
  );
}

function runningTotals(points: NumberPoint[]) {
  let total = 0;
  return points.map(({ time, value }) => {
    total += value;
    return { time, value: total };
  });
}

function distributionLines(
  points: DistributionPoint[],
  delta: boolean,
  color: string,
  window: ChartWindow,
) {
  const intervals = distributionIntervals(points, delta);
  const quantiles = PERCENTILES.map((percentile) => QUANTILES[percentile]);
  const lines = quantileLines(intervals, quantiles, window);
  const endTimes = intervals.map((interval) => interval.end);
  return {
    lines: PERCENTILES.map((percentile, index) => ({
      color: percentileColor(color, percentile),
      values: lines[index] ?? [],
    })),
    gapSlots: gapSlots(endTimes, window),
  };
}

function counterLines(points: NumberPoint[], delta: boolean, color: string, window: ChartWindow) {
  const intervals = counterIntervals(points, delta);
  const endTimes = intervals.map((interval) => interval.end);
  return {
    lines: [{ color, values: rateLine(intervals, window) }],
    gapSlots: gapSlots(endTimes, window),
  };
}

function valueLines(points: NumberPoint[], delta: boolean, color: string, window: ChartWindow) {
  const samples = delta ? runningTotals(points) : points;
  const sampleTimes = samples.map((sample) => sample.time);
  return {
    lines: [{ color, values: meanLine(samples, window) }],
    gapSlots: gapSlots(sampleTimes, window),
  };
}

function chartLines(
  metric: Metric,
  seriesPoints: SeriesPoints,
  color: string,
  window: ChartWindow,
) {
  const delta = isDelta(metric);
  if (seriesPoints.kind === "distribution") {
    return distributionLines(seriesPoints.points, delta, color, window);
  }
  return metric.type === "counter"
    ? counterLines(seriesPoints.points, delta, color, window)
    : valueLines(seriesPoints.points, delta, color, window);
}

function chartTitle(metric: Metric) {
  switch (metric.type) {
    case "counter":
      return "Rate";
    case "histogram":
    case "exponential_histogram":
      return "Percentiles";
    default:
      return "Value";
  }
}

interface PercentileLegendProps {
  color: string;
}

function PercentileLegend({ color }: PercentileLegendProps) {
  return (
    <box flexDirection="row" gap={2}>
      {PERCENTILES.map((percentile) => (
        <text key={percentile} fg={THEME.textMuted}>
          <span fg={percentileColor(color, percentile)}>•</span> {percentile}
        </text>
      ))}
    </box>
  );
}

function PointsError() {
  return <text fg={THEME.textError}>Failed to load data points</text>;
}

interface SeriesPlotProps {
  metric: Metric;
  series: Series;
  color: string;
  firstTime: number;
  windowMs?: number;
}

function SeriesPlot({ metric, series, color, firstTime, windowMs }: SeriesPlotProps) {
  const connection = useConnection();
  const { data, dataUpdatedAt, isError } = useSuspenseQuery(
    seriesPointsQuery(connection, metric, series.series_id),
  );

  if (isError) {
    return <PointsError />;
  }

  const end = dataUpdatedAt;
  const start = isDefined(windowMs) ? end - windowMs : Math.min(firstTime, end - MIN_WINDOW_MS);

  return (
    <LineChart
      height={8}
      includeZero={metric.type !== "gauge" && metric.type !== "updowncounter"}
      startLabel={formatTime(start)}
      endLabel="now"
      formatValue={(value) =>
        metric.type === "counter"
          ? formatMetricRate(value, metric.unit)
          : formatMetricValue(value, metric.unit)
      }
      getLines={(slotCount) => chartLines(metric, data, color, { start, end, slotCount })}
    />
  );
}

interface SeriesChartProps {
  metric: Metric;
  series: Series;
  color: string;
  firstTime: number;
  windowMs?: number;
}

export function SeriesChart({ metric, series, color, firstTime, windowMs }: SeriesChartProps) {
  const title = isDefined(windowMs)
    ? `${chartTitle(metric)} · last ${windowMs / MINUTE_MS} min`
    : chartTitle(metric);

  return (
    <Section title={title}>
      {series.stats.kind === "distribution" && <PercentileLegend color={color} />}
      <ErrorBoundary fallback={<PointsError />}>
        <SeriesPlot
          metric={metric}
          series={series}
          color={color}
          firstTime={firstTime}
          windowMs={windowMs}
        />
      </ErrorBoundary>
    </Section>
  );
}

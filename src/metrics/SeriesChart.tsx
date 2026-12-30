import { RGBA } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import { LineChart } from "#ui/LineChart.tsx";
import { QueryErrorBoundary } from "#ui/QueryErrorBoundary.tsx";
import { Section } from "#ui/Section.tsx";
import { THEME } from "#ui/theme.ts";
import { assertNever } from "#utils/error.ts";
import { formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { MINUTE_MS } from "#utils/time.ts";

import { getCounterIntervals, getDistributionIntervals } from "./intervals.ts";
import { isDeltaMetric, type Metric } from "./metric.ts";
import { seriesPointsOptions } from "./metricQueries.ts";
import { formatMetricRate, formatMetricValue } from "./metricValue.ts";
import type { DistributionPoint, NumberPoint, Series, SeriesPoints } from "./series.ts";
import {
  type ChartWindow,
  getMaxGap,
  getAverageLine,
  getQuantileLines,
  getRateLine,
} from "./seriesLines.ts";
import { type Percentile, PERCENTILES, QUANTILES } from "./seriesStats.ts";

const MIN_WINDOW_MS = MINUTE_MS;

const BLACK = RGBA.fromHex("#000000");
const WHITE = RGBA.fromHex("#FFFFFF");
const PERCENTILE_SHADES = {
  p50: { mixWith: BLACK, amount: 0.4 },
  p95: { mixWith: BLACK, amount: 0 },
  p99: { mixWith: WHITE, amount: 0.5 },
} satisfies Record<Percentile, { mixWith: RGBA; amount: number }>;

function getPercentileColor(color: string, percentile: Percentile) {
  const { r, g, b } = RGBA.fromHex(color);
  const { mixWith, amount } = PERCENTILE_SHADES[percentile];
  return RGBA.fromValues(
    r + (mixWith.r - r) * amount,
    g + (mixWith.g - g) * amount,
    b + (mixWith.b - b) * amount,
  );
}

function getRunningTotals(points: NumberPoint[]) {
  let total = 0;
  return points.map(({ time, value }) => {
    total += value;
    return { time, value: total };
  });
}

function getDistributionLines(
  points: DistributionPoint[],
  isDelta: boolean,
  color: string,
  window: ChartWindow,
) {
  const intervals = getDistributionIntervals(points, isDelta);
  const quantiles = PERCENTILES.map((percentile) => QUANTILES[percentile]);
  const lines = getQuantileLines(intervals, quantiles, window);
  const endTimes = intervals.map((interval) => interval.end);
  return {
    lines: PERCENTILES.map((percentile, i) => ({
      color: getPercentileColor(color, percentile),
      values: lines[i] ?? [],
    })),
    maxGap: getMaxGap(endTimes, window),
  };
}

function getCounterLines(
  points: NumberPoint[],
  isDelta: boolean,
  color: string,
  window: ChartWindow,
) {
  const intervals = getCounterIntervals(points, isDelta);
  const endTimes = intervals.map((interval) => interval.end);
  return {
    lines: [{ color, values: getRateLine(intervals, window) }],
    maxGap: getMaxGap(endTimes, window),
  };
}

function getValueLines(
  points: NumberPoint[],
  isDelta: boolean,
  color: string,
  window: ChartWindow,
) {
  const samples = isDelta ? getRunningTotals(points) : points;
  const sampleTimes = samples.map((sample) => sample.time);
  return {
    lines: [{ color, values: getAverageLine(samples, window) }],
    maxGap: getMaxGap(sampleTimes, window),
  };
}

function getChartLines(
  metric: Metric,
  seriesPoints: SeriesPoints,
  color: string,
  window: ChartWindow,
) {
  const isDelta = isDeltaMetric(metric);
  if (seriesPoints.kind === "distribution") {
    return getDistributionLines(seriesPoints.points, isDelta, color, window);
  }
  return metric.type === "counter"
    ? getCounterLines(seriesPoints.points, isDelta, color, window)
    : getValueLines(seriesPoints.points, isDelta, color, window);
}

function getChartTitle(metric: Metric) {
  switch (metric.type) {
    case "counter":
      return "Rate";
    case "histogram":
    case "exponential_histogram":
      return "Percentiles";
    case "gauge":
    case "updowncounter":
      return "Value";
    default:
      return assertNever(metric.type);
  }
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
    ? `${getChartTitle(metric)} · last ${windowMs / MINUTE_MS} min`
    : getChartTitle(metric);

  return (
    <Section
      title={title}
      legend={series.stats.kind === "distribution" && <PercentileLegend color={color} />}
    >
      <QueryErrorBoundary fallback={<PointsError />}>
        <SeriesPlot
          metric={metric}
          series={series}
          color={color}
          firstTime={firstTime}
          windowMs={windowMs}
        />
      </QueryErrorBoundary>
    </Section>
  );
}

interface PercentileLegendProps {
  color: string;
}

function PercentileLegend({ color }: PercentileLegendProps) {
  return (
    <box flexDirection="row" gap={2}>
      {PERCENTILES.map((percentile) => (
        <text key={percentile} fg={THEME.textMuted}>
          <span fg={getPercentileColor(color, percentile)}>•</span> {percentile}
        </text>
      ))}
    </box>
  );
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
    seriesPointsOptions(connection, metric, series.series_id),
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
      getLines={(slotCount) => getChartLines(metric, data, color, { start, end, slotCount })}
    />
  );
}

function PointsError() {
  return <text fg={THEME.textError}>Failed to load data points</text>;
}

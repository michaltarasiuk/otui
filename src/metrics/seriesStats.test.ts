import { describe, expect, test } from "bun:test";

import type { Metric, MetricType } from "./metric.ts";
import { HistogramSeries, NumberSeries } from "./series.ts";
import { hasStopped, formatSeriesStats, getSeriesSummary } from "./seriesStats.ts";

const seriesFields = {
  series_id: "1",
  scope_id: "1",
  scope_name: null,
  scope_version: null,
  attributes: [],
  resource_attributes: [],
  first_time: new Date(0),
  last_time: new Date(0),
  gap_ms: null,
};

function createMetric(
  type: MetricType,
  name: string,
  unit: string,
  temporality: number | null = 2,
): Metric {
  return {
    metric_id: "1",
    type,
    temporality,
    name,
    unit,
    service_name: "service-a",
    description: "",
    last_time: 0,
    series_count: 1,
  };
}

function createPoint(seconds: number, value: number, startSeconds = 0) {
  return { time: new Date(seconds * 1000), start_time: new Date(startSeconds * 1000), value };
}

describe("formatSeriesStats", () => {
  test("shows a gauge's last, lowest, and highest values in its unit", () => {
    const series = NumberSeries.parse({
      ...seriesFields,
      stats: { value: 1536, min: 512, max: 2048, latest_points: [] },
    });

    expect(formatSeriesStats(createMetric("gauge", "metric.a", "By", null), series)).toEqual({
      Last: "1.5 KiB",
      Min: "512 B",
      Max: "2.0 KiB",
    });
  });

  test("shows a cumulative counter's rate over the last export", () => {
    const series = NumberSeries.parse({
      ...seriesFields,
      stats: {
        value: 150,
        min: 100,
        max: 150,
        latest_points: [createPoint(20, 150), createPoint(10, 100)],
      },
    });

    expect(formatSeriesStats(createMetric("counter", "metric.a", "{request}"), series)).toEqual({
      Rate: "5/s",
      Total: "150",
    });
  });

  test("shows a delta counter's rate from its last point", () => {
    const series = NumberSeries.parse({
      ...seriesFields,
      stats: {
        value: 70,
        min: 30,
        max: 70,
        latest_points: [createPoint(20, 40, 10), createPoint(10, 30)],
      },
    });

    expect(formatSeriesStats(createMetric("counter", "metric.a", "{request}", 1), series)).toEqual({
      Rate: "4/s",
      Total: "70",
    });
  });

  test("shows a dash for the rate before a cumulative counter's second export", () => {
    const series = NumberSeries.parse({
      ...seriesFields,
      stats: { value: 100, min: 100, max: 100, latest_points: [createPoint(10, 100)] },
    });

    expect(formatSeriesStats(createMetric("counter", "metric.a", "{request}"), series)).toEqual({
      Rate: "-",
      Total: "100",
    });
  });

  test("shows a histogram's count, percentiles, and max", () => {
    const series = HistogramSeries.parse({
      ...seriesFields,
      stats: {
        count: 10,
        sum: null,
        min: 12,
        max: 80,
        bounds: [10, 20, 50],
        bucket_counts: [0, 4, 4, 2],
      },
    });

    expect(formatSeriesStats(createMetric("histogram", "metric.a", "ms"), series)).toEqual({
      Count: "10",
      p50: "27.5ms",
      p95: "72.5ms",
      p99: "78.5ms",
      Max: "80.0ms",
    });
  });

  test("shows a dash for percentiles when the buckets cannot place them", () => {
    const series = HistogramSeries.parse({
      ...seriesFields,
      stats: { count: 5, sum: null, min: null, max: null, bounds: [], bucket_counts: [5] },
    });

    expect(formatSeriesStats(createMetric("histogram", "metric.a", "ms"), series)).toEqual({
      Count: "5",
      p50: "-",
      p95: "-",
      p99: "-",
      Max: "-",
    });
  });
});

describe("getSeriesSummary", () => {
  test("gives a counter's latest rate per second and its total", () => {
    const series = NumberSeries.parse({
      ...seriesFields,
      stats: {
        value: 150,
        min: 100,
        max: 150,
        latest_points: [createPoint(20, 150), createPoint(10, 100)],
      },
    });

    expect(getSeriesSummary(createMetric("counter", "metric.a", "{request}"), series)).toEqual({
      rate_per_second: 5,
      total: 150,
    });
  });

  test("gives a histogram's count, sum, min, max, and percentiles", () => {
    const series = HistogramSeries.parse({
      ...seriesFields,
      stats: {
        count: 10,
        sum: 400,
        min: 12,
        max: 80,
        bounds: [10, 20, 50],
        bucket_counts: [0, 4, 4, 2],
      },
    });

    expect(getSeriesSummary(createMetric("histogram", "metric.a", "ms"), series)).toEqual({
      count: 10,
      sum: 400,
      min: 12,
      max: 80,
      p50: 27.5,
      p95: 72.5,
      p99: 78.5,
    });
  });
});

describe("hasStopped", () => {
  const series = NumberSeries.parse({
    ...seriesFields,
    last_time: new Date(30_000),
    gap_ms: 10_000,
    stats: { value: 1, min: 1, max: 1, latest_points: [] },
  });

  test("stops a series after three missed exports", () => {
    expect(hasStopped(series, 60_000)).toBe(false);
    expect(hasStopped(series, 60_001)).toBe(true);
  });

  test("never stops a series with a single point", () => {
    expect(hasStopped({ ...series, gap_ms: null }, 600_000)).toBe(false);
  });
});

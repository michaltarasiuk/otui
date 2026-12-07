import { describe, expect, test } from "bun:test";

import type { Metric, MetricType } from "#metrics/metric.ts";
import { HistogramSeries, NumberSeries } from "#metrics/series.ts";

import { hasStopped, seriesStats, seriesSummary, statLabels } from "./series-stats.ts";

const seriesIdentity = {
  series_id: "1",
  scope_id: "1",
  scope_name: null,
  scope_version: null,
  attributes: [],
  resource_attributes: [],
  first_time: new Date(0),
  last_time: new Date(0),
  spacing_ms: null,
};

function metric(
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

function point(seconds: number, value: number, startSeconds = 0) {
  return { time: new Date(seconds * 1000), start_time: new Date(startSeconds * 1000), value };
}

test("lists the stats that suit each metric type", () => {
  expect(statLabels("gauge")).toEqual(["Last", "Min", "Max"]);
  expect(statLabels("counter")).toEqual(["Rate", "Total"]);
  expect(statLabels("histogram")).toEqual(["Count", "p50", "p95", "p99", "Max"]);
});

describe("seriesStats", () => {
  test("shows a gauge's last, lowest, and highest values in its unit", () => {
    const series = NumberSeries.parse({
      ...seriesIdentity,
      stats: { value: 1536, min: 512, max: 2048, latest_points: [] },
    });

    expect(seriesStats(metric("gauge", "metric.a", "By", null), series)).toEqual([
      "1.5 KiB",
      "512 B",
      "2.0 KiB",
    ]);
  });

  test("shows a cumulative counter's rate over the last export", () => {
    const series = NumberSeries.parse({
      ...seriesIdentity,
      stats: { value: 150, min: 100, max: 150, latest_points: [point(20, 150), point(10, 100)] },
    });

    expect(seriesStats(metric("counter", "metric.a", "{request}"), series)).toEqual(["5/s", "150"]);
  });

  test("shows a delta counter's rate from its last point", () => {
    const series = NumberSeries.parse({
      ...seriesIdentity,
      stats: { value: 70, min: 30, max: 70, latest_points: [point(20, 40, 10), point(10, 30)] },
    });

    expect(seriesStats(metric("counter", "metric.a", "{request}", 1), series)).toEqual([
      "4/s",
      "70",
    ]);
  });

  test("leaves the rate blank before a cumulative counter's second export", () => {
    const series = NumberSeries.parse({
      ...seriesIdentity,
      stats: { value: 100, min: 100, max: 100, latest_points: [point(10, 100)] },
    });

    expect(seriesStats(metric("counter", "metric.a", "{request}"), series)).toEqual(["", "100"]);
  });

  test("shows a histogram's count, percentiles, and max", () => {
    const series = HistogramSeries.parse({
      ...seriesIdentity,
      stats: {
        count: 10,
        sum: null,
        min: 12,
        max: 80,
        bounds: [10, 20, 50],
        bucket_counts: [0, 4, 4, 2],
      },
    });

    expect(seriesStats(metric("histogram", "metric.a", "ms"), series)).toEqual([
      "10",
      "27.5ms",
      "72.5ms",
      "78.5ms",
      "80.0ms",
    ]);
  });

  test("leaves percentiles blank when the buckets cannot place them", () => {
    const series = HistogramSeries.parse({
      ...seriesIdentity,
      stats: { count: 5, sum: null, min: null, max: null, bounds: [], bucket_counts: [5] },
    });

    expect(seriesStats(metric("histogram", "metric.a", "ms"), series)).toEqual([
      "5",
      "",
      "",
      "",
      "",
    ]);
  });
});

describe("seriesSummary", () => {
  test("gives a counter's latest rate per second and its total", () => {
    const series = NumberSeries.parse({
      ...seriesIdentity,
      stats: { value: 150, min: 100, max: 150, latest_points: [point(20, 150), point(10, 100)] },
    });

    expect(seriesSummary(metric("counter", "metric.a", "{request}"), series)).toEqual({
      rate_per_second: 5,
      total: 150,
    });
  });

  test("gives a gauge's last, lowest, and highest values", () => {
    const series = NumberSeries.parse({
      ...seriesIdentity,
      stats: { value: 1536, min: 512, max: 2048, latest_points: [] },
    });

    expect(seriesSummary(metric("gauge", "metric.a", "By", null), series)).toEqual({
      last: 1536,
      min: 512,
      max: 2048,
    });
  });

  test("gives a histogram's count, sum, extremes, and percentiles", () => {
    const series = HistogramSeries.parse({
      ...seriesIdentity,
      stats: {
        count: 10,
        sum: 400,
        min: 12,
        max: 80,
        bounds: [10, 20, 50],
        bucket_counts: [0, 4, 4, 2],
      },
    });

    expect(seriesSummary(metric("histogram", "metric.a", "ms"), series)).toEqual({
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
    ...seriesIdentity,
    last_time: new Date(30_000),
    spacing_ms: 10_000,
    stats: { value: 1, min: 1, max: 1, latest_points: [] },
  });

  test("stops a series after three missed exports", () => {
    expect(hasStopped(series, 60_000)).toBe(false);
    expect(hasStopped(series, 60_001)).toBe(true);
  });

  test("never stops a series with a single point", () => {
    expect(hasStopped({ ...series, spacing_ms: null }, 600_000)).toBe(false);
  });
});

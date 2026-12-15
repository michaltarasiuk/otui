import type { DuckDBConnection } from "@duckdb/node-api";

import exponentialHistogramPoints from "#metrics/sql/exponentialHistogramPoints.sql" with { type: "text" };
import exponentialHistogramSeries from "#metrics/sql/exponentialHistogramSeries.sql" with { type: "text" };
import histogramPoints from "#metrics/sql/histogramPoints.sql" with { type: "text" };
import histogramSeries from "#metrics/sql/histogramSeries.sql" with { type: "text" };
import metricCount from "#metrics/sql/metricCount.sql" with { type: "text" };
import metricList from "#metrics/sql/metricList.sql" with { type: "text" };
import numberPoints from "#metrics/sql/numberPoints.sql" with { type: "text" };
import numberSeries from "#metrics/sql/numberSeries.sql" with { type: "text" };
import seriesExemplars from "#metrics/sql/seriesExemplars.sql" with { type: "text" };
import { readRows, readTotalCount } from "#telemetry/rows.ts";
import { searchParams } from "#telemetry/search.ts";
import { assertNever } from "#utils/error.ts";
import { sortParams } from "#utils/sort.ts";

import { BY_NAME, Metric, type MetricSort } from "./metric.ts";
import {
  Exemplar,
  ExponentialHistogramPoint,
  ExponentialHistogramSeries,
  HistogramPoint,
  HistogramSeries,
  NumberPoint,
  NumberSeries,
  type SeriesPoints,
} from "./series.ts";

const EXEMPLAR_LIMIT = 10;

function metricIdentity(metric: Metric) {
  return {
    name: metric.name,
    unit: metric.unit,
    serviceName: metric.service_name,
    temporality: metric.temporality,
  };
}

export interface MetricListView {
  search: string;
  sort: MetricSort;
}

export function readMetrics(
  connection: DuckDBConnection,
  { search, sort }: MetricListView,
  limit: number,
) {
  const params = {
    ...searchParams(search),
    ...sortParams(sort),
    limit,
    name: null,
    serviceName: null,
  };
  return readRows(connection, metricList, params, Metric);
}

export function readMetricsByName(
  connection: DuckDBConnection,
  name: string,
  serviceName: string | undefined,
) {
  const params = {
    ...searchParams(""),
    ...sortParams(BY_NAME),
    limit: null,
    name,
    serviceName: serviceName ?? null,
  };
  return readRows(connection, metricList, params, Metric);
}

export function readMetricCount(connection: DuckDBConnection) {
  return readTotalCount(connection, metricCount);
}

export async function readSeries(
  connection: DuckDBConnection,
  metric: Metric,
  windowStartMs?: number,
) {
  const params = { ...metricIdentity(metric), windowStartMs: windowStartMs ?? null };
  switch (metric.type) {
    case "gauge":
    case "counter":
    case "updowncounter":
      return readRows(connection, numberSeries, { ...params, type: metric.type }, NumberSeries);
    case "histogram":
      return readRows(connection, histogramSeries, params, HistogramSeries);
    case "exponential_histogram":
      return readRows(connection, exponentialHistogramSeries, params, ExponentialHistogramSeries);
    default:
      return assertNever(metric.type);
  }
}

export async function readSeriesPoints(
  connection: DuckDBConnection,
  metric: Metric,
  seriesId: string,
): Promise<SeriesPoints> {
  const params = { ...metricIdentity(metric), seriesId };
  switch (metric.type) {
    case "gauge":
    case "counter":
    case "updowncounter": {
      const numberParams = { ...params, type: metric.type };
      const points = await readRows(connection, numberPoints, numberParams, NumberPoint);
      return { kind: "number", points };
    }
    case "histogram": {
      const points = await readRows(connection, histogramPoints, params, HistogramPoint);
      return { kind: "distribution", points };
    }
    case "exponential_histogram": {
      const points = await readRows(
        connection,
        exponentialHistogramPoints,
        params,
        ExponentialHistogramPoint,
      );
      return { kind: "distribution", points };
    }
    default:
      return assertNever(metric.type);
  }
}

export function readExemplars(
  connection: DuckDBConnection,
  metric: Metric,
  seriesId: string,
  windowStartMs?: number,
) {
  const params = {
    ...metricIdentity(metric),
    type: metric.type,
    seriesId,
    windowStartMs: windowStartMs ?? null,
    limit: EXEMPLAR_LIMIT,
  };
  return readRows(connection, seriesExemplars, params, Exemplar);
}

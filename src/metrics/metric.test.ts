import { expect, test } from "bun:test";

import { isDeltaMetric, type Metric, getTemporalityLabel } from "./metric.ts";

function createMetric(temporality: number | null): Metric {
  return {
    metric_id: "1",
    type: "counter",
    temporality,
    name: "metric.a",
    unit: "{request}",
    service_name: "service-a",
    description: "",
    last_time: 0,
    series_count: 1,
  };
}

test("reads OTLP aggregation temporality", () => {
  expect(isDeltaMetric(createMetric(1))).toBe(true);
  expect(isDeltaMetric(createMetric(2))).toBe(false);
  expect(getTemporalityLabel(createMetric(1))).toBe("delta");
  expect(getTemporalityLabel(createMetric(2))).toBe("cumulative");
});

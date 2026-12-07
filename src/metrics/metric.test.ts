import { expect, test } from "bun:test";

import { isDelta, type Metric, temporalityLabel } from "./metric.ts";

function withTemporality(temporality: number | null): Metric {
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
  expect(isDelta(withTemporality(1))).toBe(true);
  expect(isDelta(withTemporality(2))).toBe(false);
  expect(temporalityLabel(withTemporality(1))).toBe("delta");
  expect(temporalityLabel(withTemporality(2))).toBe("cumulative");
});

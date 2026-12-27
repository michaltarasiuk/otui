import { isDefined } from "#utils/isDefined.ts";

export const SPAN_KIND = { server: 2, client: 3, consumer: 5 } as const;
export const STATUS_CODE = { error: 2 } as const;
export const SEVERITY_NUMBER = { debug: 5, info: 9, warn: 13, error: 17, fatal: 21 } as const;
export const TEMPORALITY = { delta: 1, cumulative: 2 } as const;

const TRACE_ID_LENGTH = 32;
const SPAN_ID_LENGTH = 16;

function fakeId(digits: string, length: number) {
  if (!/^[0-9a-f]+$/.test(digits) || length % digits.length !== 0) {
    throw new Error(`Can't repeat "${digits}" into a ${length}-digit hex ID`);
  }
  return digits.repeat(length / digits.length);
}

export function fakeTraceId(digits: string) {
  return fakeId(digits, TRACE_ID_LENGTH);
}

export function fakeSpanId(digits: string) {
  return fakeId(digits, SPAN_ID_LENGTH);
}

function getIdFromSpan(span: object, length: number) {
  const hash = BigInt(Bun.hash(JSON.stringify(span)))
    .toString(16)
    .padStart(16, "0");
  return hash.repeat(length / hash.length);
}

export interface OtlpRequest {
  path: string;
  body: unknown;
}

type AttributeValue = string | number | boolean;
type AttributeMap = Record<string, AttributeValue>;

interface ScopeFixture {
  name: string;
  version?: string;
  attributes?: AttributeMap;
}

interface ResourceFixture {
  service: string;
  attributes?: AttributeMap;
  scope?: ScopeFixture;
}

interface SpanEventFixture {
  name: string;
  time?: Date;
  attributes?: AttributeMap;
}

interface SpanLinkFixture {
  traceId: string;
  spanId: string;
  attributes?: AttributeMap;
}

interface SpanFixture {
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
  name: string;
  kind?: number;
  start: Date;
  end: Date;
  status?: { code: number; message?: string };
  attributes?: AttributeMap;
  events?: SpanEventFixture[];
  links?: SpanLinkFixture[];
}

interface LogFixture {
  time?: Date;
  observedTime?: Date;
  severityNumber?: number;
  severityText?: string;
  eventName?: string;
  body?: AttributeValue | AttributeMap;
  attributes?: AttributeMap;
  traceId?: string;
  spanId?: string;
}

interface ExemplarFixture {
  time: Date;
  value: number;
  traceId?: string;
  spanId?: string;
}

interface DataPointFixture {
  start?: Date;
  time: Date;
  attributes?: AttributeMap;
  exemplars?: ExemplarFixture[];
}

interface NumberPointFixture extends DataPointFixture {
  value: number;
}

interface DistributionPointFixture extends DataPointFixture {
  count: number;
  sum?: number;
  min?: number;
  max?: number;
}

interface HistogramPointFixture extends DistributionPointFixture {
  bounds: number[];
  counts: number[];
}

interface ExponentialBucketsFixture {
  offset: number;
  counts: number[];
}

interface ExponentialHistogramPointFixture extends DistributionPointFixture {
  scale: number;
  zeroCount?: number;
  zeroThreshold?: number;
  positive?: ExponentialBucketsFixture;
  negative?: ExponentialBucketsFixture;
}

interface BaseMetricFixture {
  name: string;
  unit?: string;
  description?: string;
}

interface GaugeFixture extends BaseMetricFixture {
  gauge: NumberPointFixture[];
}

interface SumFixture extends BaseMetricFixture {
  sum: NumberPointFixture[];
  monotonic: boolean;
  temporality: number;
}

interface HistogramFixture extends BaseMetricFixture {
  histogram: HistogramPointFixture[];
  temporality: number;
}

interface ExponentialHistogramFixture extends BaseMetricFixture {
  exponentialHistogram: ExponentialHistogramPointFixture[];
  temporality: number;
}

type MetricFixture = GaugeFixture | SumFixture | HistogramFixture | ExponentialHistogramFixture;

function toAnyValue(value: AttributeValue) {
  switch (typeof value) {
    case "string":
      return { stringValue: value };
    case "boolean":
      return { boolValue: value };
    default:
      return Number.isInteger(value) ? { intValue: String(value) } : { doubleValue: value };
  }
}

function createKeyValues(attributes: AttributeMap = {}) {
  return Object.entries(attributes).map(([key, value]) => ({ key, value: toAnyValue(value) }));
}

function toUnixNano(time: Date | undefined) {
  return isDefined(time) ? String(BigInt(time.getTime()) * 1_000_000n) : undefined;
}

function toInt64(value: number) {
  return String(value);
}

function toInt64s(values: number[]) {
  return values.map((value) => toInt64(value));
}

function toNumberValue(value: number) {
  return Number.isInteger(value) ? { asInt: toInt64(value) } : { asDouble: value };
}

function createScope(fixture: ScopeFixture | undefined) {
  if (!isDefined(fixture)) {
    return undefined;
  }
  const { attributes, ...fields } = fixture;
  return { ...fields, attributes: createKeyValues(attributes) };
}

function createResource({ service, attributes }: ResourceFixture) {
  return { attributes: createKeyValues({ "service.name": service, ...attributes }) };
}

function createLogBody(body: LogFixture["body"]) {
  if (!isDefined(body)) {
    return undefined;
  }
  return typeof body === "object"
    ? { kvlistValue: { values: createKeyValues(body) } }
    : toAnyValue(body);
}

function createSpanEvent({ time, attributes, ...event }: SpanEventFixture) {
  return { ...event, timeUnixNano: toUnixNano(time), attributes: createKeyValues(attributes) };
}

function createSpanLink({ attributes, ...link }: SpanLinkFixture) {
  return { ...link, attributes: createKeyValues(attributes) };
}

function createSpan(service: string, fixture: SpanFixture) {
  const { traceId, spanId, start, end, attributes, events, links, ...fields } = fixture;
  const idFields = { service, name: fixture.name, start, end };
  return {
    ...fields,
    traceId: traceId ?? getIdFromSpan({ ...idFields, id: "trace" }, TRACE_ID_LENGTH),
    spanId: spanId ?? getIdFromSpan(idFields, SPAN_ID_LENGTH),
    startTimeUnixNano: toUnixNano(start),
    endTimeUnixNano: toUnixNano(end),
    attributes: createKeyValues(attributes),
    events: events?.map((event) => createSpanEvent(event)),
    links: links?.map((link) => createSpanLink(link)),
  };
}

function createLogRecord({ time, observedTime, body, attributes, ...log }: LogFixture) {
  return {
    ...log,
    timeUnixNano: toUnixNano(time),
    observedTimeUnixNano: toUnixNano(observedTime),
    body: createLogBody(body),
    attributes: createKeyValues(attributes),
  };
}

function createExemplar({ time, value, ...fields }: ExemplarFixture) {
  return { ...fields, timeUnixNano: toUnixNano(time), ...toNumberValue(value) };
}

function createDataPoint({ start, time, attributes, exemplars }: DataPointFixture) {
  return {
    startTimeUnixNano: toUnixNano(start),
    timeUnixNano: toUnixNano(time),
    attributes: createKeyValues(attributes),
    exemplars: exemplars?.map((item) => createExemplar(item)),
  };
}

function createDistributionPoint(point: DistributionPointFixture) {
  return {
    ...createDataPoint(point),
    count: toInt64(point.count),
    sum: point.sum,
    min: point.min,
    max: point.max,
  };
}

function createNumberPoint(point: NumberPointFixture) {
  return { ...createDataPoint(point), ...toNumberValue(point.value) };
}

function createHistogramPoint(point: HistogramPointFixture) {
  return {
    ...createDistributionPoint(point),
    explicitBounds: point.bounds,
    bucketCounts: toInt64s(point.counts),
  };
}

function createExponentialBuckets(buckets: ExponentialBucketsFixture | undefined) {
  return isDefined(buckets)
    ? { offset: buckets.offset, bucketCounts: toInt64s(buckets.counts) }
    : undefined;
}

function createExponentialHistogramPoint(point: ExponentialHistogramPointFixture) {
  return {
    ...createDistributionPoint(point),
    scale: point.scale,
    zeroCount: toInt64(point.zeroCount ?? 0),
    zeroThreshold: point.zeroThreshold,
    positive: createExponentialBuckets(point.positive),
    negative: createExponentialBuckets(point.negative),
  };
}

function createMetricData(fixture: MetricFixture) {
  if ("gauge" in fixture) {
    return { gauge: { dataPoints: fixture.gauge.map((point) => createNumberPoint(point)) } };
  }
  if ("sum" in fixture) {
    return {
      sum: {
        aggregationTemporality: fixture.temporality,
        isMonotonic: fixture.monotonic,
        dataPoints: fixture.sum.map((point) => createNumberPoint(point)),
      },
    };
  }
  if ("histogram" in fixture) {
    return {
      histogram: {
        aggregationTemporality: fixture.temporality,
        dataPoints: fixture.histogram.map((point) => createHistogramPoint(point)),
      },
    };
  }
  return {
    exponentialHistogram: {
      aggregationTemporality: fixture.temporality,
      dataPoints: fixture.exponentialHistogram.map((point) =>
        createExponentialHistogramPoint(point),
      ),
    },
  };
}

function createMetric(fixture: MetricFixture) {
  const { name, unit, description } = fixture;
  return { name, unit, description, ...createMetricData(fixture) };
}

export function createTracesRequest(
  ...resources: (ResourceFixture & { spans: SpanFixture[] })[]
): OtlpRequest {
  const resourceSpans = resources.map((fixture) => ({
    resource: createResource(fixture),
    scopeSpans: [
      {
        scope: createScope(fixture.scope),
        spans: fixture.spans.map((item) => createSpan(fixture.service, item)),
      },
    ],
  }));
  return { path: "/v1/traces", body: { resourceSpans } };
}

export function createLogsRequest(
  ...resources: (ResourceFixture & { logs: LogFixture[] })[]
): OtlpRequest {
  const resourceLogs = resources.map((fixture) => ({
    resource: createResource(fixture),
    scopeLogs: [
      {
        scope: createScope(fixture.scope),
        logRecords: fixture.logs.map((item) => createLogRecord(item)),
      },
    ],
  }));
  return { path: "/v1/logs", body: { resourceLogs } };
}

export function createMetricsRequest(
  ...resources: (ResourceFixture & { metrics: MetricFixture[] })[]
): OtlpRequest {
  const resourceMetrics = resources.map((fixture) => ({
    resource: createResource(fixture),
    scopeMetrics: [
      {
        scope: createScope(fixture.scope),
        metrics: fixture.metrics.map((item) => createMetric(item)),
      },
    ],
  }));
  return { path: "/v1/metrics", body: { resourceMetrics } };
}

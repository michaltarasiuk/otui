WITH recent_logs AS (
  SELECT *
  FROM otlp_logs
  WHERE coalesce(severity_number, 0) >= $minSeverityNumber
    AND ($traceId IS NULL OR trace_id = $traceId)
    AND ($spanId IS NULL OR span_id = $spanId)
    AND ($minTimeMs IS NULL OR epoch_ms(coalesce(time_unix_nano, observed_time_unix_nano)) >= $minTimeMs)
    AND ($maxTimeMs IS NULL OR epoch_ms(coalesce(time_unix_nano, observed_time_unix_nano)) < $maxTimeMs)
    AND matches_filters($attributes, NULL::JSON, log_attributes, resource_attributes)
    AND (
      body ILIKE $pattern ESCAPE '\'
      OR event_name ILIKE $pattern ESCAPE '\'
      OR matches_attribute_text(log_attributes, $pattern)
      OR service_name ILIKE $pattern ESCAPE '\'
      OR trace_id ILIKE $pattern ESCAPE '\'
    )
  ORDER BY coalesce(time_unix_nano, observed_time_unix_nano) DESC
  LIMIT $limit
), hashed_logs AS (
  SELECT hash(*COLUMNS(*)) AS content_hash, *
  FROM recent_logs
)
SELECT
  concat_ws('-', content_hash, row_number() OVER (PARTITION BY content_hash)) AS log_id,
  coalesce(time_unix_nano, observed_time_unix_nano) AS time,
  service_name,
  severity_number AS severity,
  severity_text,
  event_name,
  body,
  trace_id,
  span_id,
  scope_name,
  scope_version,
  attribute_entries(scope_attributes) AS scope_attributes,
  attribute_entries(log_attributes) AS attributes,
  attribute_entries(resource_attributes) AS resource_attributes
FROM hashed_logs
ORDER BY time DESC, content_hash

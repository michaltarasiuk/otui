WITH metric_points AS MATERIALIZED (
  SELECT
    hash(resource_attributes, scope_name, scope_version, metric_attributes)::VARCHAR AS series_id,
    time_unix_nano AS time,
    start_time_unix_nano AS start_time,
    coalesce(double_value, int_value::DOUBLE) AS value,
    resource_attributes,
    scope_name,
    scope_version,
    scope_attributes,
    metric_attributes
  FROM otlp_metrics_gauge
  WHERE $type = 'gauge'
    AND name = $name
    AND unit = $unit
    AND service_name IS NOT DISTINCT FROM $serviceName
  UNION ALL
  SELECT
    hash(resource_attributes, scope_name, scope_version, metric_attributes)::VARCHAR,
    time_unix_nano,
    start_time_unix_nano,
    coalesce(double_value, int_value::DOUBLE),
    resource_attributes,
    scope_name,
    scope_version,
    scope_attributes,
    metric_attributes
  FROM otlp_metrics_sum
  WHERE $type = CASE WHEN is_monotonic THEN 'counter' ELSE 'updowncounter' END
    AND aggregation_temporality = $temporality
    AND name = $name
    AND unit = $unit
    AND service_name IS NOT DISTINCT FROM $serviceName
), increases AS (
  SELECT
    *,
    CASE
      WHEN $temporality = 1 THEN value
      WHEN start_time IS NOT DISTINCT FROM lag(start_time) OVER series_points
        AND value >= lag(value) OVER series_points
        THEN value - lag(value) OVER series_points
      ELSE value
    END AS increase,
    epoch_ms(time) - epoch_ms(lag(time) OVER series_points) AS spacing_ms
  FROM metric_points
  WINDOW series_points AS (PARTITION BY series_id ORDER BY time)
), totals AS (
  SELECT
    *,
    CASE
      WHEN $temporality = 1 THEN sum(value) OVER (PARTITION BY series_id ORDER BY time)
      ELSE value
    END AS total,
    $windowStartMs IS NULL OR epoch_ms(time) >= $windowStartMs AS in_window
  FROM increases
)
SELECT
  series_id,
  hash(any_value(scope_name), any_value(scope_version))::VARCHAR AS scope_id,
  any_value(scope_name) AS scope_name,
  any_value(scope_version) AS scope_version,
  attribute_entries(any_value(scope_attributes)) AS scope_attributes,
  attribute_entries(any_value(metric_attributes)) AS attributes,
  attribute_entries(any_value(resource_attributes)) AS resource_attributes,
  min(time) AS first_time,
  max(time) AS last_time,
  median(spacing_ms) AS spacing_ms,
  {
    value: CASE
      WHEN $type = 'counter' THEN coalesce(sum(increase) FILTER (WHERE in_window), 0)
      ELSE coalesce(arg_max(total, time) FILTER (WHERE in_window), arg_max(total, time))
    END,
    min: coalesce(min(total) FILTER (WHERE in_window), arg_max(total, time)),
    max: coalesce(max(total) FILTER (WHERE in_window), arg_max(total, time)),
    latest_points: arg_max({time: time, start_time: start_time, value: value}, time, 2)
  } AS stats
FROM totals
GROUP BY series_id

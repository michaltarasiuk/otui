WITH metric_points AS MATERIALIZED (
  SELECT
    hash(resource_attributes, scope_name, scope_version, metric_attributes)::VARCHAR AS series_id,
    time_unix_nano AS time,
    start_time_unix_nano AS start_time,
    count::DOUBLE AS count,
    sum,
    min,
    max,
    scale,
    zero_count::DOUBLE AS zero_count,
    zero_threshold,
    list_transform(
      positive_bucket_counts,
      lambda bucket_count, position: {index: positive_offset + position::INTEGER - 1, count: bucket_count::DOUBLE}
    ) AS positive_buckets,
    list_transform(
      negative_bucket_counts,
      lambda bucket_count, position: {index: negative_offset + position::INTEGER - 1, count: bucket_count::DOUBLE}
    ) AS negative_buckets,
    resource_attributes,
    scope_name,
    scope_version,
    scope_attributes,
    metric_attributes
  FROM otlp_metrics_exp_histogram
  WHERE name = $name
    AND unit = $unit
    AND service_name IS NOT DISTINCT FROM $serviceName
    AND aggregation_temporality = $temporality
), compared_points AS (
  SELECT
    *,
    $windowStartMs IS NULL OR epoch_ms(time) >= $windowStartMs AS in_window,
    epoch_ms(lead(time) OVER series_points) >= $windowStartMs AS next_in_window,
    epoch_ms(time) - epoch_ms(lag(time) OVER series_points) AS spacing_ms,
    $temporality = 1
      OR lead(time) OVER series_points IS NULL
      OR lead(start_time) OVER series_points IS DISTINCT FROM start_time
      OR lead(count) OVER series_points < count AS segment_end
  FROM metric_points
  WINDOW series_points AS (PARTITION BY series_id ORDER BY time)
), counted_points AS (
  SELECT *, 1 AS weight
  FROM compared_points
  WHERE segment_end AND in_window
  UNION ALL
  SELECT *, -1
  FROM compared_points
  WHERE NOT segment_end AND NOT in_window AND next_in_window
), series AS (
  SELECT
    series_id,
    arg_max(compared_points, time) AS latest,
    min(time) AS first_time,
    max(time) AS last_time,
    median(spacing_ms) AS spacing_ms
  FROM compared_points
  GROUP BY series_id
), counted_series AS (
  SELECT
    series_id,
    sum(weight * count) AS count,
    sum(weight * sum) AS sum,
    min(min) FILTER (WHERE weight = 1) AS min,
    max(max) FILTER (WHERE weight = 1) AS max,
    min(scale) AS scale,
    sum(weight * zero_count) AS zero_count,
    max(zero_threshold) AS zero_threshold
  FROM counted_points
  GROUP BY series_id
), counted_buckets AS (
  SELECT
    series_id,
    list({index: bucket_index, count: bucket_count} ORDER BY bucket_index) FILTER (WHERE sign = 1) AS positive_buckets,
    list({index: bucket_index, count: bucket_count} ORDER BY bucket_index) FILTER (WHERE sign = -1) AS negative_buckets
  FROM (
    SELECT
      series_id,
      sign,
      bucket.index >> (point_scale - counted_series.scale) AS bucket_index,
      sum(weight * bucket.count) AS bucket_count
    FROM (
      SELECT series_id, weight, scale AS point_scale, 1 AS sign, unnest(positive_buckets) AS bucket
      FROM counted_points
      UNION ALL
      SELECT series_id, weight, scale, -1, unnest(negative_buckets)
      FROM counted_points
    )
    JOIN counted_series USING (series_id)
    GROUP BY ALL
  )
  GROUP BY series_id
)
SELECT
  series_id,
  hash(latest.scope_name, latest.scope_version)::VARCHAR AS scope_id,
  latest.scope_name,
  latest.scope_version,
  attribute_entries(latest.scope_attributes) AS scope_attributes,
  attribute_entries(latest.metric_attributes) AS attributes,
  attribute_entries(latest.resource_attributes) AS resource_attributes,
  first_time,
  last_time,
  spacing_ms,
  {
    count: coalesce(counted_series.count, 0),
    sum: counted_series.sum,
    min: counted_series.min,
    max: counted_series.max,
    scale: coalesce(counted_series.scale, latest.scale),
    zero_count: coalesce(counted_series.zero_count, 0),
    zero_threshold: coalesce(counted_series.zero_threshold, latest.zero_threshold),
    positive_buckets: counted_buckets.positive_buckets,
    negative_buckets: counted_buckets.negative_buckets
  } AS stats
FROM series
LEFT JOIN counted_series USING (series_id)
LEFT JOIN counted_buckets USING (series_id)

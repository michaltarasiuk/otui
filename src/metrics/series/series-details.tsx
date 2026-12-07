import type { ScrollBoxRenderable } from "@opentui/core";

import type { Metric } from "#metrics/metric.ts";
import type { Series } from "#metrics/series.ts";
import { DetailsHeader, Id, Meta, ScopeName, Stat, Title } from "#ui/details.tsx";
import { KeyValueList } from "#ui/key-value-list.tsx";
import { ScrollBox } from "#ui/scroll-box.tsx";
import { Section } from "#ui/section.tsx";
import { serviceColor, THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatTime } from "#utils/time.ts";

import { BucketBars } from "./bucket-bars.tsx";
import { SeriesChart } from "./series-chart.tsx";
import { seriesStats, statLabels } from "./series-stats.ts";

interface SeriesDetailsProps {
  ref: React.Ref<ScrollBoxRenderable>;
  metric: Metric;
  series: Series;
  label: string;
  windowStart: number;
  windowMs?: number;
  children: React.ReactNode;
}

export function SeriesDetails({
  ref,
  metric,
  series,
  label,
  windowStart,
  windowMs,
  children,
}: SeriesDetailsProps) {
  const stats = seriesStats(metric, series);
  const color = isDefined(metric.service_name) ? serviceColor(metric.service_name) : THEME.text;

  return (
    <>
      <DetailsHeader>
        <Title>{label}</Title>
        <Id>{formatTime(series.last_time)}</Id>
      </DetailsHeader>
      <Meta>
        {statLabels(metric.type).map((label, index) => (
          <Stat key={label} label={label.toLowerCase()}>
            {stats[index]}
          </Stat>
        ))}
      </Meta>
      <ScrollBox ref={ref}>
        <SeriesChart
          metric={metric}
          series={series}
          color={color}
          windowStart={windowStart}
          windowMs={windowMs}
        />
        {series.stats.kind === "distribution" && series.stats.distribution.count > 0 && (
          <Section title="Buckets">
            <BucketBars distribution={series.stats.distribution} unit={metric.unit} color={color} />
          </Section>
        )}
        {children}
        {series.attributes.length > 0 && (
          <Section title="Attributes">
            <KeyValueList entries={series.attributes} />
          </Section>
        )}
        {series.resource_attributes.length > 0 && (
          <Section title="Resource">
            <KeyValueList entries={series.resource_attributes} />
          </Section>
        )}
        {isDefined(series.scope_name) && (
          <Section title="Scope">
            <ScopeName name={series.scope_name} version={series.scope_version} />
            <KeyValueList entries={series.scope_attributes} />
          </Section>
        )}
      </ScrollBox>
    </>
  );
}

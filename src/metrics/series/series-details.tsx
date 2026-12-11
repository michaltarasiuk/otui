import type { ScrollBoxRenderable } from "@opentui/core";

import type { Metric } from "#metrics/metric.ts";
import type { Series } from "#metrics/series.ts";
import { DetailsHeader, Id, Meta, Stat, Title } from "#ui/details.tsx";
import { AttributesSection, ScopeSection } from "#ui/key-value-list.tsx";
import { ScrollBox } from "#ui/scroll-box.tsx";
import { Section } from "#ui/section.tsx";
import { serviceColor, THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatAgo, formatTime } from "#utils/time.ts";

import { BucketBars } from "./bucket-bars.tsx";
import { SeriesChart } from "./series-chart.tsx";
import { hasStopped, seriesStats, statLabels } from "./series-stats.ts";

interface SeriesHeadingProps {
  metric: Metric;
  series: Series;
  label: string;
  now: number;
}

function SeriesHeading({ metric, series, label, now }: SeriesHeadingProps) {
  const stats = seriesStats(metric, series);

  return (
    <>
      <DetailsHeader>
        <Title>{label}</Title>
        <Id>
          {hasStopped(series, now) && `stopped ${formatAgo(now - series.last_time)} · `}
          {formatTime(series.last_time)}
        </Id>
      </DetailsHeader>
      <Meta>
        {statLabels(metric.type).map((label, index) => (
          <Stat key={label} label={label.toLowerCase()}>
            {stats[index]}
          </Stat>
        ))}
      </Meta>
    </>
  );
}

interface SeriesDetailsProps {
  ref: React.Ref<ScrollBoxRenderable>;
  metric: Metric;
  series: Series;
  label: string;
  now: number;
  windowStart: number;
  windowMs?: number;
  children: React.ReactNode;
}

export function SeriesDetails({
  ref,
  metric,
  series,
  label,
  now,
  windowStart,
  windowMs,
  children,
}: SeriesDetailsProps) {
  const color = isDefined(metric.service_name)
    ? serviceColor(metric.service_name)
    : THEME.textMuted;

  return (
    <>
      <SeriesHeading metric={metric} series={series} label={label} now={now} />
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
        <AttributesSection title="Attributes" entries={series.attributes} />
        <AttributesSection title="Resource" entries={series.resource_attributes} />
        <ScopeSection
          name={series.scope_name}
          version={series.scope_version}
          attributes={series.scope_attributes}
        />
      </ScrollBox>
    </>
  );
}

import type { ScrollBoxRenderable } from "@opentui/core";

import { DetailsHeader, Subtitle, Meta, Stat, Title } from "#ui/Details.tsx";
import { AttributesSection, ScopeSection } from "#ui/KeyValueList.tsx";
import { ScrollBox } from "#ui/ScrollBox.tsx";
import { Section } from "#ui/Section.tsx";
import { serviceColor, THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatAgo, formatTime } from "#utils/time.ts";

import { BucketBars } from "./BucketBars.tsx";
import type { Metric } from "./metric.ts";
import type { Series } from "./series.ts";
import { SeriesChart } from "./SeriesChart.tsx";
import { hasStopped, formatSeriesStats, statLabels } from "./seriesStats.ts";

interface SeriesHeaderProps {
  metric: Metric;
  series: Series;
  label: string;
  now: number;
}

function SeriesHeader({ metric, series, label, now }: SeriesHeaderProps) {
  const stats = formatSeriesStats(metric, series);

  return (
    <>
      <DetailsHeader>
        <Title>{label}</Title>
        <Subtitle>
          {hasStopped(series, now) && `stopped ${formatAgo(now - series.last_time)} · `}
          {formatTime(series.last_time)}
        </Subtitle>
      </DetailsHeader>
      <Meta>
        {statLabels(metric.type).map((statLabel, index) => (
          <Stat key={statLabel} label={statLabel.toLowerCase()}>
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
  firstTime: number;
  windowMs?: number;
  children: React.ReactNode;
}

export function SeriesDetails({
  ref,
  metric,
  series,
  label,
  now,
  firstTime,
  windowMs,
  children,
}: SeriesDetailsProps) {
  const color = isDefined(metric.service_name)
    ? serviceColor(metric.service_name)
    : THEME.textMuted;

  return (
    <>
      <SeriesHeader metric={metric} series={series} label={label} now={now} />
      <ScrollBox ref={ref}>
        <SeriesChart
          metric={metric}
          series={series}
          color={color}
          firstTime={firstTime}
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

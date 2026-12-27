import type { ScrollBoxRenderable } from "@opentui/core";

import { DetailsHeader, Subtitle, InfoRow, Stat, Title } from "#ui/Details.tsx";
import { AttributesSection, ScopeSection } from "#ui/KeyValueList.tsx";
import { ScrollBox } from "#ui/ScrollBox.tsx";
import { Section } from "#ui/Section.tsx";
import { getServiceColor, THEME } from "#ui/theme.ts";
import { formatTimeAgo, formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import { BucketBars } from "./BucketBars.tsx";
import type { Metric } from "./metric.ts";
import type { Series } from "./series.ts";
import { SeriesChart } from "./SeriesChart.tsx";
import { hasStopped, formatSeriesStats, getStatLabels } from "./seriesStats.ts";

interface SeriesDetailsProps {
  ref: React.Ref<ScrollBoxRenderable>;
  metric: Metric;
  series: Series;
  label: string;
  nowMs: number;
  firstTime: number;
  windowMs?: number;
  children: React.ReactNode;
}

export function SeriesDetails({
  ref,
  metric,
  series,
  label,
  nowMs,
  firstTime,
  windowMs,
  children,
}: SeriesDetailsProps) {
  const color = isDefined(metric.service_name)
    ? getServiceColor(metric.service_name)
    : THEME.textMuted;

  return (
    <>
      <SeriesHeader metric={metric} series={series} label={label} nowMs={nowMs} />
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

interface SeriesHeaderProps {
  metric: Metric;
  series: Series;
  label: string;
  nowMs: number;
}

function SeriesHeader({ metric, series, label, nowMs }: SeriesHeaderProps) {
  const stats = formatSeriesStats(metric, series);

  return (
    <>
      <DetailsHeader>
        <Title>{label}</Title>
        <Subtitle>
          {hasStopped(series, nowMs) && `stopped ${formatTimeAgo(nowMs - series.last_time)} · `}
          {formatTime(series.last_time)}
        </Subtitle>
      </DetailsHeader>
      <InfoRow>
        {getStatLabels(metric.type).map((statLabel) => (
          <Stat key={statLabel} label={statLabel.toLowerCase()}>
            {stats[statLabel]}
          </Stat>
        ))}
      </InfoRow>
    </>
  );
}

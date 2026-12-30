import type { ScrollBoxRenderable } from "@opentui/core";

import { Header } from "#ui/Header.tsx";
import { AttributesSection, ScopeSection } from "#ui/KeyValueList.tsx";
import { PaddedBox } from "#ui/PaddedBox.tsx";
import { ScrollBox } from "#ui/ScrollBox.tsx";
import { Section } from "#ui/Section.tsx";
import { Stat } from "#ui/Text.tsx";
import { getServiceColor, THEME } from "#ui/theme.ts";
import { formatTimeAgo, formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import { BucketChart } from "./BucketChart.tsx";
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
      <PaddedBox>
        <SeriesHeader metric={metric} series={series} label={label} nowMs={nowMs} />
      </PaddedBox>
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
            <BucketChart
              distribution={series.stats.distribution}
              unit={metric.unit}
              color={color}
            />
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
    <Header
      title={label}
      subtitle={
        <>
          {hasStopped(series, nowMs) && `stopped ${formatTimeAgo(nowMs - series.last_time)} · `}
          {formatTime(series.last_time)}
        </>
      }
    >
      {getStatLabels(metric.type).map((statLabel) => (
        <Stat key={statLabel} label={statLabel.toLowerCase()}>
          {stats[statLabel]}
        </Stat>
      ))}
    </Header>
  );
}

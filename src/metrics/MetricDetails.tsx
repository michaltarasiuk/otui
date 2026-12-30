import type { ScrollBoxRenderable } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import { type Attributes, formatAttributeValue } from "#telemetry/attributes.ts";
import { AttributesSection, ScopeName } from "#ui/KeyValueList.tsx";
import { PaddedBox } from "#ui/PaddedBox.tsx";
import { QueryErrorBoundary } from "#ui/QueryErrorBoundary.tsx";
import { ScrollBox } from "#ui/ScrollBox.tsx";
import { Section } from "#ui/Section.tsx";
import { Paragraph } from "#ui/Text.tsx";
import { THEME } from "#ui/theme.ts";
import { formatInteger } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";
import { toOneLine } from "#utils/text.ts";

import { getAttributeValues } from "./attributeValues.ts";
import type { Metric } from "./metric.ts";
import { MetricHeader } from "./MetricHeader.tsx";
import { seriesOptions } from "./metricQueries.ts";
import type { Series } from "./series.ts";

const MAX_LISTED_VALUES = 3;

function formatValues(values: string[]) {
  const listed = values
    .slice(0, MAX_LISTED_VALUES)
    .map((value) => toOneLine(formatAttributeValue(value)))
    .join(", ");
  const hiddenCount = values.length - MAX_LISTED_VALUES;
  return hiddenCount > 0 ? `${listed} and ${formatInteger(hiddenCount)} more` : listed;
}

function summarizeAttributes(attributeLists: Attributes[]) {
  return getAttributeValues(attributeLists)
    .sort((a, b) => b.values.length - a.values.length || a.key.localeCompare(b.key))
    .map(({ key, values }) => ({ key, value: formatValues(values) }));
}

function getUniqueScopes(series: Series[]) {
  const scopes = new Map<string, { id: string; name: string; version: string | null }>();

  for (const { scope_id, scope_name, scope_version } of series) {
    if (isDefined(scope_name)) {
      scopes.set(scope_id, { id: scope_id, name: scope_name, version: scope_version });
    }
  }

  return [...scopes.values()];
}

interface MetricDetailsProps {
  ref: React.Ref<ScrollBoxRenderable>;
  metric: Metric;
}

export function MetricDetails({ ref, metric }: MetricDetailsProps) {
  return (
    <>
      <PaddedBox>
        <MetricHeader metric={metric} seriesCount={metric.series_count} />
      </PaddedBox>
      <ScrollBox ref={ref}>
        <QueryErrorBoundary fallback={<SeriesError />}>
          <MetricSections metric={metric} />
        </QueryErrorBoundary>
      </ScrollBox>
    </>
  );
}

interface MetricSectionsProps {
  metric: Metric;
}

function MetricSections({ metric }: MetricSectionsProps) {
  const connection = useConnection();
  const { data: series, isError } = useSuspenseQuery(seriesOptions(connection, metric));

  if (isError) {
    return <SeriesError />;
  }

  const attributes = summarizeAttributes(series.map(({ attributes }) => attributes));
  const resourceAttributes = summarizeAttributes(
    series.map(({ resource_attributes }) => resource_attributes),
  );
  const scopes = getUniqueScopes(series);

  return (
    <>
      <AttributesSection title="Attributes" entries={attributes} />
      <AttributesSection title="Resource" entries={resourceAttributes} />
      {scopes.length > 0 && (
        <Section title="Scope">
          {scopes.map(({ id, name, version }) => (
            <ScopeName key={id} name={name} version={version} />
          ))}
        </Section>
      )}
    </>
  );
}

function SeriesError() {
  return <Paragraph color={THEME.textError}>Failed to load series</Paragraph>;
}

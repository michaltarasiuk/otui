import type { ScrollBoxRenderable } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import type { Attributes } from "#telemetry/attributes.ts";
import { Description, ScopeName } from "#ui/Details.tsx";
import { ErrorBoundary } from "#ui/ErrorBoundary.tsx";
import { AttributesSection } from "#ui/KeyValueList.tsx";
import { ScrollBox } from "#ui/ScrollBox.tsx";
import { Section } from "#ui/Section.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatInteger } from "#utils/number.ts";

import { attributeValues } from "./attributeValues.ts";
import type { Metric } from "./metric.ts";
import { MetricHeader } from "./MetricHeader.tsx";
import { seriesQuery } from "./metricQueries.ts";
import type { Series } from "./series.ts";

const MAX_LISTED_VALUES = 3;

function listValues(values: string[]) {
  const listed = values.slice(0, MAX_LISTED_VALUES).join(", ");
  const unlistedCount = values.length - MAX_LISTED_VALUES;
  return unlistedCount > 0 ? `${listed} and ${formatInteger(unlistedCount)} more` : listed;
}

function summarizeAttributes(attributeSets: Attributes[]) {
  return attributeValues(attributeSets)
    .sort((a, b) => b.values.length - a.values.length || a.key.localeCompare(b.key))
    .map(({ key, values }) => ({ key, value: listValues(values) }));
}

function uniqScopes(series: Series[]) {
  const scopes = new Map<string, { id: string; name: string; version: string | null }>();

  for (const { scope_id, scope_name, scope_version } of series) {
    if (isDefined(scope_name)) {
      scopes.set(scope_id, { id: scope_id, name: scope_name, version: scope_version });
    }
  }

  return [...scopes.values()];
}

function SeriesError() {
  return <Description color={THEME.textError}>Failed to load series</Description>;
}

interface SeriesAttributesProps {
  metric: Metric;
}

function SeriesAttributes({ metric }: SeriesAttributesProps) {
  const connection = useConnection();
  const { data: series, isError } = useSuspenseQuery(seriesQuery(connection, metric));

  if (isError) {
    return <SeriesError />;
  }

  const attributes = summarizeAttributes(series.map(({ attributes }) => attributes));
  const resourceAttributes = summarizeAttributes(
    series.map(({ resource_attributes }) => resource_attributes),
  );
  const scopes = uniqScopes(series);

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

interface MetricDetailsProps {
  ref: React.Ref<ScrollBoxRenderable>;
  metric: Metric;
}

export function MetricDetails({ ref, metric }: MetricDetailsProps) {
  return (
    <>
      <MetricHeader metric={metric} seriesCount={metric.series_count} />
      <ScrollBox ref={ref}>
        <ErrorBoundary fallback={<SeriesError />}>
          <SeriesAttributes metric={metric} />
        </ErrorBoundary>
      </ScrollBox>
    </>
  );
}

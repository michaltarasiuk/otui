import type { ScrollBoxRenderable } from "@opentui/core";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef } from "react";

import { MetricHeader } from "#metrics/metric-header.tsx";
import { metricSeriesQuery, seriesExemplarsQuery } from "#metrics/metric-queries.ts";
import type { Metric } from "#metrics/metric.ts";
import { useConnection } from "#query/connection.ts";
import { Description } from "#ui/details.tsx";
import { ErrorBoundary } from "#ui/error-boundary.tsx";
import { Key, KeyHints, ListKeys, StepKeys } from "#ui/keys/key-hints.tsx";
import { Region, RegionKeys, useRegions } from "#ui/keys/region.tsx";
import { PageBody } from "#ui/page-body.tsx";
import { PageHeader } from "#ui/page-header.tsx";
import { Placeholder } from "#ui/placeholder.tsx";
import { ScrollKeys } from "#ui/scroll-box.tsx";
import { Split } from "#ui/split.tsx";
import { useSelection } from "#ui/table/use-selection.ts";
import { THEME } from "#ui/theme.ts";
import { cycle } from "#utils/cycle.ts";
import { isDefined } from "#utils/is-defined.ts";
import { MINUTE_MS } from "#utils/time.ts";

import { ExemplarList } from "./exemplar-list.tsx";
import { attributeColumns, seriesLabel, sortByColumns } from "./series-columns.ts";
import { SeriesDetails } from "./series-details.tsx";
import { SeriesTable } from "./series-table.tsx";

const CHART_WINDOWS = [undefined, 15 * MINUTE_MS, 5 * MINUTE_MS, MINUTE_MS] as const;

export interface SeriesState {
  chartWindow: (typeof CHART_WINDOWS)[number];
}

export const FIRST_SERIES_STATE: SeriesState = { chartWindow: undefined };

interface SeriesPageProps {
  metric: Metric;
  state: SeriesState;
  onStateChange: (update: (state: SeriesState) => SeriesState) => void;
  onBack: () => void;
  onOpenTrace: (traceId: string, spanId: string | null) => void;
}

export function SeriesPage({ metric, state, onStateChange, onBack, onOpenTrace }: SeriesPageProps) {
  const connection = useConnection();
  const { chartWindow } = state;
  const deferredWindow = useDeferredValue(chartWindow);
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const metricSeries = useSuspenseQuery(metricSeriesQuery(connection, metric, deferredWindow));
  const { data: series } = metricSeries;
  const columns = attributeColumns(series);
  const rows = sortByColumns(series, columns);
  const windowStart = Math.min(...series.map((row) => row.first_time));

  const selection = useSelection(rows, (row) => row.series_id);
  const { selected } = selection;
  const deferredSelected = useDeferredValue(selected);

  const seriesId = deferredSelected?.series_id;
  const exemplarsOptions = seriesExemplarsQuery(connection, metric, seriesId, deferredWindow);
  const { data: exemplars = [] } = useQuery({ ...exemplarsOptions, enabled: isDefined(seriesId) });
  const exemplarSelection = useSelection(exemplars, (exemplar) => exemplar.exemplar_id);
  const exemplar = exemplarSelection.selected;
  const exemplarTrace =
    isDefined(exemplar) && exemplar.has_trace && isDefined(exemplar.trace_id)
      ? { traceId: exemplar.trace_id, spanId: exemplar.span_id }
      : undefined;

  const regions = useRegions(exemplars.length > 0 ? ["series", "exemplars"] : ["series"]);

  return (
    <box flexGrow={1}>
      <PageBody>
        {metricSeries.isError ? (
          <Placeholder text="Failed to load metric" variant="error" />
        ) : !isDefined(selected) || !isDefined(deferredSelected) ? (
          <Placeholder text="This metric is no longer available" />
        ) : (
          <>
            <PageHeader>
              <MetricHeader metric={metric} seriesCount={series.length} />
            </PageHeader>
            <Split>
              <Region regions={regions} name="series">
                <SeriesTable
                  selection={selection}
                  metric={metric}
                  columns={columns}
                  now={metricSeries.dataUpdatedAt}
                />
              </Region>
              <SeriesDetails
                key={deferredSelected.series_id}
                ref={detailsRef}
                metric={metric}
                series={deferredSelected}
                label={seriesLabel(deferredSelected, columns)}
                now={metricSeries.dataUpdatedAt}
                windowStart={windowStart}
                windowMs={chartWindow}
              >
                <Region regions={regions} name="exemplars">
                  <ErrorBoundary
                    fallback={
                      <Description color={THEME.textError}>Failed to load exemplars</Description>
                    }
                  >
                    <ExemplarList
                      metric={metric}
                      seriesId={deferredSelected.series_id}
                      windowMs={deferredWindow}
                      selection={exemplarSelection}
                    />
                  </ErrorBoundary>
                </Region>
              </SeriesDetails>
            </Split>
          </>
        )}
      </PageBody>
      <KeyHints>
        <Key name="escape" onPress={() => onBack()}>
          back
        </Key>
        <Region regions={regions} name="exemplars">
          <ListKeys
            selection={exemplarSelection}
            forwardDescription="next exemplar"
            backwardDescription="previous exemplar"
          />
          {isDefined(exemplarTrace) && (
            <Key
              name="return"
              onPress={() => onOpenTrace(exemplarTrace.traceId, exemplarTrace.spanId)}
            >
              open trace
            </Key>
          )}
        </Region>
        {isDefined(selected) && (
          <>
            <StepKeys
              forward="w"
              backward="shift+w"
              forwardDescription="narrow the chart to a shorter window"
              backwardDescription="widen the chart window"
              onStep={(step) =>
                onStateChange((state) => ({
                  ...state,
                  chartWindow: cycle(CHART_WINDOWS, state.chartWindow, step),
                }))
              }
            >
              window
            </StepKeys>
            <ScrollKeys target={detailsRef} />
          </>
        )}
        <RegionKeys regions={regions} />
      </KeyHints>
    </box>
  );
}

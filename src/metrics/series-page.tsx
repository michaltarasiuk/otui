import type { ScrollBoxRenderable } from "@opentui/core";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/connection.ts";
import { Description } from "#ui/details.tsx";
import { ErrorBoundary } from "#ui/error-boundary.tsx";
import { FocusScope } from "#ui/focus.tsx";
import { Key, KeyHints, ListKeys, StepKeys } from "#ui/key-hints.tsx";
import { PageHeader } from "#ui/page-header.tsx";
import { PauseKey } from "#ui/pause.tsx";
import { Placeholder } from "#ui/placeholder.tsx";
import { RegionKeys, useRegion } from "#ui/region.tsx";
import { ScrollKeys } from "#ui/scroll-box.tsx";
import { Split } from "#ui/split.tsx";
import { THEME } from "#ui/theme.ts";
import { useSelection } from "#ui/use-selection.ts";
import { cycle } from "#utils/cycle.ts";
import { isDefined } from "#utils/is-defined.ts";
import { MINUTE_MS } from "#utils/time.ts";

import { ExemplarList } from "./exemplar-list.tsx";
import { MetricHeader } from "./metric-header.tsx";
import { metricSeriesQuery, seriesExemplarsQuery } from "./metric-queries.ts";
import type { Metric } from "./metric.ts";
import { attributeColumns, seriesLabel, sortByColumns } from "./series-columns.ts";
import { SeriesDetails } from "./series-details.tsx";
import { SeriesTable } from "./series-table.tsx";

const CHART_WINDOWS = [undefined, 15 * MINUTE_MS, 5 * MINUTE_MS, MINUTE_MS] as const;

interface SeriesPageProps {
  metric: Metric;
  onBack: () => void;
  onOpenTrace: (traceId: string, spanId: string | undefined) => void;
}

export function SeriesPage({ metric, onBack, onOpenTrace }: SeriesPageProps) {
  const connection = useConnection();
  const [chartWindow, setChartWindow] = useState<(typeof CHART_WINDOWS)[number]>();
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const metricSeries = useSuspenseQuery(metricSeriesQuery(connection, metric));
  const { data: series } = metricSeries;
  const columns = attributeColumns(series);
  const rows = sortByColumns(series, columns);
  const windowStart = Math.min(...series.map((row) => row.first_time));

  const selection = useSelection(rows, (row) => row.series_id);
  const { selected } = selection;
  const deferredSelected = useDeferredValue(selected);

  const seriesId = deferredSelected?.series_id;
  const exemplarsOptions = seriesExemplarsQuery(connection, metric, seriesId);
  const { data: exemplars = [] } = useQuery({ ...exemplarsOptions, enabled: isDefined(seriesId) });
  const exemplarSelection = useSelection(exemplars, (exemplar) => exemplar.exemplar_id);
  const exemplar = exemplarSelection.selected;
  const exemplarTrace =
    isDefined(exemplar) && exemplar.has_trace && isDefined(exemplar.trace_id)
      ? { traceId: exemplar.trace_id, spanId: exemplar.span_id ?? undefined }
      : undefined;

  const regions = exemplars.length > 0 ? (["series", "exemplars"] as const) : (["series"] as const);
  const [region, setRegion] = useRegion(regions);

  return (
    <box flexGrow={1}>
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
            <FocusScope focused={region === "series"} onFocusRequest={() => setRegion("series")}>
              <SeriesTable selection={selection} metric={metric} columns={columns} />
            </FocusScope>
            <SeriesDetails
              key={deferredSelected.series_id}
              ref={detailsRef}
              metric={metric}
              series={deferredSelected}
              label={seriesLabel(deferredSelected, columns)}
              windowStart={windowStart}
              windowMs={chartWindow}
            >
              <FocusScope
                focused={region === "exemplars"}
                onFocusRequest={() => setRegion("exemplars")}
              >
                <ErrorBoundary
                  fallback={
                    <Description color={THEME.textError}>Failed to load exemplars</Description>
                  }
                >
                  <ExemplarList
                    metric={metric}
                    seriesId={deferredSelected.series_id}
                    selection={exemplarSelection}
                  />
                </ErrorBoundary>
              </FocusScope>
            </SeriesDetails>
          </Split>
        </>
      )}
      <KeyHints>
        <Key name="escape" onPress={() => onBack()}>
          back
        </Key>
        <FocusScope focused={region === "exemplars"}>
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
        </FocusScope>
        {isDefined(selected) && (
          <>
            <StepKeys
              forward="w"
              backward="shift+w"
              forwardDescription="narrow the chart to a shorter window"
              backwardDescription="widen the chart window"
              onStep={(step) => setChartWindow((window) => cycle(CHART_WINDOWS, window, step))}
            >
              window
            </StepKeys>
            <ScrollKeys target={detailsRef} />
          </>
        )}
        <PauseKey />
        <RegionKeys regions={regions} region={region} onChange={(region) => setRegion(region)} />
      </KeyHints>
    </box>
  );
}

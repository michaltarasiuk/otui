import type { ScrollBoxRenderable } from "@opentui/core";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { Description } from "#ui/Details.tsx";
import { ErrorBoundary } from "#ui/ErrorBoundary.tsx";
import { BackKey } from "#ui/keys/BackKey.tsx";
import { Key, KeyHints, ListKeys, StepKeys } from "#ui/keys/KeyHints.tsx";
import { Region, RegionKeys, useRegions } from "#ui/keys/Region.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { PageHeader } from "#ui/PageHeader.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useNavigate, useSearch } from "#ui/router.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { Split } from "#ui/Split.tsx";
import { useSelection } from "#ui/table/useSelection.ts";
import { THEME } from "#ui/theme.ts";
import { cycle } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";
import { MINUTE_MS } from "#utils/time.ts";

import { ExemplarList } from "./ExemplarList.tsx";
import { MetricHeader } from "./MetricHeader.tsx";
import { metricSeriesQuery, seriesExemplarsQuery } from "./metricQueries.ts";
import { attributeColumns, seriesLabel, sortByColumns } from "./seriesColumns.ts";
import { SeriesDetails } from "./SeriesDetails.tsx";
import { SeriesTable } from "./SeriesTable.tsx";

const CHART_WINDOWS = [undefined, 15 * MINUTE_MS, 5 * MINUTE_MS, MINUTE_MS] as const;

export function SeriesPage() {
  const { metric } = useSearch({ from: "/metrics/series" });
  const navigate = useNavigate();
  const connection = useConnection();
  const [chartWindow, setChartWindow] = useState<(typeof CHART_WINDOWS)[number]>();
  const deferredChartWindow = useDeferredValue(chartWindow);
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const metricSeries = useSuspenseQuery(metricSeriesQuery(connection, metric, deferredChartWindow));
  const { data: series } = metricSeries;
  const columns = attributeColumns(series);
  const rows = sortByColumns(series, columns);
  const windowStart = Math.min(...series.map((row) => row.first_time));

  const selection = useSelection(rows, (row) => row.series_id);
  const { selected } = selection;
  const deferredSelected = useDeferredValue(selected);

  const seriesId = deferredSelected?.series_id;
  const exemplarsOptions = seriesExemplarsQuery(connection, metric, seriesId, deferredChartWindow);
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
                      windowMs={deferredChartWindow}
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
        <BackKey />
        <Region regions={regions} name="exemplars">
          <ListKeys
            selection={exemplarSelection}
            forwardDescription="next exemplar"
            backwardDescription="previous exemplar"
          />
          {isDefined(exemplarTrace) && (
            <Key
              name="return"
              onPress={() =>
                navigate({
                  to: "/traces/$traceId",
                  params: { traceId: exemplarTrace.traceId },
                  search: { spanId: exemplarTrace.spanId ?? undefined },
                })
              }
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
                setChartWindow((prevChartWindow) => cycle(CHART_WINDOWS, prevChartWindow, step))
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

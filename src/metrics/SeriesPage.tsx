import type { ScrollBoxRenderable } from "@opentui/core";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { BackKey } from "#ui/keys/BackKey.tsx";
import { Key, KeyHints } from "#ui/keys/KeyHints.tsx";
import { Region, RegionsContext, useRegions } from "#ui/keys/Region.tsx";
import { PaddedBox } from "#ui/PaddedBox.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { QueryErrorBoundary } from "#ui/QueryErrorBoundary.tsx";
import { useRouter } from "#ui/router.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { SplitPane } from "#ui/SplitPane.tsx";
import { useTable } from "#ui/table/useTable.ts";
import { Paragraph } from "#ui/Text.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { cycle } from "#utils/list.ts";
import { MINUTE_MS } from "#utils/time.ts";

import { ExemplarList } from "./ExemplarList.tsx";
import type { Metric } from "./metric.ts";
import { MetricHeader } from "./MetricHeader.tsx";
import { seriesOptions, exemplarsOptions } from "./metricQueries.ts";
import { getAttributeColumns, getSeriesLabel, sortByColumns } from "./seriesColumns.ts";
import { SeriesDetails } from "./SeriesDetails.tsx";
import { SeriesTable } from "./SeriesTable.tsx";

const CHART_WINDOWS_MS = [undefined, 15 * MINUTE_MS, 5 * MINUTE_MS, MINUTE_MS] as const;

interface SeriesPageProps {
  metric: Metric;
}

export function SeriesPage({ metric }: SeriesPageProps) {
  const router = useRouter();
  const connection = useConnection();
  const [windowMs, setWindowMs] = useState<(typeof CHART_WINDOWS_MS)[number]>();
  const deferredWindowMs = useDeferredValue(windowMs);
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const metricSeries = useSuspenseQuery(seriesOptions(connection, metric, deferredWindowMs));
  const { data: series } = metricSeries;
  const columns = getAttributeColumns(series);
  const rows = sortByColumns(series, columns);
  const firstTime = Math.min(...series.map((row) => row.first_time));

  const table = useTable({
    rows,
    getId(row) {
      return row.series_id;
    },
  });
  const selected = table.selected;
  const deferredSelected = useDeferredValue(selected);

  const seriesId = deferredSelected?.series_id;
  const { data: exemplars = [] } = useQuery({
    ...exemplarsOptions(connection, metric, seriesId ?? "", deferredWindowMs),
    enabled: isDefined(seriesId),
  });
  const exemplarTable = useTable({
    rows: exemplars,
    getId(exemplar) {
      return exemplar.exemplar_id;
    },
  });
  const exemplar = exemplarTable.selected;
  const exemplarTrace =
    isDefined(exemplar) && exemplar.is_trace_stored && isDefined(exemplar.trace_id)
      ? { traceId: exemplar.trace_id, spanId: exemplar.span_id }
      : undefined;

  const regions = useRegions(exemplars.length > 0 ? ["series", "exemplars"] : ["series"]);

  return (
    <RegionsContext value={regions}>
      <box flexGrow={1}>
        <PageBody>
          {metricSeries.isError ? (
            <Placeholder text="Failed to load metric" variant="error" />
          ) : !isDefined(selected) || !isDefined(deferredSelected) ? (
            <Placeholder text="This metric is no longer stored" />
          ) : (
            <>
              <PaddedBox>
                <MetricHeader metric={metric} seriesCount={series.length} />
              </PaddedBox>
              <SplitPane>
                <Region name="series">
                  <SeriesTable
                    table={table}
                    metric={metric}
                    columns={columns}
                    nowMs={metricSeries.dataUpdatedAt}
                  />
                </Region>
                <SeriesDetails
                  key={deferredSelected.series_id}
                  ref={detailsRef}
                  metric={metric}
                  series={deferredSelected}
                  label={getSeriesLabel(deferredSelected, columns)}
                  nowMs={metricSeries.dataUpdatedAt}
                  firstTime={firstTime}
                  windowMs={windowMs}
                >
                  <Region name="exemplars">
                    <QueryErrorBoundary
                      fallback={
                        <Paragraph color={THEME.textError}>Failed to load exemplars</Paragraph>
                      }
                    >
                      <ExemplarList
                        metric={metric}
                        seriesId={deferredSelected.series_id}
                        windowMs={deferredWindowMs}
                        table={exemplarTable}
                      />
                    </QueryErrorBoundary>
                  </Region>
                </SeriesDetails>
              </SplitPane>
            </>
          )}
        </PageBody>
        <KeyHints>
          <BackKey />
          {regions.active === "exemplars" && (
            <>
              <Key
                name="down"
                alias="j"
                description="next exemplar"
                onPress={() => exemplarTable.move(1)}
              />
              <Key
                name="up"
                alias="k"
                description="previous exemplar"
                onPress={() => exemplarTable.move(-1)}
              />
              {isDefined(exemplarTrace) && (
                <Key
                  name="return"
                  onPress={() =>
                    router.push({
                      page: "trace",
                      traceId: exemplarTrace.traceId,
                      spanId: exemplarTrace.spanId ?? undefined,
                    })
                  }
                >
                  open trace
                </Key>
              )}
            </>
          )}
          {isDefined(selected) && (
            <>
              <Key
                name="w"
                description="narrow the chart to a shorter window"
                onPress={() => setWindowMs((wm) => cycle(CHART_WINDOWS_MS, wm, 1))}
              >
                window
              </Key>
              <Key
                name="shift+w"
                description="widen the chart window"
                onPress={() => setWindowMs((wm) => cycle(CHART_WINDOWS_MS, wm, -1))}
              />
              <ScrollKeys target={detailsRef} />
            </>
          )}
        </KeyHints>
      </box>
    </RegionsContext>
  );
}

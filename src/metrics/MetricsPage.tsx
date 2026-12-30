import type { ScrollBoxRenderable } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { ResultCount, FilterBar } from "#ui/FilterBar.tsx";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { Key, KeyHints } from "#ui/keys/KeyHints.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { Search } from "#ui/search/Search.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { SplitPane } from "#ui/SplitPane.tsx";
import { getNextSort } from "#ui/table/sort.ts";
import { useTable } from "#ui/table/useTable.ts";
import { formatFilteredCount } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import { BY_NAME, type Metric, METRIC_SORT_COLUMNS } from "./metric.ts";
import type { MetricListView } from "./metricData.ts";
import { MetricDetails } from "./MetricDetails.tsx";
import { metricListOptions } from "./metricQueries.ts";
import { MetricTable } from "./MetricTable.tsx";

interface MetricsPageProps {
  onOpenMetric: (metric: Metric) => void;
}

export function MetricsPage({ onOpenMetric }: MetricsPageProps) {
  const connection = useConnection();
  const search = useSearchField();
  const [sort, setSort] = useState(BY_NAME);
  const deferredSort = useDeferredValue(sort);
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const view: MetricListView = { search: search.deferredText, sort: deferredSort };
  const metricList = useSuspenseQuery(metricListOptions(connection, view));
  const { metrics, totalCount } = metricList.data;

  const table = useTable({
    rows: metrics,
    getId(metric) {
      return metric.metric_id;
    },
  });
  const selected = table.selected;
  const deferredSelected = useDeferredValue(selected);

  return (
    <box flexGrow={1}>
      <PageBody>
        <FilterBar>
          <ResultCount>{formatFilteredCount(metrics.length, totalCount, "metric")}</ResultCount>
        </FilterBar>
        {metricList.isError ? (
          <Placeholder text="Failed to load metrics" variant="error" />
        ) : !isDefined(selected) || !isDefined(deferredSelected) ? (
          <Placeholder
            text={search.deferredText !== "" ? "No metrics match" : "Waiting for metrics..."}
          />
        ) : (
          <SplitPane>
            <MetricTable table={table} sort={deferredSort} />
            <MetricDetails
              key={deferredSelected.metric_id}
              ref={detailsRef}
              metric={deferredSelected}
            />
          </SplitPane>
        )}
      </PageBody>
      <KeyHints>
        <Search search={search} placeholder="name, description, service, or key=value" />
        {isDefined(selected) && (
          <>
            <Key name="return" onPress={() => onOpenMetric(selected)}>
              open
            </Key>
            <CopyKey name="y" text={selected.name}>
              copy name
            </CopyKey>
          </>
        )}
        <Key name="o" onPress={() => setSort((s) => getNextSort(METRIC_SORT_COLUMNS, s, ["name"]))}>
          sort
        </Key>
        <Key name="shift+o" onPress={() => setSort((s) => ({ ...s, descending: !s.descending }))}>
          reverse
        </Key>
        {isDefined(selected) && <ScrollKeys scrollRef={detailsRef} />}
      </KeyHints>
    </box>
  );
}

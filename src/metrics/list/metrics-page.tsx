import type { ScrollBoxRenderable } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef } from "react";

import { metricListQuery } from "#metrics/metric-queries.ts";
import { BY_NAME, METRIC_SORT_COLUMNS, type Metric, type MetricSort } from "#metrics/metric.ts";
import type { MetricQuery } from "#metrics/read-metrics.ts";
import { useConnection } from "#query/connection.ts";
import { Meta } from "#ui/details.tsx";
import { CopyKey } from "#ui/keys/clipboard.tsx";
import { FocusScope } from "#ui/keys/focus.tsx";
import { Key, KeyHints, SortKeys } from "#ui/keys/key-hints.tsx";
import { PageBody } from "#ui/page-body.tsx";
import { Count, PageHeader } from "#ui/page-header.tsx";
import { Placeholder } from "#ui/placeholder.tsx";
import { ScrollKeys } from "#ui/scroll-box.tsx";
import { SearchInput } from "#ui/search/search-input.tsx";
import { SearchKeys } from "#ui/search/search-keys.tsx";
import { useSearch } from "#ui/search/use-search.ts";
import { Split } from "#ui/split.tsx";
import { useSelection } from "#ui/table/use-selection.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatShownCount } from "#utils/number.ts";

import { MetricDetails } from "./metric-details.tsx";
import { MetricTable } from "./metric-table.tsx";

export interface MetricsState {
  search: string;
  sort: MetricSort;
}

export const FIRST_METRICS_STATE: MetricsState = { search: "", sort: BY_NAME };

interface MetricsPageProps {
  state: MetricsState;
  onStateChange: (update: (state: MetricsState) => MetricsState) => void;
  onOpen: (metric: Metric) => void;
}

export function MetricsPage({ state, onStateChange, onOpen }: MetricsPageProps) {
  const connection = useConnection();
  const search = useSearch(state.search, (search) =>
    onStateChange((state) => ({ ...state, search })),
  );
  const deferredSort = useDeferredValue(state.sort);
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const query: MetricQuery = { search: search.deferredText, sort: deferredSort };
  const metricList = useSuspenseQuery(metricListQuery(connection, query));
  const { metrics, totalCount } = metricList.data;

  const selection = useSelection(metrics, (metric) => metric.metric_id);
  const { selected } = selection;
  const deferredSelected = useDeferredValue(selected);

  const browsing = !search.isEditing;

  return (
    <box flexGrow={1}>
      <PageBody>
        <PageHeader>
          <Meta>
            <Count>{formatShownCount(metrics.length, totalCount, "metric")}</Count>
          </Meta>
        </PageHeader>
        {metricList.isError ? (
          <Placeholder text="Failed to load metrics" variant="error" />
        ) : !isDefined(selected) || !isDefined(deferredSelected) ? (
          <Placeholder
            text={search.deferredText !== "" ? "No metrics match" : "Waiting for metrics..."}
          />
        ) : (
          <FocusScope focused={browsing}>
            <Split>
              <MetricTable selection={selection} sort={deferredSort} />
              <MetricDetails
                key={deferredSelected.metric_id}
                ref={detailsRef}
                metric={deferredSelected}
              />
            </Split>
          </FocusScope>
        )}
      </PageBody>
      <KeyHints>
        <SearchInput search={search} placeholder="name, description, service or key=value" />
        <SearchKeys search={search} />
        <FocusScope focused={browsing}>
          {isDefined(selected) && (
            <>
              <Key name="return" onPress={() => onOpen(selected)}>
                open
              </Key>
              <CopyKey name="y" text={selected.name}>
                copy name
              </CopyKey>
            </>
          )}
        </FocusScope>
        <FocusScope focused={browsing}>
          <SortKeys
            columns={METRIC_SORT_COLUMNS}
            ascending={["name"]}
            onChange={(update) =>
              onStateChange((state) => ({ ...state, sort: update(state.sort) }))
            }
          />
          {isDefined(selected) && <ScrollKeys target={detailsRef} />}
        </FocusScope>
      </KeyHints>
    </box>
  );
}

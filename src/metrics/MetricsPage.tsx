import type { ScrollBoxRenderable } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { Line } from "#ui/Details.tsx";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { Key, KeyHints } from "#ui/keys/KeyHints.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Count, PageHeader } from "#ui/PageHeader.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useRouter } from "#ui/router.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { SearchInput } from "#ui/search/SearchInput.tsx";
import { SearchKeys } from "#ui/search/SearchKeys.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { Split } from "#ui/Split.tsx";
import { nextSort } from "#ui/table/sort.ts";
import { useTable } from "#ui/table/useTable.ts";
import { formatFilteredCount } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import { BY_NAME, METRIC_SORT_COLUMNS } from "./metric.ts";
import type { MetricListView } from "./metricData.ts";
import { MetricDetails } from "./MetricDetails.tsx";
import { metricListQuery } from "./metricQueries.ts";
import { MetricTable } from "./MetricTable.tsx";

export function MetricsPage() {
  const router = useRouter();
  const connection = useConnection();
  const search = useSearchField();
  const [sort, setSort] = useState(BY_NAME);
  const deferredSort = useDeferredValue(sort);
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const view: MetricListView = { search: search.deferredText, sort: deferredSort };
  const metricList = useSuspenseQuery(metricListQuery(connection, view));
  const { metrics, totalCount } = metricList.data;

  const table = useTable({ rows: metrics, getId: (metric) => metric.metric_id });
  const selected = table.selected;
  const deferredSelected = useDeferredValue(selected);

  return (
    <box flexGrow={1}>
      <PageBody>
        <PageHeader>
          <Line>
            <Count>{formatFilteredCount(metrics.length, totalCount, "metric")}</Count>
          </Line>
        </PageHeader>
        {metricList.isError ? (
          <Placeholder text="Failed to load metrics" variant="error" />
        ) : !isDefined(selected) || !isDefined(deferredSelected) ? (
          <Placeholder
            text={search.deferredText !== "" ? "No metrics match" : "Waiting for metrics..."}
          />
        ) : (
          <Split>
            <MetricTable table={table} sort={deferredSort} />
            <MetricDetails
              key={deferredSelected.metric_id}
              ref={detailsRef}
              metric={deferredSelected}
            />
          </Split>
        )}
      </PageBody>
      <KeyHints>
        <SearchInput search={search} placeholder="name, description, service, or key=value" />
        <SearchKeys search={search} />
        {isDefined(selected) && (
          <>
            <Key name="return" onPress={() => router.push({ page: "series", metric: selected })}>
              open
            </Key>
            <CopyKey name="y" text={selected.name}>
              copy name
            </CopyKey>
          </>
        )}
        <Key
          name="o"
          onPress={() => setSort((old) => nextSort(METRIC_SORT_COLUMNS, old, ["name"]))}
        >
          sort
        </Key>
        <Key
          name="shift+o"
          onPress={() => setSort((old) => ({ ...old, descending: !old.descending }))}
        >
          reverse
        </Key>
        {isDefined(selected) && <ScrollKeys target={detailsRef} />}
      </KeyHints>
    </box>
  );
}

import type { ScrollBoxRenderable } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { Meta } from "#ui/Details.tsx";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { FocusScope } from "#ui/keys/Focus.tsx";
import { Key, KeyHints, SortKeys } from "#ui/keys/KeyHints.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Count, PageHeader } from "#ui/PageHeader.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useNavigate } from "#ui/router.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { SearchInput } from "#ui/search/SearchInput.tsx";
import { SearchKeys } from "#ui/search/SearchKeys.tsx";
import { useSearchField } from "#ui/search/useSearchField.ts";
import { Split } from "#ui/Split.tsx";
import { useSelection } from "#ui/table/useSelection.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatShownCount } from "#utils/number.ts";

import { BY_NAME, METRIC_SORT_COLUMNS } from "./metric.ts";
import { MetricDetails } from "./MetricDetails.tsx";
import { metricListQuery } from "./metricQueries.ts";
import { MetricTable } from "./MetricTable.tsx";
import type { MetricQuery } from "./readMetrics.ts";

export function MetricsPage() {
  const navigate = useNavigate();
  const connection = useConnection();
  const search = useSearchField();
  const [sort, setSort] = useState(BY_NAME);
  const deferredSort = useDeferredValue(sort);
  const detailsRef = useRef<ScrollBoxRenderable>(null);

  const query: MetricQuery = { search: search.deferredText, sort: deferredSort };
  const metricList = useSuspenseQuery(metricListQuery(connection, query));
  const { metrics, totalCount } = metricList.data;

  const selection = useSelection(metrics, (metric) => metric.metric_id);
  const { selected } = selection;
  const deferredSelected = useDeferredValue(selected);

  const isBrowsing = !search.isEditing;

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
          <FocusScope focused={isBrowsing}>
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
        <FocusScope focused={isBrowsing}>
          {isDefined(selected) && (
            <>
              <Key
                name="return"
                onPress={() => navigate({ to: "/metrics/series", search: { metric: selected } })}
              >
                open
              </Key>
              <CopyKey name="y" text={selected.name}>
                copy name
              </CopyKey>
            </>
          )}
        </FocusScope>
        <FocusScope focused={isBrowsing}>
          <SortKeys
            columns={METRIC_SORT_COLUMNS}
            ascending={["name"]}
            onChange={(action) => setSort(action)}
          />
          {isDefined(selected) && <ScrollKeys target={detailsRef} />}
        </FocusScope>
      </KeyHints>
    </box>
  );
}

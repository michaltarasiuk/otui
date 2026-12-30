import { useSuspenseQueries } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { BackKey } from "#ui/keys/BackKey.tsx";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { Key, KeyHints } from "#ui/keys/KeyHints.tsx";
import { Region, RegionsContext, useRegions } from "#ui/keys/Region.tsx";
import { PaddedBox } from "#ui/PaddedBox.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useRouter } from "#ui/router.tsx";
import { SplitPane } from "#ui/SplitPane.tsx";
import { useTable } from "#ui/table/useTable.ts";
import { isDefined } from "#utils/isDefined.ts";

import { OperationDiffTable } from "./OperationDiffTable.tsx";
import {
  diffOperations,
  diffSpans,
  hasChanged,
  isAddedOrRemoved,
  getSelfDelta,
  type SpanDiff,
} from "./spanDiff.ts";
import { SpanDiffTable } from "./SpanDiffTable.tsx";
import { TraceCompareHeader } from "./TraceCompareHeader.tsx";
import { spansOptions } from "./traceQueries.ts";

interface TraceComparePageProps {
  before: string;
  after: string;
}

export function TraceComparePage({ before, after }: TraceComparePageProps) {
  const router = useRouter();
  const connection = useConnection();
  const [isReversed, setIsReversed] = useState(false);
  const deferredIsReversed = useDeferredValue(isReversed);
  const [changedOnly, setChangedOnly] = useState(false);

  const [beforeId, afterId] = deferredIsReversed ? [after, before] : [before, after];

  const [beforeSpans, afterSpans] = useSuspenseQueries({
    queries: [spansOptions(connection, beforeId), spansOptions(connection, afterId)],
  });
  const [root] = afterSpans.data;
  const isTraceMissing = !isDefined(root) || beforeSpans.data.length === 0;

  const allDiffs = diffSpans(beforeSpans.data, afterSpans.data);
  const diffs = changedOnly ? allDiffs.filter((diff) => hasChanged(diff)) : allDiffs;
  const table = useTable({
    rows: diffs,
    getId(diff) {
      return diff.id;
    },
  });
  const selected = table.selected;

  const operations = diffOperations(beforeSpans.data, afterSpans.data);
  const operationTable = useTable({
    rows: operations,
    getId(operation) {
      return operation.id;
    },
  });

  const maxDeltaMs = Math.max(
    allDiffs.reduce((acc, diff) => Math.max(acc, Math.abs(getSelfDelta(diff))), 0),
    operations.reduce((acc, operation) => Math.max(acc, Math.abs(getSelfDelta(operation))), 0),
  );

  const regions = useRegions(["spans", "operations"]);

  function openTrace(traceId: string, spanId: string) {
    router.push({ page: "trace", traceId, spanId });
  }

  function openSpan({ before, after }: SpanDiff) {
    if (isDefined(after) && (!isDefined(before) || after.duration_ms >= before.duration_ms)) {
      openTrace(afterId, after.span_id);
    } else if (isDefined(before)) {
      openTrace(beforeId, before.span_id);
    }
  }

  return (
    <RegionsContext value={regions}>
      <box flexGrow={1}>
        <PageBody>
          {beforeSpans.isError || afterSpans.isError ? (
            <Placeholder text="Failed to load traces" variant="error" />
          ) : isTraceMissing ? (
            <Placeholder text="A compared trace is no longer stored" />
          ) : (
            <>
              <PaddedBox>
                <TraceCompareHeader
                  beforeId={beforeId}
                  afterId={afterId}
                  root={root}
                  beforeSpans={beforeSpans.data}
                  afterSpans={afterSpans.data}
                />
              </PaddedBox>
              <SplitPane>
                <Region name="spans">
                  {diffs.length === 0 ? (
                    <Placeholder text="No span changed" />
                  ) : (
                    <SpanDiffTable table={table} maxDeltaMs={maxDeltaMs} />
                  )}
                </Region>
                <Region name="operations">
                  <OperationDiffTable table={operationTable} maxDeltaMs={maxDeltaMs} />
                </Region>
              </SplitPane>
            </>
          )}
        </PageBody>
        <KeyHints>
          <BackKey />
          {regions.active === "spans" && !isTraceMissing && (
            <>
              {isDefined(selected) && (
                <Key
                  name="return"
                  description="open the span in the trace where it took longer"
                  onPress={() => openSpan(selected)}
                >
                  open
                </Key>
              )}
              {table.rows.some((diff) => isAddedOrRemoved(diff)) && (
                <>
                  <Key
                    name="e"
                    description="next added or removed span"
                    onPress={() => table.moveToMatch(1, (diff) => isAddedOrRemoved(diff))}
                  >
                    added/removed
                  </Key>
                  <Key
                    name="shift+e"
                    description="previous added or removed span"
                    onPress={() => table.moveToMatch(-1, (diff) => isAddedOrRemoved(diff))}
                  />
                </>
              )}
              <Key
                name="d"
                description={changedOnly ? "show every span" : "show only the spans that changed"}
                onPress={() => setChangedOnly((co) => !co)}
              >
                {changedOnly ? "all spans" : "changed"}
              </Key>
            </>
          )}
          <Key name="x" description="swap the traces" onPress={() => setIsReversed((ir) => !ir)}>
            swap
          </Key>
          <CopyKey name="y" text={afterId}>
            copy id
          </CopyKey>
        </KeyHints>
      </box>
    </RegionsContext>
  );
}

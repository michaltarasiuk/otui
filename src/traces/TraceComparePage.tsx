import { useSuspenseQueries } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";

import { useConnection } from "#query/ConnectionContext.ts";
import { BackKey } from "#ui/keys/BackKey.tsx";
import { CopyKey } from "#ui/keys/Clipboard.tsx";
import { Key, KeyHints, StepKeys } from "#ui/keys/KeyHints.tsx";
import { Region, RegionKeys, useRegions } from "#ui/keys/Region.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { PageHeader } from "#ui/PageHeader.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useNavigate, useParams } from "#ui/router.tsx";
import { Split } from "#ui/Split.tsx";
import { useSelection } from "#ui/table/useSelection.ts";
import { isDefined } from "#utils/isDefined.ts";

import { OperationDiffTable } from "./OperationDiffTable.tsx";
import {
  diffOperations,
  diffSpans,
  hasChanged,
  isAddedOrRemoved,
  operationDelta,
  selfDelta,
  type SpanDiff,
} from "./spanDiff.ts";
import { SpanDiffTable } from "./SpanDiffTable.tsx";
import { TraceCompareHeader } from "./TraceCompareHeader.tsx";
import { traceSpansQuery } from "./traceQueries.ts";

export function TraceComparePage() {
  const { before, after } = useParams({ from: "/traces/$before/vs/$after" });
  const navigate = useNavigate();
  const connection = useConnection();
  const [isSwapped, setIsSwapped] = useState(false);
  const deferredIsSwapped = useDeferredValue(isSwapped);
  const [showChangedOnly, setShowChangedOnly] = useState(false);

  const [beforeId, afterId] = deferredIsSwapped ? [after, before] : [before, after];

  const [beforeSpans, afterSpans] = useSuspenseQueries({
    queries: [traceSpansQuery(connection, beforeId), traceSpansQuery(connection, afterId)],
  });
  const [root] = afterSpans.data;
  const isGone = !isDefined(root) || beforeSpans.data.length === 0;

  const allRows = diffSpans(beforeSpans.data, afterSpans.data);
  const rows = showChangedOnly ? allRows.filter((row) => hasChanged(row)) : allRows;
  const selection = useSelection(rows, (row) => row.id);
  const { selected } = selection;

  const operations = diffOperations(beforeSpans.data, afterSpans.data);
  const operationSelection = useSelection(operations, (operation) => operation.id);

  const maxDeltaMs = Math.max(
    allRows.reduce((max, row) => Math.max(max, Math.abs(selfDelta(row))), 0),
    operations.reduce((max, operation) => Math.max(max, Math.abs(operationDelta(operation))), 0),
  );

  const regions = useRegions(["spans", "operations"]);

  function openTrace(traceId: string, spanId: string) {
    navigate({ to: "/traces/$traceId", params: { traceId }, search: { spanId } });
  }

  function handleOpenSlower({ before, after }: SpanDiff) {
    if (isDefined(after) && (!isDefined(before) || after.duration_ms >= before.duration_ms)) {
      openTrace(afterId, after.span_id);
    } else if (isDefined(before)) {
      openTrace(beforeId, before.span_id);
    }
  }

  return (
    <box flexGrow={1}>
      <PageBody>
        {beforeSpans.isError || afterSpans.isError ? (
          <Placeholder text="Failed to load traces" variant="error" />
        ) : isGone ? (
          <Placeholder text="A compared trace is no longer available" />
        ) : (
          <>
            <PageHeader>
              <TraceCompareHeader
                beforeId={beforeId}
                afterId={afterId}
                root={root}
                before={beforeSpans.data}
                after={afterSpans.data}
              />
            </PageHeader>
            <Split>
              <Region regions={regions} name="spans">
                {rows.length === 0 ? (
                  <Placeholder text="No span changed" />
                ) : (
                  <SpanDiffTable selection={selection} maxDeltaMs={maxDeltaMs} />
                )}
              </Region>
              <Region regions={regions} name="operations">
                <OperationDiffTable selection={operationSelection} maxDeltaMs={maxDeltaMs} />
              </Region>
            </Split>
          </>
        )}
      </PageBody>
      <KeyHints>
        <BackKey />
        <Region regions={regions} name="spans">
          {!isGone && (
            <>
              {isDefined(selected) && (
                <Key
                  name="return"
                  description="open the span in the trace where it took longer"
                  onPress={() => handleOpenSlower(selected)}
                >
                  open
                </Key>
              )}
              {selection.items.some((row) => isAddedOrRemoved(row)) && (
                <StepKeys
                  forward="e"
                  backward="shift+e"
                  forwardDescription="next added or removed span"
                  backwardDescription="previous added or removed span"
                  onStep={(step) => selection.jump(step, (row) => isAddedOrRemoved(row))}
                >
                  added/removed
                </StepKeys>
              )}
              <Key
                name="d"
                description={
                  showChangedOnly ? "show every span" : "show only the spans that changed"
                }
                onPress={() => setShowChangedOnly((prevShowChangedOnly) => !prevShowChangedOnly)}
              >
                {showChangedOnly ? "all spans" : "changed"}
              </Key>
            </>
          )}
        </Region>
        <Key
          name="x"
          description="swap the traces"
          onPress={() => setIsSwapped((prevIsSwapped) => !prevIsSwapped)}
        >
          swap
        </Key>
        <CopyKey name="y" text={afterId}>
          copy id
        </CopyKey>
        <RegionKeys regions={regions} />
      </KeyHints>
    </box>
  );
}

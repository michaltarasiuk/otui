import { useSuspenseQueries } from "@tanstack/react-query";
import { useDeferredValue } from "react";

import { useConnection } from "#query/connection.ts";
import {
  diffOperations,
  diffSpans,
  hasChanged,
  isAddedOrRemoved,
  operationDelta,
  selfDelta,
  type SpanDiff,
} from "#traces/span-diff.ts";
import { traceSpansQuery } from "#traces/trace-queries.ts";
import { CopyKey } from "#ui/keys/clipboard.tsx";
import { Key, KeyHints, StepKeys } from "#ui/keys/key-hints.tsx";
import { Region, RegionKeys, useRegions } from "#ui/keys/region.tsx";
import { PageBody } from "#ui/page-body.tsx";
import { PageHeader } from "#ui/page-header.tsx";
import { Placeholder } from "#ui/placeholder.tsx";
import { Split } from "#ui/split.tsx";
import { useSelection } from "#ui/table/use-selection.ts";
import { isDefined } from "#utils/is-defined.ts";

import { OperationDiffTable } from "./operation-diff-table.tsx";
import { SpanDiffTable } from "./span-diff-table.tsx";
import { TraceCompareHeader } from "./trace-compare-header.tsx";

export interface CompareState {
  swapped: boolean;
  changedOnly: boolean;
}

export const FIRST_COMPARE_STATE: CompareState = { swapped: false, changedOnly: false };

interface TraceComparePageProps {
  before: string;
  after: string;
  state: CompareState;
  onStateChange: (update: (state: CompareState) => CompareState) => void;
  onBack: () => void;
  onOpenTrace: (traceId: string, spanId: string) => void;
}

export function TraceComparePage({
  before,
  after,
  state,
  onStateChange,
  onBack,
  onOpenTrace,
}: TraceComparePageProps) {
  const connection = useConnection();
  const deferredSwapped = useDeferredValue(state.swapped);
  const { changedOnly } = state;

  const [beforeId, afterId] = deferredSwapped ? [after, before] : [before, after];

  const [beforeSpans, afterSpans] = useSuspenseQueries({
    queries: [traceSpansQuery(connection, beforeId), traceSpansQuery(connection, afterId)],
  });
  const [root] = afterSpans.data;
  const gone = !isDefined(root) || beforeSpans.data.length === 0;

  const allRows = diffSpans(beforeSpans.data, afterSpans.data);
  const rows = changedOnly ? allRows.filter((row) => hasChanged(row)) : allRows;
  const selection = useSelection(rows, (row) => row.id);
  const { selected } = selection;

  const operations = diffOperations(beforeSpans.data, afterSpans.data);
  const operationSelection = useSelection(operations, (operation) => operation.id);

  const maxDeltaMs = Math.max(
    allRows.reduce((max, row) => Math.max(max, Math.abs(selfDelta(row))), 0),
    operations.reduce((max, operation) => Math.max(max, Math.abs(operationDelta(operation))), 0),
  );

  const regions = useRegions(["spans", "operations"]);

  function openSlower({ before, after }: SpanDiff) {
    if (isDefined(after) && (!isDefined(before) || after.duration_ms >= before.duration_ms)) {
      onOpenTrace(afterId, after.span_id);
    } else if (isDefined(before)) {
      onOpenTrace(beforeId, before.span_id);
    }
  }

  return (
    <box flexGrow={1}>
      <PageBody>
        {beforeSpans.isError || afterSpans.isError ? (
          <Placeholder text="Failed to load traces" variant="error" />
        ) : gone ? (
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
        <Key name="escape" onPress={() => onBack()}>
          back
        </Key>
        <Region regions={regions} name="spans">
          {!gone && (
            <>
              {isDefined(selected) && (
                <Key
                  name="return"
                  description="open the span in the trace where it took longer"
                  onPress={() => openSlower(selected)}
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
                description={changedOnly ? "show every span" : "show only the spans that changed"}
                onPress={() =>
                  onStateChange((state) => ({ ...state, changedOnly: !state.changedOnly }))
                }
              >
                {changedOnly ? "all spans" : "changed"}
              </Key>
            </>
          )}
        </Region>
        <Key
          name="x"
          description="swap the traces"
          onPress={() => onStateChange((state) => ({ ...state, swapped: !state.swapped }))}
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

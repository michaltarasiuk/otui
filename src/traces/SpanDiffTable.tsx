import { COLUMN_SERVICE_WIDTH } from "#ui/columns.ts";
import { DeltaBar, DeltaScale } from "#ui/DeltaBar.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Cell, type Column, Table } from "#ui/table/Table.tsx";
import type { Selection } from "#ui/table/useSelection.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { indent } from "#utils/text.ts";
import { formatDuration, formatOffset } from "#utils/time.ts";

import type { Span } from "./span.ts";
import { selfDelta, spanChange, type SpanDiff } from "./spanDiff.ts";

const COLUMN_DURATION_WIDTH = 11;

function change(row: SpanDiff) {
  const kind = spanChange(row);
  return kind === "changed" ? formatOffset(selfDelta(row)) : kind;
}

function isError({ before, after }: SpanDiff) {
  return (before?.is_error ?? false) || (after?.is_error ?? false);
}

interface SelfTimeCellProps {
  span?: Span;
  selfMs: number;
}

function SelfTimeCell({ span, selfMs }: SelfTimeCellProps) {
  return <Cell muted={!isDefined(span)}>{isDefined(span) ? formatDuration(selfMs) : "-"}</Cell>;
}

interface SpanDiffTableProps {
  selection: Selection<SpanDiff>;
  maxDeltaMs: number;
}

export function SpanDiffTable({ selection, maxDeltaMs }: SpanDiffTableProps) {
  const columns = {
    service: { title: "Service", width: COLUMN_SERVICE_WIDTH, hideOrder: 3 },
    name: { title: "Name", grow: 3, minWidth: 12 },
    selfBefore: {
      title: "Self before",
      width: COLUMN_DURATION_WIDTH,
      align: "right",
      hideOrder: 2,
    },
    selfAfter: { title: "Self after", width: COLUMN_DURATION_WIDTH, align: "right", hideOrder: 2 },
    change: { title: "Change", width: 9, align: "right" },
    bar: { title: <DeltaScale maxDeltaMs={maxDeltaMs} />, grow: 2, minWidth: 8, hideOrder: 1 },
  } satisfies Record<string, Column>;

  return (
    <Table selection={selection} columns={columns}>
      {(row) => ({
        service: (
          <Cell muted>{isDefined(row.serviceName) && <ServiceName name={row.serviceName} />}</Cell>
        ),
        name: (
          <Cell color={isError(row) ? THEME.textError : THEME.text}>
            {indent(row.depth)}
            {row.name}
          </Cell>
        ),
        selfBefore: <SelfTimeCell span={row.before} selfMs={row.beforeSelfMs} />,
        selfAfter: <SelfTimeCell span={row.after} selfMs={row.afterSelfMs} />,
        change: <Cell>{change(row)}</Cell>,
        bar: <DeltaBar deltaMs={selfDelta(row)} maxDeltaMs={maxDeltaMs} />,
      })}
    </Table>
  );
}

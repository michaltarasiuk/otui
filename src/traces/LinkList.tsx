import { KeyValueList } from "#ui/KeyValueList.tsx";
import { LabeledRow } from "#ui/LabeledRow.tsx";
import { FullWidthBox } from "#ui/PaddedBox.tsx";
import { Section } from "#ui/Section.tsx";
import { Cell, CellText, type Column, TableRow } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";

import type { Span, SpanLink } from "./span.ts";

function getLinkedSpanLabel({ trace_id, span_id, is_trace_stored }: SpanLink, traceId: string) {
  if (trace_id === traceId) {
    return `${span_id} (this trace)`;
  }
  return is_trace_stored ? span_id : `${span_id} (not stored)`;
}

export function getLinkKey(link: SpanLink) {
  return `${link.trace_id} ${link.span_id}`;
}

export function canOpenLink(link: SpanLink, traceId: string, spans: Span[]) {
  if (link.trace_id === traceId) {
    return spans.some((span) => span.span_id === link.span_id);
  }
  return link.is_trace_stored;
}

interface LinkListProps {
  traceId: string;
  table: TableState<SpanLink>;
}

export function LinkList({ traceId, table }: LinkListProps) {
  if (table.rows.length === 0) {
    return null;
  }

  const columns: Column<SpanLink>[] = [
    {
      id: "link",
      header: "Link",
      width: { grow: 1 },
      cell(link) {
        return (
          <>
            <LabeledRow label={<CellText muted={!link.is_trace_stored}>{link.trace_id}</CellText>}>
              <Cell muted={!link.is_trace_stored}>{getLinkedSpanLabel(link, traceId)}</Cell>
            </LabeledRow>
            <KeyValueList nested entries={link.attributes} />
          </>
        );
      },
    },
  ];

  return (
    <Section title="Links">
      <FullWidthBox>
        {table.rows.map((link, i) => (
          <TableRow key={table.getId(link)} table={table} columns={columns} row={link} index={i} />
        ))}
      </FullWidthBox>
    </Section>
  );
}

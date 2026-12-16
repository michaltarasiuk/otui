import { KeyValueList } from "#ui/KeyValueList.tsx";
import { Section } from "#ui/Section.tsx";
import { Cell, createColumnHelper, TableRow } from "#ui/table/Table.tsx";
import type { Table } from "#ui/table/useTable.ts";

import type { Span, SpanLink } from "./span.ts";

const columnHelper = createColumnHelper<SpanLink>();

function linkLabel(link: SpanLink, traceId: string) {
  const ids = `${link.trace_id} ${link.span_id}`;
  if (link.trace_id === traceId) {
    return `${ids} (this trace)`;
  }
  return link.is_trace_stored ? ids : `${ids} (not stored)`;
}

export function linkKey(link: SpanLink) {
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
  table: Table<SpanLink>;
}

export function LinkList({ traceId, table }: LinkListProps) {
  const { rows } = table;
  if (rows.length === 0) {
    return null;
  }

  const columns = [
    columnHelper.display({
      id: "link",
      header: "Link",
      grow: 1,
      cell: ({ row }) => (
        <>
          <Cell muted={!row.item.is_trace_stored}>{linkLabel(row.item, traceId)}</Cell>
          {row.item.attributes.length > 0 && (
            <box paddingLeft={2}>
              <KeyValueList entries={row.item.attributes} />
            </box>
          )}
        </>
      ),
    }),
  ];

  return (
    <Section title="Links">
      {rows.map((row) => (
        <TableRow key={row.id} columns={columns} row={row} />
      ))}
    </Section>
  );
}

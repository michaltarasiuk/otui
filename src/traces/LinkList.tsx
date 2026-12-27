import { KeyValueList } from "#ui/KeyValueList.tsx";
import { Section } from "#ui/Section.tsx";
import { Cell, type Column, TableRow } from "#ui/table/Table.tsx";
import type { TableState } from "#ui/table/useTable.ts";

import type { Span, SpanLink } from "./span.ts";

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
            <Cell muted={!link.is_trace_stored}>{linkLabel(link, traceId)}</Cell>
            {link.attributes.length > 0 && (
              <box paddingLeft={2}>
                <KeyValueList entries={link.attributes} />
              </box>
            )}
          </>
        );
      },
    },
  ];

  return (
    <Section title="Links">
      {table.rows.map((link, index) => (
        <TableRow
          key={table.getId(link)}
          table={table}
          columns={columns}
          row={link}
          index={index}
        />
      ))}
    </Section>
  );
}

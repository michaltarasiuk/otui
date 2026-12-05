import type { Span, SpanLink } from "#traces/span.ts";
import { KeyValueList } from "#ui/key-value-list.tsx";
import { Section } from "#ui/section.tsx";
import { Selectable } from "#ui/table/rows.tsx";
import { Cell, Row } from "#ui/table/table.tsx";
import type { Selection } from "#ui/table/use-selection.ts";

function linkLabel(link: SpanLink, traceId: string) {
  const ids = `${link.trace_id} ${link.span_id}`;
  if (link.trace_id === traceId) {
    return `${ids} (this trace)`;
  }
  return link.has_trace ? ids : `${ids} (not stored)`;
}

export function canOpenLink(link: SpanLink, traceId: string, spans: Span[]) {
  if (link.trace_id === traceId) {
    return spans.some((span) => span.span_id === link.span_id);
  }
  return link.has_trace;
}

interface LinkListProps {
  traceId: string;
  selection: Selection<SpanLink>;
}

export function LinkList({ traceId, selection }: LinkListProps) {
  if (selection.items.length === 0) {
    return null;
  }

  return (
    <Section title="Links">
      {selection.items.map((link) => (
        <Selectable key={link.span_id} selection={selection} item={link}>
          <Row>
            <Cell grow={1} muted={!link.has_trace}>
              {linkLabel(link, traceId)}
            </Cell>
          </Row>
          {link.attributes.length > 0 && (
            <box paddingLeft={2}>
              <KeyValueList entries={link.attributes} />
            </box>
          )}
        </Selectable>
      ))}
    </Section>
  );
}

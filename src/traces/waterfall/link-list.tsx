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

export function linkKey(link: SpanLink) {
  return `${link.trace_id} ${link.span_id}`;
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
        <Selectable key={linkKey(link)} selection={selection} item={link}>
          <Row>
            <box flexGrow={1}>
              <Cell muted={!link.has_trace}>{linkLabel(link, traceId)}</Cell>
              {link.attributes.length > 0 && (
                <box paddingLeft={2}>
                  <KeyValueList entries={link.attributes} />
                </box>
              )}
            </box>
          </Row>
        </Selectable>
      ))}
    </Section>
  );
}

import type { ScrollBoxRenderable } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/connection.ts";
import type { Span, SpanContent } from "#traces/span.ts";
import { spanContentQuery } from "#traces/trace-queries.ts";
import { Description, DetailsHeader, Id, Meta, Fact, Title } from "#ui/details.tsx";
import { ErrorBoundary } from "#ui/error-boundary.tsx";
import { AttributesSection, KeyValueList, ScopeSection } from "#ui/key-value-list.tsx";
import { ScrollBox } from "#ui/scroll-box.tsx";
import { Section } from "#ui/section.tsx";
import { ServiceName } from "#ui/service-name.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatDuration, formatOffset, formatTime } from "#utils/time.ts";

interface SpanHeadingProps {
  span: Span;
}

function SpanHeading({ span }: SpanHeadingProps) {
  const detached = span.depth === 0 && isDefined(span.parent_span_id);

  return (
    <>
      <DetailsHeader>
        <Title color={span.is_error ? THEME.textError : THEME.text}>{span.name}</Title>
        <Id>{span.span_id}</Id>
      </DetailsHeader>
      <Meta>
        {isDefined(span.service_name) && (
          <Fact>
            <ServiceName name={span.service_name} />
          </Fact>
        )}
        <Fact>{span.kind}</Fact>
        <Fact>
          {formatTime(span.start_time)} {formatOffset(span.offset_ms)}
        </Fact>
        <Fact>{formatDuration(span.duration_ms)}</Fact>
        {detached && <Fact>parent {span.parent_span_id} not received</Fact>}
      </Meta>
    </>
  );
}

interface SpanStatusProps {
  span: Span;
}

function SpanStatus({ span }: SpanStatusProps) {
  if (!isDefined(span.status_message)) {
    return null;
  }
  return (
    <Description color={span.is_error ? THEME.textError : THEME.textMuted}>
      {span.status_message}
    </Description>
  );
}

interface EventListProps {
  events: SpanContent["events"];
}

function EventList({ events }: EventListProps) {
  if (events.length === 0) {
    return null;
  }
  return (
    <Section title="Events">
      {events.map((event) => (
        <box key={event.event_id}>
          <text fg={THEME.text}>
            {isDefined(event.offset_ms) && (
              <span fg={THEME.textMuted}>{formatOffset(event.offset_ms)} </span>
            )}
            {event.name}
          </text>
          {event.attributes.length > 0 && (
            <box paddingLeft={2}>
              <KeyValueList entries={event.attributes} />
            </box>
          )}
        </box>
      ))}
    </Section>
  );
}

interface SpanSectionsProps {
  traceId: string;
  spanId: string;
  children: React.ReactNode;
}

function SpanSections({ traceId, spanId, children }: SpanSectionsProps) {
  const connection = useConnection();
  const { data: content } = useSuspenseQuery(spanContentQuery(connection, traceId, spanId));

  if (!isDefined(content)) {
    return <Description>Span is no longer stored</Description>;
  }

  return (
    <>
      <EventList events={content.events} />
      <AttributesSection title="Attributes" entries={content.attributes} />
      {children}
      <AttributesSection title="Resource" entries={content.resource_attributes} />
      <ScopeSection
        name={content.scope_name}
        version={content.scope_version}
        attributes={content.scope_attributes}
      />
    </>
  );
}

interface SpanDetailsProps {
  ref: React.Ref<ScrollBoxRenderable>;
  traceId: string;
  span: Span;
  children: React.ReactNode;
}

export function SpanDetails({ ref, traceId, span, children }: SpanDetailsProps) {
  return (
    <>
      <SpanHeading span={span} />
      <SpanStatus span={span} />
      <ScrollBox ref={ref}>
        <ErrorBoundary
          fallback={<Description color={THEME.textError}>Failed to load span details</Description>}
        >
          <SpanSections traceId={traceId} spanId={span.span_id}>
            {children}
          </SpanSections>
        </ErrorBoundary>
      </ScrollBox>
    </>
  );
}

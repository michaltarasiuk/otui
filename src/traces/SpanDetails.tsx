import type { ScrollBoxRenderable } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import { Header } from "#ui/Header.tsx";
import { AttributesSection, KeyValueList, ScopeSection } from "#ui/KeyValueList.tsx";
import { LabeledRow } from "#ui/LabeledRow.tsx";
import { PaddedBox } from "#ui/PaddedBox.tsx";
import { QueryErrorBoundary } from "#ui/QueryErrorBoundary.tsx";
import { ScrollBox } from "#ui/ScrollBox.tsx";
import { Section } from "#ui/Section.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Paragraph, Text } from "#ui/Text.tsx";
import { THEME } from "#ui/theme.ts";
import { formatDuration, formatSignedDuration, formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { Span, SpanContent } from "./span.ts";
import { spanContentOptions } from "./traceQueries.ts";

interface SpanDetailsProps {
  ref: React.Ref<ScrollBoxRenderable>;
  traceId: string;
  span: Span;
  children: React.ReactNode;
}

export function SpanDetails({ ref, traceId, span, children }: SpanDetailsProps) {
  return (
    <>
      <PaddedBox>
        <SpanHeader span={span} />
        <MissingParent span={span} />
        <SpanStatus span={span} />
      </PaddedBox>
      <ScrollBox ref={ref}>
        <QueryErrorBoundary fallback={<SpanDetailsError />}>
          <SpanSections traceId={traceId} spanId={span.span_id}>
            {children}
          </SpanSections>
        </QueryErrorBoundary>
      </ScrollBox>
    </>
  );
}

interface SpanHeaderProps {
  span: Span;
}

function SpanHeader({ span }: SpanHeaderProps) {
  return (
    <Header
      title={span.name}
      titleColor={span.is_error ? THEME.textError : THEME.text}
      subtitle={span.span_id}
    >
      {isDefined(span.service_name) && (
        <Text>
          <ServiceName name={span.service_name} />
        </Text>
      )}
      <Text>{span.kind}</Text>
      <Text>
        {formatTime(span.start_time)} {formatSignedDuration(span.offset_ms)}
      </Text>
      <Text>{formatDuration(span.duration_ms)}</Text>
    </Header>
  );
}

interface MissingParentProps {
  span: Span;
}

function MissingParent({ span }: MissingParentProps) {
  if (span.depth > 0 || !isDefined(span.parent_span_id)) {
    return null;
  }
  return <Paragraph>parent {span.parent_span_id} not received</Paragraph>;
}

interface SpanStatusProps {
  span: Span;
}

function SpanStatus({ span }: SpanStatusProps) {
  if (!isDefined(span.status_message)) {
    return null;
  }
  return (
    <Paragraph color={span.is_error ? THEME.textError : THEME.textMuted}>
      {span.status_message}
    </Paragraph>
  );
}

interface SpanSectionsProps {
  traceId: string;
  spanId: string;
  children: React.ReactNode;
}

function SpanSections({ traceId, spanId, children }: SpanSectionsProps) {
  const connection = useConnection();
  const { data: content, isError } = useSuspenseQuery(
    spanContentOptions(connection, { traceId, spanId }),
  );

  if (isError) {
    return <SpanDetailsError />;
  }
  if (!isDefined(content)) {
    return <Paragraph>This span is no longer stored</Paragraph>;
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
          <LabeledRow
            label={isDefined(event.offset_ms) ? formatSignedDuration(event.offset_ms) : "-"}
          >
            <text fg={THEME.text}>{event.name}</text>
          </LabeledRow>
          <KeyValueList nested entries={event.attributes} />
        </box>
      ))}
    </Section>
  );
}

function SpanDetailsError() {
  return <Paragraph color={THEME.textError}>Failed to load span details</Paragraph>;
}

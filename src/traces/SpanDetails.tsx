import type { ScrollBoxRenderable } from "@opentui/core";
import { useSuspenseQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import { Description, DetailsHeader, Subtitle, InfoRow, InfoText, Title } from "#ui/Details.tsx";
import { AttributesSection, KeyValueList, ScopeSection } from "#ui/KeyValueList.tsx";
import { QueryErrorBoundary } from "#ui/QueryErrorBoundary.tsx";
import { ScrollBox } from "#ui/ScrollBox.tsx";
import { Section } from "#ui/Section.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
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
      <SpanHeader span={span} />
      <SpanStatus span={span} />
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
  const isParentMissing = span.depth === 0 && isDefined(span.parent_span_id);

  return (
    <>
      <DetailsHeader>
        <Title color={span.is_error ? THEME.textError : THEME.text}>{span.name}</Title>
        <Subtitle>{span.span_id}</Subtitle>
      </DetailsHeader>
      <InfoRow>
        {isDefined(span.service_name) && (
          <InfoText>
            <ServiceName name={span.service_name} />
          </InfoText>
        )}
        <InfoText>{span.kind}</InfoText>
        <InfoText>
          {formatTime(span.start_time)} {formatSignedDuration(span.offset_ms)}
        </InfoText>
        <InfoText>{formatDuration(span.duration_ms)}</InfoText>
        {isParentMissing && <InfoText>parent {span.parent_span_id} not received</InfoText>}
      </InfoRow>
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
    return <Description>This span is no longer stored</Description>;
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
          <text fg={THEME.text}>
            {isDefined(event.offset_ms) && (
              <span fg={THEME.textMuted}>{formatSignedDuration(event.offset_ms)} </span>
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

function SpanDetailsError() {
  return <Description color={THEME.textError}>Failed to load span details</Description>;
}

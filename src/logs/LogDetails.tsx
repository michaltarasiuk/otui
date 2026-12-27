import type { ScrollBoxRenderable } from "@opentui/core";
import { TextAttributes } from "@opentui/core";

import { DetailsHeader, Subtitle, InfoRow, InfoText } from "#ui/Details.tsx";
import { AttributesSection, ScopeSection } from "#ui/KeyValueList.tsx";
import { ScrollBox } from "#ui/ScrollBox.tsx";
import { Section } from "#ui/Section.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { THEME } from "#ui/theme.ts";
import { formatJson, formatTime } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { Log } from "./log.ts";
import { getSeverityColor } from "./severityColor.ts";

interface LogDetailsProps {
  ref: React.Ref<ScrollBoxRenderable>;
  log: Log;
}

export function LogDetails({ ref, log }: LogDetailsProps) {
  return (
    <>
      <LogHeader log={log} />
      <ScrollBox ref={ref}>
        <LogBody body={log.body} />
        <AttributesSection title="Attributes" entries={log.attributes} />
        <AttributesSection title="Resource" entries={log.resource_attributes} />
        <ScopeSection
          name={log.scope_name}
          version={log.scope_version}
          attributes={log.scope_attributes}
        />
      </ScrollBox>
    </>
  );
}

interface LogHeaderProps {
  log: Log;
}

function LogHeader({ log }: LogHeaderProps) {
  const severityLabel = log.severity ?? log.severity_text;

  return (
    <DetailsHeader>
      <InfoRow>
        {isDefined(severityLabel) && (
          <SeverityLabel severity={log.severity}>{severityLabel}</SeverityLabel>
        )}
        {isDefined(log.service_name) && (
          <InfoText>
            <ServiceName name={log.service_name} />
          </InfoText>
        )}
        {isDefined(log.time) && <InfoText>{formatTime(log.time)}</InfoText>}
        {isDefined(log.event_name) && <InfoText>{log.event_name}</InfoText>}
      </InfoRow>
      {isDefined(log.trace_id) && (
        <Subtitle>
          {log.trace_id} {log.span_id}
        </Subtitle>
      )}
    </DetailsHeader>
  );
}

interface SeverityLabelProps {
  severity: Log["severity"];
  children: string;
}

function SeverityLabel({ severity, children }: SeverityLabelProps) {
  return (
    <text fg={getSeverityColor(severity)} attributes={TextAttributes.BOLD} flexShrink={0}>
      {children}
    </text>
  );
}

interface LogBodyProps {
  body: Log["body"];
}

function LogBody({ body }: LogBodyProps) {
  if (!isDefined(body)) {
    return null;
  }
  return (
    <Section title="Body">
      <text fg={THEME.text}>{formatJson(body)}</text>
    </Section>
  );
}

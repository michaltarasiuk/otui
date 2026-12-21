import type { ScrollBoxRenderable } from "@opentui/core";
import { TextAttributes } from "@opentui/core";

import { DetailsHeader, Subtitle, Line, Info } from "#ui/Details.tsx";
import { AttributesSection, ScopeSection } from "#ui/KeyValueList.tsx";
import { ScrollBox } from "#ui/ScrollBox.tsx";
import { Section } from "#ui/Section.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import { formatJson } from "#utils/text.ts";
import { formatTime } from "#utils/time.ts";

import type { Log } from "./log.ts";
import { severityColor } from "./severityColor.ts";

interface SeverityLabelProps {
  severity: Log["severity"];
  children: string;
}

function SeverityLabel({ severity, children }: SeverityLabelProps) {
  return (
    <text fg={severityColor(severity)} attributes={TextAttributes.BOLD} flexShrink={0}>
      {children}
    </text>
  );
}

interface LogHeaderProps {
  log: Log;
}

function LogHeader({ log }: LogHeaderProps) {
  const severityLabel = log.severity ?? log.severity_text;

  return (
    <DetailsHeader>
      <Line>
        {isDefined(severityLabel) && (
          <SeverityLabel severity={log.severity}>{severityLabel}</SeverityLabel>
        )}
        {isDefined(log.service_name) && (
          <Info>
            <ServiceName name={log.service_name} />
          </Info>
        )}
        {isDefined(log.time) && <Info>{formatTime(log.time)}</Info>}
        {isDefined(log.event_name) && <Info>{log.event_name}</Info>}
      </Line>
      {isDefined(log.trace_id) && (
        <Subtitle>
          {log.trace_id} {log.span_id}
        </Subtitle>
      )}
    </DetailsHeader>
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

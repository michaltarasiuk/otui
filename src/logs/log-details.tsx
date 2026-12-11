import type { ScrollBoxRenderable } from "@opentui/core";
import { TextAttributes } from "@opentui/core";

import { DetailsHeader, Id, Meta, Fact } from "#ui/details.tsx";
import { AttributesSection, ScopeSection } from "#ui/key-value-list.tsx";
import { ScrollBox } from "#ui/scroll-box.tsx";
import { Section } from "#ui/section.tsx";
import { ServiceName } from "#ui/service-name.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";
import { formatJson } from "#utils/text.ts";
import { formatTime } from "#utils/time.ts";

import type { Log } from "./log.ts";
import { severityColor } from "./severity-color.ts";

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

interface LogHeadingProps {
  log: Log;
}

function LogHeading({ log }: LogHeadingProps) {
  const severityLabel = log.severity ?? log.severity_text;

  return (
    <DetailsHeader>
      <Meta>
        {isDefined(severityLabel) && (
          <SeverityLabel severity={log.severity}>{severityLabel}</SeverityLabel>
        )}
        {isDefined(log.service_name) && (
          <Fact>
            <ServiceName name={log.service_name} />
          </Fact>
        )}
        {isDefined(log.time) && <Fact>{formatTime(log.time)}</Fact>}
        {isDefined(log.event_name) && <Fact>{log.event_name}</Fact>}
      </Meta>
      {isDefined(log.trace_id) && (
        <Id>
          {log.trace_id} {log.span_id}
        </Id>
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
      <LogHeading log={log} />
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

import type { Attributes } from "#telemetry/attributes.ts";
import { isDefined } from "#utils/is-defined.ts";

import { COLUMN_GAP } from "./columns.ts";
import { ScopeName } from "./details.tsx";
import { Section } from "./section.tsx";
import { THEME } from "./theme.ts";

interface KeyValueListProps {
  entries: Attributes;
}

export function KeyValueList({ entries }: KeyValueListProps) {
  const longestKey = Math.max(...entries.map(({ key }) => Bun.stringWidth(key)));
  const keyWidth = Math.min(32, longestKey);

  return entries.map(({ key, value }) => (
    <box key={key} flexDirection="row" gap={COLUMN_GAP}>
      <text width={keyWidth} fg={THEME.textMuted} wrapMode="none" truncate>
        {key}
      </text>
      <text flexGrow={1} flexBasis={0} fg={THEME.text}>
        {value ?? "null"}
      </text>
    </box>
  ));
}

interface AttributesSectionProps {
  title: string;
  entries: Attributes;
}

export function AttributesSection({ title, entries }: AttributesSectionProps) {
  if (entries.length === 0) {
    return null;
  }
  return (
    <Section title={title}>
      <KeyValueList entries={entries} />
    </Section>
  );
}

interface ScopeSectionProps {
  name: string | null;
  version: string | null;
  attributes: Attributes;
}

export function ScopeSection({ name, version, attributes }: ScopeSectionProps) {
  if (!isDefined(name)) {
    return null;
  }
  return (
    <Section title="Scope">
      <ScopeName name={name} version={version} />
      <KeyValueList entries={attributes} />
    </Section>
  );
}

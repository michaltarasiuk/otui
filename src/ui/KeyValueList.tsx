import type { Attributes } from "#telemetry/attributes.ts";
import { isDefined } from "#utils/isDefined.ts";

import { Section } from "./Section.tsx";
import { THEME } from "./theme.ts";

interface KeyValueListProps {
  entries: Attributes;
}

export function KeyValueList({ entries }: KeyValueListProps) {
  const maxKeyWidth = Math.max(...entries.map(({ key }) => Bun.stringWidth(key)));
  const keyWidth = Math.min(32, maxKeyWidth);

  return entries.map(({ key, value }) => (
    <box key={key} flexDirection="row" gap={2}>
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

interface ScopeNameProps {
  name: string;
  version: string | null;
}

export function ScopeName({ name, version }: ScopeNameProps) {
  return (
    <text fg={THEME.text}>
      {name} <span fg={THEME.textMuted}>{version}</span>
    </text>
  );
}

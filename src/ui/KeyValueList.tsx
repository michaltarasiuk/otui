import { type Attributes, formatAttributeValue } from "#telemetry/attributes.ts";
import { isDefined } from "#utils/isDefined.ts";

import { LabeledRow } from "./LabeledRow.tsx";
import { Section } from "./Section.tsx";
import { THEME } from "./theme.ts";

const NESTED_INDENT = "  ";

interface KeyValueListProps {
  entries: Attributes;
  nested?: boolean;
}

export function KeyValueList({ entries, nested = false }: KeyValueListProps) {
  return entries.map(({ key, value }) => (
    <LabeledRow key={key} label={nested ? NESTED_INDENT + key : key}>
      <text fg={THEME.text}>{formatAttributeValue(value)}</text>
    </LabeledRow>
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
    <>
      <KeyValueList entries={[{ key: "name", value: name }]} />
      {isDefined(version) && <KeyValueList entries={[{ key: "version", value: version }]} />}
    </>
  );
}

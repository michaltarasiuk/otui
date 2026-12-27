import { type ColorInput, TextAttributes } from "@opentui/core";

import { THEME } from "./theme.ts";

interface DetailsHeaderProps {
  children: React.ReactNode;
}

export function DetailsHeader({ children }: DetailsHeaderProps) {
  return (
    <box flexDirection="row" justifyContent="space-between" gap={2}>
      {children}
    </box>
  );
}

interface TitleProps {
  color?: ColorInput;
  children: React.ReactNode;
}

export function Title({ color = THEME.text, children }: TitleProps) {
  return (
    <text
      flexGrow={1}
      flexBasis={0}
      fg={color}
      attributes={TextAttributes.BOLD}
      wrapMode="none"
      truncate
    >
      {children}
    </text>
  );
}

interface SubtitleProps {
  children: React.ReactNode;
}

export function Subtitle({ children }: SubtitleProps) {
  return (
    <text fg={THEME.textMuted} flexShrink={0} wrapMode="none">
      {children}
    </text>
  );
}

interface InfoRowProps {
  children: React.ReactNode;
}

export function InfoRow({ children }: InfoRowProps) {
  return (
    <box flexDirection="row" gap={2} overflow="hidden">
      {children}
    </box>
  );
}

interface InfoTextProps {
  color?: ColorInput;
  children: React.ReactNode;
}

export function InfoText({ color = THEME.textMuted, children }: InfoTextProps) {
  return (
    <text fg={color} wrapMode="none" flexShrink={0}>
      {children}
    </text>
  );
}

interface StatProps {
  label: string;
  children: React.ReactNode;
}

export function Stat({ label, children }: StatProps) {
  return (
    <text fg={THEME.textMuted} flexShrink={0}>
      {label} <span fg={THEME.text}>{children}</span>
    </text>
  );
}

interface DescriptionProps {
  color?: ColorInput;
  children: React.ReactNode;
}

export function Description({ color = THEME.textMuted, children }: DescriptionProps) {
  return <text fg={color}>{children}</text>;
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

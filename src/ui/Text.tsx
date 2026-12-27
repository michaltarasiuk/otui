import type { ColorInput } from "@opentui/core";

import { THEME } from "./theme.ts";

interface TextProps {
  color?: ColorInput;
  children: React.ReactNode;
}

export function Text({ color = THEME.textMuted, children }: TextProps) {
  return (
    <text fg={color} wrapMode="none" flexShrink={0}>
      {children}
    </text>
  );
}

interface ParagraphProps {
  color?: ColorInput;
  children: React.ReactNode;
}

export function Paragraph({ color = THEME.textMuted, children }: ParagraphProps) {
  return <text fg={color}>{children}</text>;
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

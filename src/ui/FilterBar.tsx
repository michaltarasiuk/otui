import type { ColorInput } from "@opentui/core";

import { PageHeader } from "./PageHeader.tsx";
import { THEME } from "./theme.ts";

interface FilterBarProps {
  children: React.ReactNode;
}

export function FilterBar({ children }: FilterBarProps) {
  return (
    <PageHeader>
      <box flexDirection="row" gap={2} overflow="hidden">
        {children}
      </box>
    </PageHeader>
  );
}

interface BadgeProps {
  color?: ColorInput;
  children: React.ReactNode;
}

export function Badge({ color = THEME.text, children }: BadgeProps) {
  return (
    <text fg={color} flexShrink={0}>
      {children}
    </text>
  );
}

interface ResultCountProps {
  children: string;
}

export function ResultCount({ children }: ResultCountProps) {
  return (
    <text fg={THEME.textMuted} flexShrink={0} marginLeft="auto">
      {children}
    </text>
  );
}

import type { ColorInput } from "@opentui/core";

import { PaddedBox } from "./PaddedBox.tsx";
import { THEME } from "./theme.ts";

interface FilterBarProps {
  children: React.ReactNode;
}

export function FilterBar({ children }: FilterBarProps) {
  return (
    <PaddedBox flexDirection="row" gap={2} overflow="hidden">
      {children}
    </PaddedBox>
  );
}

interface BadgeProps {
  color?: ColorInput;
  children: React.ReactNode;
}

export function Badge({ color = THEME.text, children }: BadgeProps) {
  return (
    <text fg={color} wrapMode="none" truncate>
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

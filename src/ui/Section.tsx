import { TextAttributes } from "@opentui/core";

import { THEME } from "./theme.ts";

interface SectionProps {
  title: string;
  legend?: React.ReactNode;
  children: React.ReactNode;
}

export function Section({ title, legend, children }: SectionProps) {
  return (
    <box marginTop={1}>
      <box flexDirection="row" gap={2}>
        <text fg={THEME.textMuted} attributes={TextAttributes.BOLD} flexShrink={0}>
          {title}
        </text>
        {legend}
      </box>
      {children}
    </box>
  );
}

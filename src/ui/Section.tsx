import { TextAttributes } from "@opentui/core";

import { THEME } from "./theme.ts";

interface Props {
  title: string;
  children: React.ReactNode;
}

export function Section({ title, children }: Props) {
  return (
    <box>
      <text fg={THEME.textMuted} attributes={TextAttributes.BOLD}>
        {title}
      </text>
      {children}
    </box>
  );
}

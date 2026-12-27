import { type ColorInput, TextAttributes } from "@opentui/core";

import { Text } from "./Text.tsx";
import { THEME } from "./theme.ts";

interface HeaderProps {
  title: string;
  titleColor?: ColorInput;
  subtitle: React.ReactNode;
  children: React.ReactNode;
}

export function Header({ title, titleColor = THEME.text, subtitle, children }: HeaderProps) {
  return (
    <>
      <box flexDirection="row" justifyContent="space-between" gap={2}>
        <text
          flexGrow={1}
          flexBasis={0}
          fg={titleColor}
          attributes={TextAttributes.BOLD}
          wrapMode="none"
          truncate
        >
          {title}
        </text>
        <Text>{subtitle}</Text>
      </box>
      <box flexDirection="row" gap={2} overflow="hidden">
        {children}
      </box>
    </>
  );
}

import type { BoxProps } from "@opentui/react";

import { AvailableSizeContext, useAvailableSize } from "./AvailableSizeContext.tsx";

export const PAGE_PADDING_LEFT = 1;
export const PAGE_PADDING_RIGHT = 2;

export function PaddedBox({ children, ...props }: BoxProps) {
  const { width, height } = useAvailableSize();

  return (
    <box {...props} paddingLeft={PAGE_PADDING_LEFT} paddingRight={PAGE_PADDING_RIGHT}>
      <AvailableSizeContext
        value={{ width: Math.max(0, width - PAGE_PADDING_LEFT - PAGE_PADDING_RIGHT), height }}
      >
        {children}
      </AvailableSizeContext>
    </box>
  );
}

interface FullWidthBoxProps {
  children: React.ReactNode;
}

export function FullWidthBox({ children }: FullWidthBoxProps) {
  const { width, height } = useAvailableSize();

  return (
    <box marginLeft={-PAGE_PADDING_LEFT} marginRight={-PAGE_PADDING_RIGHT}>
      <AvailableSizeContext
        value={{ width: width + PAGE_PADDING_LEFT + PAGE_PADDING_RIGHT, height }}
      >
        {children}
      </AvailableSizeContext>
    </box>
  );
}

import type { BoxRenderable } from "@opentui/core";
import { createContext } from "react";

import { COLUMN_GAP } from "#ui/columns.ts";

export const KEY_HINTS_HEIGHT = 1;

interface FooterSlot {
  target: BoxRenderable | null;
  appKeys: React.ReactNode;
  shown: boolean;
}

export const FooterContext = createContext<FooterSlot>({
  target: null,
  appKeys: undefined,
  shown: true,
});

interface FooterProps {
  ref: React.Ref<BoxRenderable>;
}

export function Footer({ ref }: FooterProps) {
  return (
    <box
      ref={ref}
      height={KEY_HINTS_HEIGHT}
      flexShrink={0}
      flexDirection="row"
      gap={COLUMN_GAP}
      paddingX={1}
      overflow="hidden"
    />
  );
}

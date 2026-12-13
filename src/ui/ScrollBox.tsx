import type { ScrollBoxRenderable } from "@opentui/core";

import { AvailableSizeContext, useAvailableSize } from "./AvailableSizeContext.tsx";
import { Key } from "./keys/KeyHints.tsx";

export const SCROLLBAR_WIDTH = 1;

interface ScrollKeysProps {
  target: React.RefObject<ScrollBoxRenderable | null>;
}

export function ScrollKeys({ target }: ScrollKeysProps) {
  return (
    <>
      <Key name="ctrl+d" onPress={() => target.current?.scrollBy(0.5, "viewport")}>
        scroll
      </Key>
      <Key
        name="ctrl+u"
        description="scroll up"
        onPress={() => target.current?.scrollBy(-0.5, "viewport")}
      />
    </>
  );
}

interface ScrollBoxProps {
  ref: React.Ref<ScrollBoxRenderable>;
  children: React.ReactNode;
}

export function ScrollBox({ ref, children }: ScrollBoxProps) {
  const { width } = useAvailableSize();

  return (
    <scrollbox
      ref={ref}
      flexGrow={1}
      flexBasis={0}
      scrollbarOptions={{ showArrows: false }}
      contentOptions={{ paddingRight: SCROLLBAR_WIDTH }}
    >
      <AvailableSizeContext value={{ width: width - 2 * SCROLLBAR_WIDTH, height: undefined }}>
        {children}
      </AvailableSizeContext>
    </scrollbox>
  );
}

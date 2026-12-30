import type { ScrollBoxRenderable } from "@opentui/core";

import { Key } from "./keys/KeyHints.tsx";
import { PaddedBox } from "./PaddedBox.tsx";

interface ScrollKeysProps {
  scrollRef: React.RefObject<ScrollBoxRenderable | null>;
}

export function ScrollKeys({ scrollRef }: ScrollKeysProps) {
  return (
    <>
      <Key
        name="ctrl+d"
        description="scroll down"
        onPress={() => scrollRef.current?.scrollBy(0.5, "viewport")}
      >
        scroll
      </Key>
      <Key
        name="ctrl+u"
        description="scroll up"
        onPress={() => scrollRef.current?.scrollBy(-0.5, "viewport")}
      />
    </>
  );
}

interface ScrollBoxProps {
  ref: React.Ref<ScrollBoxRenderable>;
  children: React.ReactNode;
}

export function ScrollBox({ ref, children }: ScrollBoxProps) {
  return (
    <scrollbox
      ref={ref}
      flexGrow={1}
      flexBasis={0}
      scrollbarOptions={{ showArrows: false, position: "absolute" }}
    >
      <PaddedBox>{children}</PaddedBox>
    </scrollbox>
  );
}

import { useKeyboard, useRenderer } from "@opentui/react";

import { isDefined } from "#utils/is-defined.ts";

export function Console() {
  const renderer = useRenderer();

  useKeyboard((key) => {
    if (key.name === "`" && !isDefined(renderer.currentFocusedEditor)) {
      renderer.console.toggle();
    }
  });

  return null;
}

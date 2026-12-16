import { useKeyboard, useRenderer } from "@opentui/react";

import { isDefined } from "#utils/isDefined.ts";

export function ConsoleKey() {
  const renderer = useRenderer();

  useKeyboard((key) => {
    if (key.name === "`" && !isDefined(renderer.currentFocusedEditor)) {
      renderer.console.toggle();
    }
  });

  return null;
}

import { focusManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

import { Key } from "./KeyHints.tsx";

function subscribe(callback: () => void) {
  return focusManager.subscribe(() => callback());
}

export function useIsPaused() {
  return useSyncExternalStore(subscribe, () => !focusManager.isFocused());
}

export function PauseKey() {
  const isPaused = useIsPaused();

  return (
    <Key name="p" global onPress={() => focusManager.setFocused(isPaused)}>
      {isPaused ? "resume" : "pause"}
    </Key>
  );
}

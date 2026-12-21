import { focusManager } from "@tanstack/react-query";
import { createContext, use, useSyncExternalStore } from "react";

import { isDefined } from "#utils/isDefined.ts";

import { Key } from "./KeyHints.tsx";

interface Pause {
  isPaused: boolean;
  toggle: () => void;
}

const PauseContext = createContext<Pause | undefined>(undefined);

function subscribe(callback: () => void) {
  return focusManager.subscribe(() => callback());
}

function getSnapshot() {
  return !focusManager.isFocused();
}

interface PauseProviderProps {
  children: React.ReactNode;
}

export function PauseProvider({ children }: PauseProviderProps) {
  const isPaused = useSyncExternalStore(subscribe, () => getSnapshot());

  return (
    <PauseContext value={{ isPaused, toggle: () => focusManager.setFocused(isPaused) }}>
      {children}
    </PauseContext>
  );
}

export function usePause() {
  const pause = use(PauseContext);
  if (!isDefined(pause)) {
    throw new Error("usePause must be used within a PauseProvider");
  }
  return pause;
}

export function PauseKey() {
  const { isPaused, toggle } = usePause();

  return (
    <Key name="p" global onPress={() => toggle()}>
      {isPaused ? "resume" : "pause"}
    </Key>
  );
}

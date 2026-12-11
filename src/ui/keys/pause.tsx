import { focusManager } from "@tanstack/react-query";
import { createContext, use, useSyncExternalStore } from "react";

import { isDefined } from "#utils/is-defined.ts";

import { Key } from "./key-hints.tsx";

interface Pause {
  paused: boolean;
  toggle: () => void;
}

const PauseContext = createContext<Pause | undefined>(undefined);

function subscribe(onChange: () => void) {
  return focusManager.subscribe(() => onChange());
}

function isPaused() {
  return !focusManager.isFocused();
}

interface PauseProviderProps {
  children: React.ReactNode;
}

export function PauseProvider({ children }: PauseProviderProps) {
  const paused = useSyncExternalStore(subscribe, () => isPaused());

  return (
    <PauseContext value={{ paused, toggle: () => focusManager.setFocused(paused) }}>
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
  const { paused, toggle } = usePause();

  return (
    <Key name="p" onPress={() => toggle()}>
      {paused ? "resume" : "pause"}
    </Key>
  );
}

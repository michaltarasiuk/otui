import { CliRenderEvents } from "@opentui/core";
import { useRenderer } from "@opentui/react";
import { createContext, use, useCallback, useSyncExternalStore } from "react";

import { isDefined } from "#utils/isDefined.ts";

interface Focus {
  focused: boolean;
  editing: boolean;
  enabled: boolean;
  focus: () => void;
}

const FocusContext = createContext<Focus | undefined>(undefined);

interface FocusProviderProps {
  children: React.ReactNode;
}

export function FocusProvider({ children }: FocusProviderProps) {
  const renderer = useRenderer();
  const subscribe = useCallback(
    (callback: () => void) => {
      renderer.on(CliRenderEvents.FOCUSED_EDITOR, callback);
      return () => {
        renderer.off(CliRenderEvents.FOCUSED_EDITOR, callback);
      };
    },
    [renderer],
  );
  const editing = useSyncExternalStore(subscribe, () => isDefined(renderer.currentFocusedEditor));

  return (
    <FocusContext value={{ focused: true, editing, enabled: true, focus: () => {} }}>
      {children}
    </FocusContext>
  );
}

export function useFocus() {
  const focus = use(FocusContext);
  if (!isDefined(focus)) {
    throw new Error("useFocus must be used within a FocusProvider");
  }
  return focus;
}

interface FocusScopeProps {
  focused?: boolean;
  enabled?: boolean;
  onFocus?: () => void;
  children: React.ReactNode;
}

export function FocusScope({ focused = true, enabled = true, onFocus, children }: FocusScopeProps) {
  const parent = useFocus();

  return (
    <FocusContext
      value={{
        focused: parent.focused && focused,
        editing: parent.editing,
        enabled: parent.enabled && enabled,
        focus: () => {
          parent.focus();
          onFocus?.();
        },
      }}
    >
      {children}
    </FocusContext>
  );
}

import type { KeyEvent, Renderable } from "@opentui/core";
import type { Keymap } from "@opentui/keymap";
import { useKeymap as useBindingRegistry } from "@opentui/keymap/react";
import { createContext, use, useState } from "react";

import { type Regions, useRegions } from "#ui/keys/Region.tsx";
import { isDefined } from "#utils/isDefined.ts";

export interface HelpEntry {
  keys: string;
  desc: string;
}

function activeHelp(keymap: Keymap<Renderable, KeyEvent>): HelpEntry[] {
  const keysByDesc = new Map<string, Set<string>>();
  const active = keymap.getActiveKeys({ includeMetadata: true });
  for (const { display, commandAttrs: { desc } = {} } of active) {
    if (typeof desc === "string") {
      keysByDesc.getOrInsertComputed(desc, () => new Set()).add(display);
    }
  }

  return Array.from(keysByDesc, ([desc, keys]) => ({ keys: [...keys].join(", "), desc }));
}

export type AppRegion = "tabs" | "content";

interface AppKeymap {
  regions: Regions<AppRegion>;
  help?: HelpEntry[];
  openHelp: () => void;
  closeHelp: () => void;
}

const AppKeymapContext = createContext<AppKeymap | undefined>(undefined);

export function useAppKeymap() {
  const keymap = use(AppKeymapContext);
  if (!isDefined(keymap)) {
    throw new Error("useAppKeymap must be used within an AppKeymapProvider");
  }
  return keymap;
}

interface AppKeymapProviderProps {
  children: React.ReactNode;
}

export function AppKeymapProvider({ children }: AppKeymapProviderProps) {
  const bindings = useBindingRegistry();
  const regions = useRegions<AppRegion>(["tabs", "content"]);
  const [help, setHelp] = useState<HelpEntry[]>();

  return (
    <AppKeymapContext
      value={{
        regions,
        help,
        openHelp: () => setHelp(activeHelp(bindings)),
        closeHelp: () => setHelp(undefined),
      }}
    >
      {children}
    </AppKeymapContext>
  );
}

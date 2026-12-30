import type { KeyEvent, Renderable, ScrollBoxRenderable } from "@opentui/core";
import type { Keymap } from "@opentui/keymap";
import { useRef } from "react";

import { Dialog } from "#ui/Dialog.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { THEME } from "#ui/theme.ts";

export interface HelpEntry {
  keys: string;
  description: string;
}

export function getHelpEntries(keymap: Keymap<Renderable, KeyEvent>): HelpEntry[] {
  const keysByDescription = new Map<string, Set<string>>();
  const active = keymap.getActiveKeys({ includeMetadata: true });
  for (const { display, commandAttrs: { desc } = {} } of active) {
    if (typeof desc === "string") {
      keysByDescription.getOrInsertComputed(desc, () => new Set()).add(display);
    }
  }

  return Array.from(keysByDescription, ([description, keys]) => ({
    keys: [...keys].join(", "),
    description,
  }));
}

interface HelpDialogProps {
  entries: HelpEntry[];
  onClose: () => void;
}

export function HelpDialog({ entries, onClose }: HelpDialogProps) {
  const keysWidth = Math.max(...entries.map(({ keys }) => keys.length));
  const descriptionWidth = Math.max(...entries.map(({ description }) => description.length));
  const scrollRef = useRef<ScrollBoxRenderable>(null);

  return (
    <Dialog title="Keys">
      <scrollbox
        ref={scrollRef}
        width={keysWidth + descriptionWidth + 4}
        marginRight={-1}
        scrollbarOptions={{ position: "absolute" }}
        height={entries.length}
        flexShrink={1}
      >
        {entries.map(({ keys, description }) => (
          <box key={description} flexDirection="row" gap={2}>
            <text width={keysWidth} fg={THEME.textOverlay} flexShrink={0}>
              {keys}
            </text>
            <text fg={THEME.textMuted} wrapMode="none">
              {description}
            </text>
          </box>
        ))}
      </scrollbox>
      <box flexDirection="row" gap={2} flexShrink={0}>
        <Key name="escape" onPress={() => onClose()}>
          close
        </Key>
        <Key name="?" onPress={() => onClose()} />
        <ScrollKeys scrollRef={scrollRef} />
      </box>
    </Dialog>
  );
}

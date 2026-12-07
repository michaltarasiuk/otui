import type { KeyEvent, Renderable, ScrollBoxRenderable } from "@opentui/core";
import type { Keymap } from "@opentui/keymap";
import { useRef } from "react";

import { COLUMN_GAP } from "#ui/columns.ts";
import { Dialog } from "#ui/dialog.tsx";
import { Key } from "#ui/keys/key-hints.tsx";
import { SCROLLBAR_WIDTH, ScrollKeys } from "#ui/scroll-box.tsx";
import { THEME } from "#ui/theme.ts";

export interface HelpEntry {
  keys: string;
  desc: string;
}

export function activeHelp(keymap: Keymap<Renderable, KeyEvent>): HelpEntry[] {
  const active = keymap.getActiveKeys({ includeMetadata: true });
  const described = active.flatMap(({ display, commandAttrs: { desc } = {} }) =>
    typeof desc === "string" ? [{ display, desc }] : [],
  );
  const byDesc = Map.groupBy(described, ({ desc }) => desc);

  return Array.from(byDesc, ([desc, group]) => {
    const keys = new Set(group.map(({ display }) => display));
    return { keys: [...keys].join(", "), desc };
  });
}

interface HelpProps {
  entries: HelpEntry[];
  onClose: () => void;
}

export function Help({ entries, onClose }: HelpProps) {
  const keysWidth = Math.max(...entries.map(({ keys }) => keys.length));
  const descWidth = Math.max(...entries.map(({ desc }) => desc.length));
  const scroll = useRef<ScrollBoxRenderable>(null);

  return (
    <Dialog title="Keys">
      <scrollbox
        ref={scroll}
        width={keysWidth + COLUMN_GAP + descWidth + SCROLLBAR_WIDTH}
        height={entries.length}
        flexShrink={1}
      >
        {entries.map(({ keys, desc }) => (
          <box key={desc} flexDirection="row" gap={COLUMN_GAP}>
            <text width={keysWidth} fg={THEME.textOverlay} flexShrink={0}>
              {keys}
            </text>
            <text fg={THEME.textMuted} wrapMode="none">
              {desc}
            </text>
          </box>
        ))}
      </scrollbox>
      <box flexDirection="row" gap={COLUMN_GAP} flexShrink={0}>
        <Key name="escape" onPress={() => onClose()}>
          close
        </Key>
        <Key name="?" onPress={() => onClose()} />
        <ScrollKeys target={scroll} />
      </box>
    </Dialog>
  );
}

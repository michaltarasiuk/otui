import type { ScrollBoxRenderable } from "@opentui/core";
import { useRef } from "react";

import { Dialog } from "#ui/Dialog.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";
import { ScrollKeys } from "#ui/ScrollBox.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";

import { type HelpEntry, useAppKeymap } from "./AppKeymapContext.tsx";

export function HelpOverlay() {
  const { help, closeHelp } = useAppKeymap();

  if (!isDefined(help)) {
    return null;
  }

  return <Help entries={help} onClose={() => closeHelp()} />;
}

interface HelpProps {
  entries: HelpEntry[];
  onClose: () => void;
}

function Help({ entries, onClose }: HelpProps) {
  const keysWidth = Math.max(...entries.map(({ keys }) => keys.length));
  const descriptionWidth = Math.max(...entries.map(({ description }) => description.length));
  const scrollRef = useRef<ScrollBoxRenderable>(null);

  return (
    <Dialog title="Keys">
      <scrollbox
        ref={scrollRef}
        width={keysWidth + descriptionWidth + 3}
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
        <ScrollKeys target={scrollRef} />
      </box>
    </Dialog>
  );
}

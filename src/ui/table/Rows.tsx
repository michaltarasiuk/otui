import { type BoxRenderable, MouseButton } from "@opentui/core";
import { useBindings } from "@opentui/keymap/react";
import { createContext, use, useEffectEvent, useRef, useState } from "react";

import { useTerminalSize } from "#ui/AvailableSizeContext.tsx";
import { useFocus } from "#ui/keys/Focus.tsx";
import { useIsEditing } from "#ui/keys/useIsEditing.ts";
import { THEME } from "#ui/theme.ts";
import { clamp } from "#utils/number.ts";

import type { Selection } from "./useSelection.ts";

const SelectedContext = createContext(false);

interface RowsProps<T> {
  selection: Selection<T>;
  halfPageKeys?: boolean;
  children: (item: T) => React.ReactNode;
}

export function Rows<T>({ selection, halfPageKeys = false, children }: RowsProps<T>) {
  const { items } = selection;
  const { focused, keysEnabled } = useFocus();
  const isEditing = useIsEditing();
  const terminalSize = useTerminalSize();
  const ref = useRef<BoxRenderable>(null);
  const [measured, setMeasured] = useState({ height: items.length, itemCount: items.length });

  const isClipped = measured.height < measured.itemCount;
  const visibleCount = isClipped ? measured.height : Math.min(items.length, terminalSize.height);
  const hiddenCount = items.length - visibleCount;
  const firstVisible = clamp(selection.index - Math.floor(visibleCount / 2), 0, hiddenCount);
  const halfPage = Math.max(1, Math.floor(visibleCount / 2));
  const enabled = focused && keysEnabled && !isEditing;

  const onMove = useEffectEvent((offset: number) => selection.move(offset));
  const onMovePage = useEffectEvent((pages: number) => selection.move(pages * visibleCount));
  const onMoveHalfPage = useEffectEvent((halfPages: number) =>
    selection.move(halfPages * halfPage),
  );

  useBindings(
    () => ({
      enabled,
      commands: [
        { name: "rows.next", desc: "next row", run: () => onMove(1) },
        { name: "rows.previous", desc: "previous row", run: () => onMove(-1) },
        { name: "rows.next-page", desc: "next page", run: () => onMovePage(1) },
        { name: "rows.previous-page", desc: "previous page", run: () => onMovePage(-1) },
        { name: "rows.first", desc: "first row", run: () => onMove(-Infinity) },
        { name: "rows.last", desc: "last row", run: () => onMove(Infinity) },
      ],
      bindings: [
        { key: "down", cmd: "rows.next" },
        { key: "j", cmd: "rows.next" },
        { key: "up", cmd: "rows.previous" },
        { key: "k", cmd: "rows.previous" },
        { key: "pagedown", cmd: "rows.next-page" },
        { key: "pageup", cmd: "rows.previous-page" },
        { key: "home", cmd: "rows.first" },
        { key: "end", cmd: "rows.last" },
      ],
    }),
    [enabled],
  );

  useBindings(
    () => ({
      enabled: enabled && halfPageKeys,
      commands: [
        { name: "rows.next-half-page", desc: "half page down", run: () => onMoveHalfPage(1) },
        { name: "rows.previous-half-page", desc: "half page up", run: () => onMoveHalfPage(-1) },
      ],
      bindings: [
        { key: "ctrl+d", cmd: "rows.next-half-page" },
        { key: "ctrl+u", cmd: "rows.previous-half-page" },
      ],
    }),
    [enabled, halfPageKeys],
  );

  function measure() {
    setMeasured({ height: ref.current?.height ?? 0, itemCount: items.length });
  }

  return (
    <box
      ref={ref}
      flexGrow={1}
      flexBasis={0}
      maxHeight={items.length}
      overflow="hidden"
      onSizeChange={() => measure()}
      onMouseScroll={({ scroll }) => {
        if (scroll?.direction === "down") {
          selection.move(scroll.delta);
        } else if (scroll?.direction === "up") {
          selection.move(-scroll.delta);
        }
      }}
    >
      <box flexShrink={0} onSizeChange={() => measure()}>
        {items.slice(firstVisible, firstVisible + visibleCount).map((item) => (
          <Selectable key={selection.keyOf(item)} selection={selection} item={item}>
            {children(item)}
          </Selectable>
        ))}
      </box>
      {isClipped && visibleCount > 0 && hiddenCount > 0 && (
        <text
          position="absolute"
          right={0}
          top={Math.round((firstVisible / hiddenCount) * (visibleCount - 1))}
          fg={THEME.textMuted}
        >
          █
        </text>
      )}
    </box>
  );
}

interface SelectableProps<T> {
  selection: Selection<T>;
  item: T;
  children: React.ReactNode;
}

export function Selectable<T>({ selection, item, children }: SelectableProps<T>) {
  const { requestFocus } = useFocus();

  return (
    <box
      flexShrink={0}
      onMouseDown={(event) => {
        if (event.button === MouseButton.LEFT) {
          requestFocus();
          selection.select(selection.keyOf(item));
        }
      }}
    >
      <SelectedContext value={selection.selected === item}>{children}</SelectedContext>
    </box>
  );
}

export function useIsSelected() {
  return use(SelectedContext);
}

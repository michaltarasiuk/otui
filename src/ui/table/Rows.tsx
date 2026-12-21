import type { BoxRenderable } from "@opentui/core";
import { Fragment, useRef, useState } from "react";

import { useTerminalSize } from "#ui/AvailableSizeContext.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";
import { THEME } from "#ui/theme.ts";
import { clamp } from "#utils/number.ts";

import type { TableState } from "./useTable.ts";

interface RowsProps<T> {
  table: TableState<T>;
  halfPageKeys?: boolean;
  children: (row: T, index: number) => React.ReactNode;
}

export function Rows<T>({ table, halfPageKeys = false, children }: RowsProps<T>) {
  const { rows, getId, selectedIndex = 0 } = table;
  const terminal = useTerminalSize();
  const ref = useRef<BoxRenderable>(null);
  const count = rows.length;
  const [measured, setMeasured] = useState({ height: count, count });

  const isClipped = measured.height < measured.count;
  const pageSize = isClipped ? measured.height : Math.min(count, terminal.height);
  const maxStart = count - pageSize;
  const start = clamp(selectedIndex - Math.floor(pageSize / 2), 0, maxStart);
  const halfPage = Math.max(1, Math.floor(pageSize / 2));

  function measure() {
    setMeasured({ height: ref.current?.height ?? 0, count });
  }

  return (
    <>
      <Key name="down" description="next row" onPress={() => table.move(1)} />
      <Key name="j" description="next row" onPress={() => table.move(1)} />
      <Key name="up" description="previous row" onPress={() => table.move(-1)} />
      <Key name="k" description="previous row" onPress={() => table.move(-1)} />
      <Key name="pagedown" description="next page" onPress={() => table.move(pageSize)} />
      <Key name="pageup" description="previous page" onPress={() => table.move(-pageSize)} />
      <Key name="home" description="first row" onPress={() => table.move(-Infinity)} />
      <Key name="end" description="last row" onPress={() => table.move(Infinity)} />
      {halfPageKeys && (
        <>
          <Key name="ctrl+d" description="half page down" onPress={() => table.move(halfPage)} />
          <Key name="ctrl+u" description="half page up" onPress={() => table.move(-halfPage)} />
        </>
      )}
      <box
        ref={ref}
        flexGrow={1}
        flexBasis={0}
        maxHeight={count}
        overflow="hidden"
        onSizeChange={() => measure()}
        onMouseScroll={({ scroll }) => {
          if (scroll?.direction === "down") {
            table.move(scroll.delta);
          } else if (scroll?.direction === "up") {
            table.move(-scroll.delta);
          }
        }}
      >
        <box flexShrink={0} onSizeChange={() => measure()}>
          {rows.slice(start, start + pageSize).map((row, offset) => (
            <Fragment key={getId(row)}>{children(row, start + offset)}</Fragment>
          ))}
        </box>
        {isClipped && pageSize > 0 && maxStart > 0 && (
          <text
            position="absolute"
            right={0}
            top={Math.round((start / maxStart) * (pageSize - 1))}
            fg={THEME.textMuted}
          >
            █
          </text>
        )}
      </box>
    </>
  );
}

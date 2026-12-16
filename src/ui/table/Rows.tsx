import type { BoxRenderable } from "@opentui/core";
import { Fragment, useRef, useState } from "react";

import { useTerminalSize } from "#ui/AvailableSizeContext.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";
import { THEME } from "#ui/theme.ts";
import { clamp } from "#utils/number.ts";

import { scrollIndicatorRow } from "./scroll.ts";
import type { Row, Table } from "./useTable.ts";

interface RowsProps<T> {
  table: Table<T>;
  halfPageKeys?: boolean;
  children: (row: Row<T>) => React.ReactNode;
}

export function Rows<T>({ table, halfPageKeys = false, children }: RowsProps<T>) {
  const { rows } = table;
  const selectedIndex = rows.findIndex((row) => row.isSelected);
  const terminalSize = useTerminalSize();
  const ref = useRef<BoxRenderable>(null);
  const rowCount = rows.length;
  const [measured, setMeasured] = useState({ height: rowCount, rowCount });

  const isClipped = measured.height < measured.rowCount;
  const pageSize = isClipped ? measured.height : Math.min(rowCount, terminalSize.height);
  const maxStartIndex = rowCount - pageSize;
  const startIndex = clamp(selectedIndex - Math.floor(pageSize / 2), 0, maxStartIndex);
  const halfPageSize = Math.max(1, Math.floor(pageSize / 2));

  function measure() {
    setMeasured({ height: ref.current?.height ?? 0, rowCount });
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
          <Key
            name="ctrl+d"
            description="half page down"
            onPress={() => table.move(halfPageSize)}
          />
          <Key name="ctrl+u" description="half page up" onPress={() => table.move(-halfPageSize)} />
        </>
      )}
      <box
        ref={ref}
        flexGrow={1}
        flexBasis={0}
        maxHeight={rowCount}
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
          {rows.slice(startIndex, startIndex + pageSize).map((row) => (
            <Fragment key={row.id}>{children(row)}</Fragment>
          ))}
        </box>
        {isClipped && pageSize > 0 && maxStartIndex > 0 && (
          <text
            position="absolute"
            right={0}
            top={scrollIndicatorRow(startIndex, pageSize, rowCount)}
            fg={THEME.textMuted}
          >
            █
          </text>
        )}
      </box>
    </>
  );
}

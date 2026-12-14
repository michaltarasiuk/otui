import type { BoxRenderable } from "@opentui/core";
import { Fragment, useRef, useState } from "react";

import { useTerminalSize } from "#ui/AvailableSizeContext.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";
import { THEME } from "#ui/theme.ts";
import { clamp } from "#utils/number.ts";

import { getScrollIndicatorIndex } from "./scroll.ts";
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
  const count = rows.length;
  const [measured, setMeasured] = useState({ height: count, count });

  const isClipped = measured.height < measured.count;
  const pageSize = isClipped ? measured.height : Math.min(count, terminalSize.height);
  const maxStartIndex = count - pageSize;
  const startIndex = clamp(selectedIndex - Math.floor(pageSize / 2), 0, maxStartIndex);
  const halfPageSize = Math.max(1, Math.floor(pageSize / 2));

  function measure() {
    setMeasured({ height: ref.current?.height ?? 0, count });
  }

  return (
    <>
      <Key name="down" description="next row" onPress={() => table.selectRelativeRow(1)} />
      <Key name="j" description="next row" onPress={() => table.selectRelativeRow(1)} />
      <Key name="up" description="previous row" onPress={() => table.selectRelativeRow(-1)} />
      <Key name="k" description="previous row" onPress={() => table.selectRelativeRow(-1)} />
      <Key
        name="pagedown"
        description="next page"
        onPress={() => table.selectRelativeRow(pageSize)}
      />
      <Key
        name="pageup"
        description="previous page"
        onPress={() => table.selectRelativeRow(-pageSize)}
      />
      <Key name="home" description="first row" onPress={() => table.selectRelativeRow(-Infinity)} />
      <Key name="end" description="last row" onPress={() => table.selectRelativeRow(Infinity)} />
      {halfPageKeys && (
        <>
          <Key
            name="ctrl+d"
            description="half page down"
            onPress={() => table.selectRelativeRow(halfPageSize)}
          />
          <Key
            name="ctrl+u"
            description="half page up"
            onPress={() => table.selectRelativeRow(-halfPageSize)}
          />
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
            table.selectRelativeRow(scroll.delta);
          } else if (scroll?.direction === "up") {
            table.selectRelativeRow(-scroll.delta);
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
            top={getScrollIndicatorIndex(startIndex, pageSize, count)}
            fg={THEME.textMuted}
          >
            █
          </text>
        )}
      </box>
    </>
  );
}

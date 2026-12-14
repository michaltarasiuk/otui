import { type ColorInput, MouseButton, TextAttributes } from "@opentui/core";
import { createContext, use } from "react";

import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { useFocus } from "#ui/keys/Focus.tsx";
import { useIsEditing } from "#ui/keys/useIsEditing.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import type { Sort } from "#utils/sort.ts";

import { Rows } from "./Rows.tsx";
import type { Row, Table as TableInstance } from "./useTable.ts";

const ROW_PADDING_X = 1;

interface CellContext<T, V> {
  getValue: () => V;
  row: Row<T>;
}

interface ColumnOptions<T, V> {
  header: string | (() => React.ReactNode);
  size?: number;
  minSize?: number;
  grow?: number;
  align?: "left" | "right";
  hideOrder?: number;
  cell: (info: CellContext<T, V>) => React.ReactNode;
}

export interface ColumnDef<T> extends Omit<ColumnOptions<T, unknown>, "cell"> {
  id: string;
  cell: (row: Row<T>) => React.ReactNode;
}

export function createColumnHelper<T>() {
  return {
    accessor<K extends keyof T & string>(
      key: K,
      { cell, ...options }: ColumnOptions<T, T[K]>,
    ): ColumnDef<T> {
      return { ...options, id: key, cell: (row) => cell({ getValue: () => row.item[key], row }) };
    },
    display({ id, cell, ...options }: ColumnOptions<T, undefined> & { id: string }): ColumnDef<T> {
      return { ...options, id, cell: (row) => cell({ getValue: () => undefined, row }) };
    },
  };
}

function fits<T>(columns: ColumnDef<T>[], width: number) {
  const gaps = (columns.length - 1) * 2;
  const columnsWidth = columns.reduce(
    (sum, column) => sum + (column.size ?? column.minSize ?? 0),
    0,
  );
  return 2 * ROW_PADDING_X + gaps + columnsWidth <= width;
}

function getVisibleColumns<T>(columns: ColumnDef<T>[], width: number) {
  const hideOrders = columns
    .map((column) => column.hideOrder)
    .filter((hideOrder) => isDefined(hideOrder))
    .toSorted((a, b) => a - b);
  let visibleColumns = columns;
  for (const hideOrder of hideOrders) {
    if (fits(visibleColumns, width)) {
      break;
    }
    visibleColumns = visibleColumns.filter((column) => column.hideOrder !== hideOrder);
  }
  return visibleColumns;
}

interface TableProps<T> {
  table: TableInstance<T>;
  columns: ColumnDef<T>[];
  sort?: Sort<string>;
  halfPageKeys?: boolean;
}

export function Table<T>({ table, columns, sort, halfPageKeys }: TableProps<T>) {
  const { width } = useAvailableSize();
  const visibleColumns = getVisibleColumns(columns, width);

  return (
    <>
      <RowBox>
        {visibleColumns.map((column) => (
          <ColumnBox key={column.id} column={column}>
            <ColumnHeader column={column} sort={sort?.column === column.id ? sort : undefined} />
          </ColumnBox>
        ))}
      </RowBox>
      <Rows table={table} halfPageKeys={halfPageKeys}>
        {(row) => <TableRow columns={visibleColumns} row={row} />}
      </Rows>
    </>
  );
}

interface ColumnHeaderProps<T> {
  column: ColumnDef<T>;
  sort: Sort<string> | undefined;
}

function ColumnHeader<T>({ column, sort }: ColumnHeaderProps<T>) {
  if (typeof column.header !== "string") {
    return column.header();
  }
  let header = column.header;
  if (isDefined(sort)) {
    const arrow = sort.descending ? "▾" : "▴";
    header = column.align === "right" ? `${arrow} ${header}` : `${header} ${arrow}`;
  }

  return (
    <text wrapMode="none" truncate fg={THEME.textMuted} attributes={TextAttributes.BOLD}>
      {header}
    </text>
  );
}

interface RowBoxProps {
  backgroundColor?: ColorInput;
  onLeftClick?: () => void;
  children: React.ReactNode;
}

function RowBox({ backgroundColor = THEME.background, onLeftClick, children }: RowBoxProps) {
  return (
    <box
      onMouseDown={(event) => {
        if (event.button === MouseButton.LEFT) {
          onLeftClick?.();
        }
      }}
      flexDirection="row"
      gap={2}
      paddingX={ROW_PADDING_X}
      backgroundColor={backgroundColor}
    >
      {children}
    </box>
  );
}

interface ColumnBoxProps<T> {
  column: ColumnDef<T>;
  children: React.ReactNode;
}

function ColumnBox<T>({ column, children }: ColumnBoxProps<T>) {
  const { grow, align } = column;

  return (
    <box
      width={column.size}
      flexGrow={grow}
      flexBasis={isDefined(grow) ? 0 : undefined}
      alignItems={align === "right" ? "flex-end" : "stretch"}
    >
      {children}
    </box>
  );
}

interface RowColors {
  text: ColorInput;
  muted: ColorInput;
}

const RowColorsContext = createContext<RowColors>({ text: THEME.text, muted: THEME.textMuted });

interface TableRowProps<T> {
  columns: ColumnDef<T>[];
  row: Row<T>;
}

export function TableRow<T>({ columns, row }: TableRowProps<T>) {
  const { focused, requestFocus } = useFocus();
  const isEditing = useIsEditing();
  const isSelected = row.isSelected;
  const isHighlighted = isSelected && focused && !isEditing;
  const text = isHighlighted ? THEME.textSelected : THEME.text;

  return (
    <RowBox
      backgroundColor={isHighlighted ? THEME.backgroundSelected : THEME.background}
      onLeftClick={() => {
        requestFocus();
        row.select();
      }}
    >
      <RowColorsContext value={{ text, muted: isSelected ? text : THEME.textMuted }}>
        {columns.map((column) => (
          <ColumnBox key={column.id} column={column}>
            {column.cell(row)}
          </ColumnBox>
        ))}
      </RowColorsContext>
    </RowBox>
  );
}

interface CellProps {
  muted?: boolean;
  color?: ColorInput;
  children?: React.ReactNode;
}

export function Cell({ muted = false, color, children }: CellProps) {
  const colors = use(RowColorsContext);

  return (
    <text wrapMode="none" truncate fg={color ?? (muted ? colors.muted : colors.text)}>
      {children}
    </text>
  );
}

interface SecondaryProps {
  children: React.ReactNode;
}

export function Secondary({ children }: SecondaryProps) {
  return <span fg={use(RowColorsContext).muted}>{children}</span>;
}

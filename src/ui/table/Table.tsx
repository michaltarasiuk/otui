import { type ColorInput, MouseButton, TextAttributes } from "@opentui/core";
import { createContext, use } from "react";

import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { useFocus } from "#ui/keys/Focus.tsx";
import { useIsEditing } from "#ui/keys/useIsEditing.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import type { Sort } from "#utils/sort.ts";

import { Rows } from "./Rows.tsx";
import type { TableState } from "./useTable.ts";

const COLUMN_GAP = 2;
const ROW_PADDING = 1;

export interface Column<T> {
  id: string;
  header: React.ReactNode;
  width: number | { grow: number; min?: number };
  align?: "right";
  hideOrder?: number;
  cell: (row: T) => React.ReactNode;
}

function minWidth<T>({ width }: Column<T>) {
  return typeof width === "number" ? width : (width.min ?? 0);
}

function fits<T>(columns: readonly Column<T>[], width: number) {
  const columnsWidth = columns.reduce((sum, column) => sum + minWidth(column), 0);
  return columnsWidth + (columns.length - 1) * COLUMN_GAP + ROW_PADDING * 2 <= width;
}

function fitColumns<T>(columns: readonly Column<T>[], width: number) {
  const hideOrders = columns
    .map((column) => column.hideOrder)
    .filter((hideOrder) => isDefined(hideOrder))
    .toSorted((a, b) => a - b);
  let visible = columns;
  for (const hideOrder of hideOrders) {
    if (fits(visible, width)) {
      break;
    }
    visible = visible.filter((column) => column.hideOrder !== hideOrder);
  }
  return visible;
}

interface TableProps<T> {
  table: TableState<T>;
  columns: readonly Column<T>[];
  sort?: Sort<string>;
  halfPageKeys?: boolean;
}

export function Table<T>({ table, columns, sort, halfPageKeys }: TableProps<T>) {
  const { width } = useAvailableSize();
  const visible = fitColumns(columns, width);

  return (
    <>
      <RowBox>
        {visible.map((column) => (
          <ColumnBox key={column.id} column={column}>
            <ColumnHeader column={column} sort={sort?.column === column.id ? sort : undefined} />
          </ColumnBox>
        ))}
      </RowBox>
      <Rows table={table} halfPageKeys={halfPageKeys}>
        {(row, index) => <TableRow table={table} columns={visible} row={row} index={index} />}
      </Rows>
    </>
  );
}

interface ColumnHeaderProps<T> {
  column: Column<T>;
  sort: Sort<string> | undefined;
}

function withSortArrow(header: string, align: Column<unknown>["align"], sort: Sort<string>) {
  const arrow = sort.descending ? "▾" : "▴";
  return align === "right" ? `${arrow} ${header}` : `${header} ${arrow}`;
}

function ColumnHeader<T>({ column: { header, align }, sort }: ColumnHeaderProps<T>) {
  if (typeof header !== "string") {
    return header;
  }

  return (
    <text wrapMode="none" truncate fg={THEME.textMuted} attributes={TextAttributes.BOLD}>
      {isDefined(sort) ? withSortArrow(header, align, sort) : header}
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
      gap={COLUMN_GAP}
      paddingX={ROW_PADDING}
      backgroundColor={backgroundColor}
    >
      {children}
    </box>
  );
}

interface ColumnBoxProps<T> {
  column: Column<T>;
  children: React.ReactNode;
}

function ColumnBox<T>({ column: { width, align }, children }: ColumnBoxProps<T>) {
  const size = typeof width === "number" ? { width } : { flexGrow: width.grow, flexBasis: 0 };

  return (
    <box {...size} alignItems={align === "right" ? "flex-end" : "stretch"}>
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
  table: TableState<T>;
  columns: readonly Column<T>[];
  row: T;
  index: number;
}

export function TableRow<T>({ table, columns, row, index }: TableRowProps<T>) {
  const { focused, requestFocus } = useFocus();
  const isEditing = useIsEditing();
  const isSelected = index === table.selectedIndex;
  const isHighlighted = isSelected && focused && !isEditing;
  const text = isHighlighted ? THEME.textSelected : THEME.text;

  return (
    <RowBox
      backgroundColor={isHighlighted ? THEME.backgroundSelected : THEME.background}
      onLeftClick={() => {
        requestFocus();
        table.select(table.getId(row));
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

interface MutedTextProps {
  children: React.ReactNode;
}

export function MutedText({ children }: MutedTextProps) {
  return <span fg={use(RowColorsContext).muted}>{children}</span>;
}

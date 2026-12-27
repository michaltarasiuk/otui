import { type ColorInput, MouseButton, TextAttributes } from "@opentui/core";
import type { BoxProps } from "@opentui/react";
import { createContext, use } from "react";

import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { useFocus } from "#ui/keys/Focus.tsx";
import type { Sort } from "#ui/table/sort.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";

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

function getMinWidth<T>({ width }: Column<T>) {
  return typeof width === "number" ? width : (width.min ?? 0);
}

function getColumnSize<T>({ width }: Column<T>) {
  return typeof width === "number" ? { width } : { flexGrow: width.grow, flexBasis: 0 };
}

function canFit<T>(columns: readonly Column<T>[], width: number) {
  const columnsWidth = columns.reduce((acc, column) => acc + getMinWidth(column), 0);
  return columnsWidth + (columns.length - 1) * COLUMN_GAP + ROW_PADDING * 2 <= width;
}

function fitColumns<T>(columns: readonly Column<T>[], width: number) {
  return columns.filter(({ hideOrder }) => {
    if (!isDefined(hideOrder)) {
      return true;
    }
    const remaining = columns.filter(
      (column) => !isDefined(column.hideOrder) || column.hideOrder >= hideOrder,
    );
    return canFit(remaining, width);
  });
}

interface TableProps<T> {
  table: TableState<T>;
  columns: readonly Column<T>[];
  sort?: Sort<string>;
  halfPageKeys?: boolean;
}

export function Table<T>({ table, columns, sort, halfPageKeys }: TableProps<T>) {
  const { width } = useAvailableSize();
  const visibleColumns = fitColumns(columns, width);

  return (
    <>
      <Columns columns={visibleColumns}>
        {(column) => <ColumnHeader column={column} sort={sort} />}
      </Columns>
      <Rows table={table} halfPageKeys={halfPageKeys}>
        {(row, i) => <TableRow table={table} columns={visibleColumns} row={row} index={i} />}
      </Rows>
    </>
  );
}

interface ColumnHeaderProps<T> {
  column: Column<T>;
  sort?: Sort<string>;
}

function addSortArrow(header: string, align: Column<unknown>["align"], sort: Sort<string>) {
  const arrow = sort.descending ? "▾" : "▴";
  return align === "right" ? `${arrow} ${header}` : `${header} ${arrow}`;
}

function ColumnHeader<T>({ column: { id, header, align }, sort }: ColumnHeaderProps<T>) {
  if (typeof header !== "string") {
    return header;
  }

  return (
    <text wrapMode="none" truncate fg={THEME.textMuted} attributes={TextAttributes.BOLD}>
      {sort?.column === id ? addSortArrow(header, align, sort) : header}
    </text>
  );
}

interface ColumnsProps<T> extends Omit<BoxProps, "children"> {
  columns: readonly Column<T>[];
  children: (column: Column<T>) => React.ReactNode;
}

function Columns<T>({ columns, children, ...props }: ColumnsProps<T>) {
  return (
    <box flexDirection="row" gap={COLUMN_GAP} paddingX={ROW_PADDING} {...props}>
      {columns.map((column) => (
        <box
          key={column.id}
          {...getColumnSize(column)}
          alignItems={column.align === "right" ? "flex-end" : "stretch"}
        >
          {children(column)}
        </box>
      ))}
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
  const { focused, editing, focus } = useFocus();
  const isSelected = index === table.selectedIndex;
  const isHighlighted = isSelected && focused && !editing;
  const text = isHighlighted ? THEME.textSelected : THEME.text;

  return (
    <RowColorsContext value={{ text, muted: isSelected ? text : THEME.textMuted }}>
      <Columns
        columns={columns}
        backgroundColor={isHighlighted ? THEME.backgroundSelected : THEME.background}
        onMouseDown={({ button }) => {
          if (button === MouseButton.LEFT) {
            focus();
            table.select(table.getId(row));
          }
        }}
      >
        {(column) => column.cell(row)}
      </Columns>
    </RowColorsContext>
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

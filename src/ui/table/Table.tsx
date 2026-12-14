import { type ColorInput, TextAttributes } from "@opentui/core";
import { createContext, use } from "react";

import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { COLUMN_GAP } from "#ui/columns.ts";
import { useFocus } from "#ui/keys/Focus.tsx";
import { useIsEditing } from "#ui/keys/useIsEditing.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import type { Sort } from "#utils/sort.ts";

import { Rows, useIsSelected } from "./Rows.tsx";
import type { Selection } from "./useSelection.ts";

type Align = "left" | "right";
type SortDirection = "ascending" | "descending";

const SORT_ARROWS = { ascending: "▴", descending: "▾" } satisfies Record<SortDirection, string>;

const ROW_PADDING_X = 1;

const AlignContext = createContext<Align>("left");

export interface Column<C = never> {
  title: React.ReactNode;
  width?: number;
  grow?: number;
  minWidth?: number;
  align?: Align;
  sortBy?: C;
  hideOrder?: number;
}

function rowWidth(columns: Column<unknown>[]) {
  const gaps = Math.max(0, columns.length - 1) * COLUMN_GAP;
  return columns.reduce(
    (sum, column) => sum + (column.width ?? column.minWidth ?? 0),
    gaps + 2 * ROW_PADDING_X,
  );
}

function shownColumns<C>(columns: Record<string, Column<C>>, width: number) {
  let shown = Object.entries(columns);
  const hideOrders = new Set(
    shown
      .map(([, column]) => column.hideOrder)
      .filter((hideOrder) => isDefined(hideOrder))
      .toSorted((a, b) => a - b),
  );
  for (const hideOrder of hideOrders) {
    if (rowWidth(shown.map(([, column]) => column)) <= width) {
      break;
    }
    shown = shown.filter(([, column]) => column.hideOrder !== hideOrder);
  }
  return Object.fromEntries(shown);
}

function sortDirection<C>(sort: Sort<C> | undefined, column: C | undefined) {
  if (!isDefined(sort) || !isDefined(column) || sort.column !== column) {
    return undefined;
  }
  return sort.descending ? "descending" : "ascending";
}

interface TableProps<T, K extends string, C> {
  selection: Selection<T>;
  columns: Record<K, Column<C>>;
  sort?: Sort<C>;
  halfPageKeys?: boolean;
  children: (item: T) => Record<NoInfer<K>, React.ReactNode>;
}

export function Table<T, K extends string, C>({
  selection,
  columns,
  sort,
  halfPageKeys,
  children,
}: TableProps<T, K, C>) {
  const { width } = useAvailableSize();
  const shown = shownColumns<C>(columns, width);
  const titles = Object.fromEntries(
    Object.entries(shown).map(([key, column]) => [
      key,
      typeof column.title === "string" ? (
        <ColumnTitle sort={sortDirection(sort, column.sortBy)}>{column.title}</ColumnTitle>
      ) : (
        column.title
      ),
    ]),
  );

  return (
    <>
      <Row columns={shown}>{titles}</Row>
      <Rows selection={selection} halfPageKeys={halfPageKeys}>
        {(item) => <Row columns={shown}>{children(item)}</Row>}
      </Rows>
    </>
  );
}

interface ColumnTitleProps {
  sort: SortDirection | undefined;
  children: string;
}

function ColumnTitle({ sort, children }: ColumnTitleProps) {
  const align = use(AlignContext);
  const arrow = isDefined(sort) ? [SORT_ARROWS[sort]] : [];
  const parts = align === "right" ? [...arrow, children] : [children, ...arrow];

  return (
    <text
      textAlign={align}
      wrapMode="none"
      truncate
      fg={THEME.textMuted}
      attributes={TextAttributes.BOLD}
    >
      {parts.join(" ")}
    </text>
  );
}

interface RowProps {
  columns: Record<string, Column<unknown>>;
  children: Record<string, React.ReactNode>;
}

export function Row({ columns, children }: RowProps) {
  const isHighlighted = useIsHighlighted();

  return (
    <box
      flexDirection="row"
      gap={COLUMN_GAP}
      paddingX={ROW_PADDING_X}
      backgroundColor={isHighlighted ? THEME.backgroundSelected : THEME.background}
    >
      {Object.entries(columns).map(([key, { width, grow, align = "left" }]) => (
        <box
          key={key}
          {...(isDefined(width) ? { width } : {})}
          {...(isDefined(grow) ? { flexGrow: grow, flexBasis: 0 } : {})}
        >
          <AlignContext value={align}>{children[key]}</AlignContext>
        </box>
      ))}
    </box>
  );
}

function useIsHighlighted() {
  const { focused } = useFocus();
  const isEditing = useIsEditing();
  const isSelected = useIsSelected();
  return isSelected && focused && !isEditing;
}

function useTextColors() {
  const isSelected = useIsSelected();
  const text = useIsHighlighted() ? THEME.textSelected : THEME.text;
  return { text, muted: isSelected ? text : THEME.textMuted };
}

interface CellProps {
  muted?: boolean;
  color?: ColorInput;
  children?: React.ReactNode;
}

export function Cell({ muted = false, color, children }: CellProps) {
  const align = use(AlignContext);
  const textColors = useTextColors();
  const fg = color ?? (muted ? textColors.muted : THEME.text);

  return (
    <text textAlign={align} wrapMode="none" truncate fg={fg === THEME.text ? textColors.text : fg}>
      {children}
    </text>
  );
}

interface SecondaryProps {
  children: React.ReactNode;
}

export function Secondary({ children }: SecondaryProps) {
  return <span fg={useTextColors().muted}>{children}</span>;
}

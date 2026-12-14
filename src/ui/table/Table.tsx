import { type ColorInput, TextAttributes } from "@opentui/core";

import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { COLUMN_GAP } from "#ui/columns.ts";
import { useFocus } from "#ui/keys/Focus.tsx";
import { useIsEditing } from "#ui/keys/useIsEditing.ts";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";
import type { Sort } from "#utils/sort.ts";

import { useIsSelected } from "./Rows.tsx";

type Align = "left" | "right";
type SortDirection = "ascending" | "descending";

const SORT_ARROWS = { ascending: "▴", descending: "▾" } satisfies Record<SortDirection, string>;

export function sortDirection<C>(sort: Sort<C>, column: C): SortDirection | undefined {
  if (sort.column !== column) {
    return undefined;
  }
  return sort.descending ? "descending" : "ascending";
}

const ROW_PADDING_X = 1;

export function rowWidth(columnWidths: number[]) {
  const gaps = Math.max(0, columnWidths.length - 1) * COLUMN_GAP;
  return columnWidths.reduce((sum, width) => sum + width, gaps + 2 * ROW_PADDING_X);
}

export function useIsShown(hideBelow: number | undefined) {
  const { width } = useAvailableSize();
  return !isDefined(hideBelow) || width >= hideBelow;
}

interface CellLayout {
  width?: number;
  grow?: number;
  align?: Align;
}

interface Hideable {
  hideBelow?: number;
}

function cellLayoutProps({ width, grow, align = "left" }: CellLayout) {
  return {
    ...(isDefined(width) ? { width } : {}),
    ...(isDefined(grow) ? { flexGrow: grow, flexBasis: 0 } : {}),
    textAlign: align,
    wrapMode: "none",
    truncate: true,
  } as const;
}

interface TableHeaderProps {
  children: React.ReactNode;
}

export function TableHeader({ children }: TableHeaderProps) {
  return <Row>{children}</Row>;
}

interface ColumnProps extends CellLayout, Hideable {
  sort?: SortDirection;
  children: string;
}

export function Column({ sort, hideBelow, children, ...layout }: ColumnProps) {
  const isShown = useIsShown(hideBelow);
  if (!isShown) {
    return null;
  }
  const arrow = isDefined(sort) ? [SORT_ARROWS[sort]] : [];
  const parts = layout.align === "right" ? [...arrow, children] : [children, ...arrow];

  return (
    <text {...cellLayoutProps(layout)} fg={THEME.textMuted} attributes={TextAttributes.BOLD}>
      {parts.join(" ")}
    </text>
  );
}

interface RowProps {
  children: React.ReactNode;
}

export function Row({ children }: RowProps) {
  const isHighlighted = useIsHighlighted();

  return (
    <box
      flexDirection="row"
      gap={COLUMN_GAP}
      paddingX={ROW_PADDING_X}
      backgroundColor={isHighlighted ? THEME.backgroundSelected : THEME.background}
    >
      {children}
    </box>
  );
}

interface CellProps extends CellLayout, Hideable {
  muted?: boolean;
  color?: ColorInput;
  children?: React.ReactNode;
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

export function Cell({ muted = false, color, hideBelow, children, ...layout }: CellProps) {
  const textColors = useTextColors();
  const fg = color ?? (muted ? textColors.muted : THEME.text);
  const isShown = useIsShown(hideBelow);
  if (!isShown) {
    return null;
  }

  return (
    <text {...cellLayoutProps(layout)} fg={fg === THEME.text ? textColors.text : fg}>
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

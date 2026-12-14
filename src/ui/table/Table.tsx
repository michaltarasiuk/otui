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

const ROW_PADDING_X = 1;

const AlignContext = createContext<Align>("left");
interface RowColors {
  text: ColorInput;
  muted: ColorInput;
}

const RowColorsContext = createContext<RowColors>({ text: THEME.text, muted: THEME.textMuted });

export interface Column {
  title: React.ReactNode;
  width?: number;
  grow?: number;
  minWidth?: number;
  align?: Align;
  hideOrder?: number;
}

function fits(columns: Column[], width: number) {
  const gaps = (columns.length - 1) * COLUMN_GAP;
  const columnsWidth = columns.reduce(
    (sum, column) => sum + (column.width ?? column.minWidth ?? 0),
    0,
  );
  return 2 * ROW_PADDING_X + gaps + columnsWidth <= width;
}

function shownColumns(columns: Record<string, Column>, width: number) {
  let shown = Object.entries(columns);
  const hideOrders = shown
    .map(([, column]) => column.hideOrder)
    .filter((hideOrder) => isDefined(hideOrder))
    .sort((a, b) => a - b);
  for (const hideOrder of hideOrders) {
    if (
      fits(
        shown.map(([, column]) => column),
        width,
      )
    ) {
      break;
    }
    shown = shown.filter(([, column]) => column.hideOrder !== hideOrder);
  }
  return Object.fromEntries(shown);
}

interface TableProps<T, K extends string> {
  selection: Selection<T>;
  columns: Record<K, Column>;
  sort?: Sort<NoInfer<K>>;
  halfPageKeys?: boolean;
  children: (item: T) => Record<NoInfer<K>, React.ReactNode>;
}

export function Table<T, K extends string>({
  selection,
  columns,
  sort,
  halfPageKeys,
  children,
}: TableProps<T, K>) {
  const { width } = useAvailableSize();
  const shown = shownColumns(columns, width);

  const titles: Record<string, React.ReactNode> = {};
  for (const [key, { title }] of Object.entries(shown)) {
    titles[key] =
      typeof title === "string" ? (
        <ColumnTitle descending={sort?.column === key ? sort.descending : undefined}>
          {title}
        </ColumnTitle>
      ) : (
        title
      );
  }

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
  descending: boolean | undefined;
  children: string;
}

function ColumnTitle({ descending, children }: ColumnTitleProps) {
  const align = use(AlignContext);
  const arrow = isDefined(descending) ? [descending ? "▾" : "▴"] : [];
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
  columns: Record<string, Column>;
  children: Record<string, React.ReactNode>;
}

export function Row({ columns, children }: RowProps) {
  const { focused } = useFocus();
  const isEditing = useIsEditing();
  const isSelected = useIsSelected();
  const isHighlighted = isSelected && focused && !isEditing;
  const text = isHighlighted ? THEME.textSelected : THEME.text;

  return (
    <box
      flexDirection="row"
      gap={COLUMN_GAP}
      paddingX={ROW_PADDING_X}
      backgroundColor={isHighlighted ? THEME.backgroundSelected : THEME.background}
    >
      <RowColorsContext value={{ text, muted: isSelected ? text : THEME.textMuted }}>
        {Object.entries(columns).map(([key, { width, grow, align = "left" }]) => (
          <box
            key={key}
            {...(isDefined(width) && { width })}
            {...(isDefined(grow) && { flexGrow: grow, flexBasis: 0 })}
          >
            <AlignContext value={align}>{children[key]}</AlignContext>
          </box>
        ))}
      </RowColorsContext>
    </box>
  );
}

interface CellProps {
  muted?: boolean;
  color?: ColorInput;
  children?: React.ReactNode;
}

export function Cell({ muted = false, color, children }: CellProps) {
  const align = use(AlignContext);
  const colors = use(RowColorsContext);

  return (
    <text
      textAlign={align}
      wrapMode="none"
      truncate
      fg={color ?? (muted ? colors.muted : colors.text)}
    >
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

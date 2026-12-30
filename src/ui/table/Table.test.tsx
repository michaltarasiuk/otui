import { expect, test } from "bun:test";

import { MouseButton } from "@opentui/core";

import { render } from "#testing/render.tsx";
import { DEFAULT_COLOR, toHex } from "#testing/styledFrame.ts";
import { FocusScope } from "#ui/keys/Focus.tsx";
import { THEME } from "#ui/theme.ts";

import type { Sort } from "./sort.ts";
import { Cell, CellText, type Column, Table } from "./Table.tsx";
import { useTable } from "./useTable.ts";

const SCREEN_SIZE = { width: 40, height: 4 };

interface Row {
  name: string;
  count: number;
}

const ROWS: Row[] = [
  { name: "operation-a", count: 1 },
  { name: "operation-b", count: 2 },
  { name: "operation-c", count: 3 },
];

const NAME_COLUMN: Column<Row> = {
  id: "name",
  header: "Name",
  width: { grow: 1, min: 8 },
  cell(row) {
    return (
      <Cell>
        {row.name}
        <CellText muted> muted</CellText>
      </Cell>
    );
  },
};

const COUNT_COLUMN: Column<Row> = {
  id: "count",
  header: "Count",
  width: 8,
  align: "right",
  cell(row) {
    return <Cell muted>{row.count}</Cell>;
  },
};

interface TestTableProps {
  columns?: Column<Row>[];
  sort?: Sort<string>;
}

function TestTable({ columns = [NAME_COLUMN, COUNT_COLUMN], sort }: TestTableProps) {
  const table = useTable({
    rows: ROWS,
    getId(row) {
      return row.name;
    },
  });

  return <Table table={table} columns={columns} sort={sort} />;
}

function createFixedColumn(id: string, hideOrder?: number): Column<Row> {
  return {
    id,
    header: id,
    width: 4,
    hideOrder,
    cell() {
      return <Cell>-</Cell>;
    },
  };
}

test("lines cells up under their headers", async () => {
  const screen = await render(<TestTable />, { width: 30, height: 4 });

  const frame = await screen.waitForText("operation-c");

  expect(frame.text.split("\n").slice(0, 4)).toEqual([
    " Name                  Count  ",
    " operation-a muted         1  ",
    " operation-b muted         2  ",
    " operation-c muted         3  ",
  ]);
});

test.each([
  { width: 25, header: "a b c d" },
  { width: 24, header: "a b d" },
  { width: 19, header: "a b d" },
  { width: 18, header: "b" },
  { width: 3, header: "b" },
])("shows columns $header when $width wide", async ({ width, header }) => {
  const columns = [
    createFixedColumn("a", 2),
    createFixedColumn("b"),
    createFixedColumn("c", 1),
    createFixedColumn("d", 2),
  ];
  const screen = await render(<TestTable columns={columns} />, { width, height: 4 });

  const frame = await screen.waitForText("b");

  expect(frame.lines[0]).toBe(header);
});

test.each([
  { sort: { column: "name", descending: true }, header: "Name ▾ Count" },
  { sort: { column: "name", descending: false }, header: "Name ▴ Count" },
  { sort: { column: "count", descending: true }, header: "Name ▾ Count" },
  { sort: { column: "count", descending: false }, header: "Name ▴ Count" },
])("marks $sort.column as sorted, descending: $sort.descending", async ({ sort, header }) => {
  const screen = await render(<TestTable sort={sort} />, SCREEN_SIZE);

  const frame = await screen.waitForText("Count");

  expect(frame.lines[0]).toBe(header);
  const arrow = frame.getPosition(sort.descending ? "▾" : "▴");
  expect(arrow.x).toBe(sort.column === "name" ? 6 : 31);
});

test("renders a header that is not text as it is", async () => {
  const columns = [{ ...NAME_COLUMN, header: <text>custom</text> }];
  const screen = await render(
    <TestTable columns={columns} sort={{ column: "name", descending: true }} />,
    SCREEN_SIZE,
  );

  const frame = await screen.waitForText("custom");

  expect(frame.lines[0]).toBe("custom");
});

test("highlights the selected row, its muted text included", async () => {
  const screen = await render(<TestTable />, SCREEN_SIZE);
  await screen.waitForSelection("operation-a");

  const frame = await screen.captureStyles();

  const selected = frame.getLine("operation-a");
  expect(selected.text).toBe("operation-a muted 1");
  expect(new Set(selected.spans.map((span) => toHex(span.fg)))).toEqual(
    new Set([THEME.textSelected]),
  );
  expect(new Set(selected.spans.map((span) => toHex(span.bg)))).toEqual(
    new Set([THEME.backgroundSelected]),
  );
  const other = frame.getLine("operation-b");
  expect(other.isSelected).toBe(false);
  expect(other.fg("operation-b")).toBe(DEFAULT_COLOR);
  expect(other.fg("muted")).toBe(THEME.textMuted);
  expect(other.fg("2")).toBe(THEME.textMuted);
});

test("marks the selected row only by its unmuted text while not focused", async () => {
  const screen = await render(
    <FocusScope focused={false}>
      <TestTable />
    </FocusScope>,
    SCREEN_SIZE,
  );
  await screen.waitForText("operation-c");

  const frame = await screen.captureStyles();

  expect(frame.selection).toBeUndefined();
  expect(frame.getLine("operation-a").fg("1")).toBe(DEFAULT_COLOR);
  expect(frame.getLine("operation-b").fg("2")).toBe(THEME.textMuted);
});

test("focuses its scope and selects the row on a left click only", async () => {
  let focusCount = 0;
  const screen = await render(
    <FocusScope onFocus={() => focusCount++}>
      <TestTable />
    </FocusScope>,
    SCREEN_SIZE,
  );
  await screen.waitForSelection("operation-a", { line: 1 });

  await screen.mockMouse.click(2, 2, MouseButton.RIGHT);
  await screen.captureFrame();
  await screen.waitForSelection("operation-a", { line: 1 });
  expect(focusCount).toBe(0);

  await screen.mockMouse.click(2, 3);

  await screen.waitForSelection("operation-c", { line: 3 });
  expect(focusCount).toBe(1);
});

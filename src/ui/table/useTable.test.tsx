import { test } from "bun:test";

import { useState } from "react";

import type { Frame } from "#testing/frame.ts";
import { render } from "#testing/render.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";

import { type TableState, useTable } from "./useTable.ts";

const SCREEN_SIZE = { width: 30, height: 3 };

type Action = (table: TableState<string>, setRows: (rows: string[]) => void) => void;

interface TestTableProps {
  rows: string[];
  initialSelectedId?: string;
  keys: Record<string, Action>;
}

function TestTable({ rows: initialRows, initialSelectedId, keys }: TestTableProps) {
  const [rows, setRows] = useState(initialRows);
  const table = useTable({
    rows,
    getId(row) {
      return row;
    },
    initialSelectedId,
  });

  return (
    <>
      <text>{`selected: ${table.selected ?? "none"} (${table.selectedIndex})`}</text>
      {Object.entries(keys).map(([name, action]) => (
        <Key key={name} name={name} onPress={() => action(table, setRows)} />
      ))}
    </>
  );
}

function hasSelected(selected: string) {
  return (frame: Frame) => frame.lines.includes(`selected: ${selected}`);
}

function isError(row: string) {
  return row.startsWith("error");
}

test("starts on the initially selected row", async () => {
  const screen = await render(
    <TestTable
      rows={["operation-a", "operation-b", "operation-c"]}
      initialSelectedId="operation-c"
      keys={{}}
    />,
    SCREEN_SIZE,
  );

  await screen.waitFor(hasSelected("operation-c (2)"));
});

test("follows the selected row when the list is reordered", async () => {
  const screen = await render(
    <TestTable
      rows={["operation-a", "operation-b", "operation-c"]}
      keys={{
        j(table) {
          table.move(1);
        },
        r(_, setRows) {
          setRows(["operation-c", "operation-a", "operation-b"]);
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("operation-a (0)"));
  screen.press("j");
  await screen.waitFor(hasSelected("operation-b (1)"));

  screen.press("r");

  await screen.waitFor(hasSelected("operation-b (2)"));
});

test("selects a row that joins the list in the same update", async () => {
  const screen = await render(
    <TestTable
      rows={["operation-a", "operation-b"]}
      keys={{
        d(table, setRows) {
          setRows([...table.rows, "operation-d"]);
          table.select("operation-d");
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("operation-a (0)"));

  screen.press("d");

  await screen.waitFor(hasSelected("operation-d (2)"));
});

test("falls back to the row in its place while the selected one is gone and returns to it", async () => {
  const screen = await render(
    <TestTable
      rows={["operation-a", "operation-b", "operation-c"]}
      keys={{
        j(table) {
          table.move(1);
        },
        x(_, setRows) {
          setRows(["operation-a", "operation-c"]);
        },
        y(_, setRows) {
          setRows(["operation-a", "operation-b", "operation-c"]);
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("operation-a (0)"));
  screen.press("j");
  await screen.waitFor(hasSelected("operation-b (1)"));

  screen.press("x");
  await screen.waitFor(hasSelected("operation-c (1)"));
  screen.press("y");

  await screen.waitFor(hasSelected("operation-b (1)"));
});

test("falls back to where the selected row last was after rows arrive above it", async () => {
  const screen = await render(
    <TestTable
      rows={["operation-a", "operation-b", "operation-c"]}
      keys={{
        j(table) {
          table.move(1);
        },
        a(_, setRows) {
          setRows(["operation-d", "operation-e", "operation-a", "operation-b", "operation-c"]);
        },
        x(_, setRows) {
          setRows(["operation-d", "operation-e", "operation-a", "operation-c"]);
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("operation-a (0)"));
  screen.press("j");
  await screen.waitFor(hasSelected("operation-b (1)"));
  screen.press("a");
  await screen.waitFor(hasSelected("operation-b (3)"));

  screen.press("x");

  await screen.waitFor(hasSelected("operation-c (3)"));
});

test("falls back to the last row when the list gets shorter than the selected place", async () => {
  const screen = await render(
    <TestTable
      rows={["operation-a", "operation-b", "operation-c"]}
      keys={{
        end(table) {
          table.move(2);
        },
        x(_, setRows) {
          setRows(["operation-a"]);
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("operation-a (0)"));
  screen.press("end");
  await screen.waitFor(hasSelected("operation-c (2)"));

  screen.press("x");

  await screen.waitFor(hasSelected("operation-a (0)"));
});

test("selects nothing in an empty list and the first row once rows arrive", async () => {
  const screen = await render(
    <TestTable
      rows={[]}
      keys={{
        j(table) {
          table.move(1);
        },
        e(table) {
          table.moveToMatch(1, () => true);
        },
        a(_, setRows) {
          setRows(["operation-a", "operation-b"]);
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("none (0)"));
  screen.press("j");
  screen.press("e");

  screen.press("a");

  await screen.waitFor(hasSelected("operation-a (0)"));
});

test("counts every move and jump made in one update", async () => {
  const screen = await render(
    <TestTable
      rows={["operation-a", "error-a", "operation-b", "error-b", "operation-c"]}
      keys={{
        j(table) {
          table.move(1);
          table.move(1);
        },
        e(table) {
          table.moveToMatch(1, isError);
          table.moveToMatch(1, isError);
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("operation-a (0)"));

  screen.press("j");
  await screen.waitFor(hasSelected("operation-b (2)"));
  screen.press("e");

  await screen.waitFor(hasSelected("error-a (1)"));
});

test("jumps to the next match in either direction, continuing from the other end", async () => {
  const screen = await render(
    <TestTable
      rows={["operation-a", "error-a", "operation-b", "error-b"]}
      keys={{
        e(table) {
          table.moveToMatch(1, isError);
        },
        "shift+e"(table) {
          table.moveToMatch(-1, isError);
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("operation-a (0)"));

  screen.press("e");
  await screen.waitFor(hasSelected("error-a (1)"));
  screen.press("e");
  await screen.waitFor(hasSelected("error-b (3)"));
  screen.press("e");
  await screen.waitFor(hasSelected("error-a (1)"));
  screen.press("shift+e");

  await screen.waitFor(hasSelected("error-b (3)"));
});

test("stays put when jumping finds no other match", async () => {
  const screen = await render(
    <TestTable
      rows={["operation-a", "operation-b", "operation-c"]}
      keys={{
        e(table) {
          table.moveToMatch(1, () => false);
          table.move(1);
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("operation-a (0)"));

  screen.press("e");

  await screen.waitFor(hasSelected("operation-b (1)"));
});

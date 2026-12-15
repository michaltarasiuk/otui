import { test } from "bun:test";

import { useState } from "react";

import type { Frame } from "#testing/frame.ts";
import { render } from "#testing/render.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";

import { type Table, useTable } from "./useTable.ts";

const SCREEN_SIZE = { width: 30, height: 3 };

type Action = (table: Table<string>, setItems: (items: string[]) => void) => void;

interface TestTableProps {
  items: string[];
  initialKey?: string;
  keys: Record<string, Action>;
}

function TestTable({ items: initialItems, initialKey, keys }: TestTableProps) {
  const [items, setItems] = useState(initialItems);
  const table = useTable({ data: items, getRowId: (item) => item, initialSelectedId: initialKey });
  const selected = table.rows.find((row) => row.isSelected);

  return (
    <>
      <text>{`selected: ${selected?.item ?? "none"} (${selected?.index ?? -1})`}</text>
      {Object.entries(keys).map(([name, action]) => (
        <Key key={name} name={name} onPress={() => action(table, setItems)} />
      ))}
    </>
  );
}

function hasSelected(selected: string) {
  return (frame: Frame) => frame.lines.includes(`selected: ${selected}`);
}

function isError(item: string) {
  return item.startsWith("error");
}

test("starts on the initial key", async () => {
  const screen = await render(
    <TestTable items={["alpha", "beta", "gamma"]} initialKey="gamma" keys={{}} />,
    SCREEN_SIZE,
  );

  await screen.waitFor(hasSelected("gamma (2)"));
});

test("follows the selected item when the list is reordered", async () => {
  const screen = await render(
    <TestTable
      items={["alpha", "beta", "gamma"]}
      keys={{
        j: (table) => table.selectRelativeRow(1),
        r: (_, setItems) => setItems(["gamma", "alpha", "beta"]),
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("alpha (0)"));
  screen.press("j");
  await screen.waitFor(hasSelected("beta (1)"));

  screen.press("r");

  await screen.waitFor(hasSelected("beta (2)"));
});

test("selects a key that joins the list in the same update", async () => {
  const screen = await render(
    <TestTable
      items={["alpha", "beta"]}
      keys={{
        d: (table, setItems) => {
          setItems([...table.rows.map((row) => row.item), "delta"]);
          table.selectRow("delta");
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("alpha (0)"));

  screen.press("d");

  await screen.waitFor(hasSelected("delta (2)"));
});

test("falls back to the item in its place while the selected one is gone and returns to it", async () => {
  const screen = await render(
    <TestTable
      items={["alpha", "beta", "gamma"]}
      keys={{
        j: (table) => table.selectRelativeRow(1),
        x: (_, setItems) => setItems(["alpha", "gamma"]),
        y: (_, setItems) => setItems(["alpha", "beta", "gamma"]),
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("alpha (0)"));
  screen.press("j");
  await screen.waitFor(hasSelected("beta (1)"));

  screen.press("x");
  await screen.waitFor(hasSelected("gamma (1)"));
  screen.press("y");

  await screen.waitFor(hasSelected("beta (1)"));
});

test("falls back to where the selected item last was after items arrive above it", async () => {
  const screen = await render(
    <TestTable
      items={["alpha", "beta", "gamma"]}
      keys={{
        j: (table) => table.selectRelativeRow(1),
        a: (_, setItems) => setItems(["delta", "epsilon", "alpha", "beta", "gamma"]),
        x: (_, setItems) => setItems(["delta", "epsilon", "alpha", "gamma"]),
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("alpha (0)"));
  screen.press("j");
  await screen.waitFor(hasSelected("beta (1)"));
  screen.press("a");
  await screen.waitFor(hasSelected("beta (3)"));

  screen.press("x");

  await screen.waitFor(hasSelected("gamma (3)"));
});

test("falls back to the last item when the list gets shorter than the selected place", async () => {
  const screen = await render(
    <TestTable
      items={["alpha", "beta", "gamma"]}
      keys={{ end: (table) => table.selectRelativeRow(2), x: (_, setItems) => setItems(["alpha"]) }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("alpha (0)"));
  screen.press("end");
  await screen.waitFor(hasSelected("gamma (2)"));

  screen.press("x");

  await screen.waitFor(hasSelected("alpha (0)"));
});

test("selects nothing in an empty list and the first item once items arrive", async () => {
  const screen = await render(
    <TestTable
      items={[]}
      keys={{
        j: (table) => table.selectRelativeRow(1),
        e: (table) => table.selectMatchingRow(1, () => true),
        a: (_, setItems) => setItems(["alpha", "beta"]),
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("none (-1)"));
  screen.press("j");
  screen.press("e");

  screen.press("a");

  await screen.waitFor(hasSelected("alpha (0)"));
});

test("counts every move and jump made in one update", async () => {
  const screen = await render(
    <TestTable
      items={["alpha", "error 1", "beta", "error 2", "gamma"]}
      keys={{
        j: (table) => {
          table.selectRelativeRow(1);
          table.selectRelativeRow(1);
        },
        e: (table) => {
          table.selectMatchingRow(1, isError);
          table.selectMatchingRow(1, isError);
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("alpha (0)"));

  screen.press("j");
  await screen.waitFor(hasSelected("beta (2)"));
  screen.press("e");

  await screen.waitFor(hasSelected("error 1 (1)"));
});

test("jumps to the next match in either direction, continuing from the other end", async () => {
  const screen = await render(
    <TestTable
      items={["alpha", "error 1", "beta", "error 2"]}
      keys={{
        e: (table) => table.selectMatchingRow(1, isError),
        "shift+e": (table) => table.selectMatchingRow(-1, isError),
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("alpha (0)"));

  screen.press("e");
  await screen.waitFor(hasSelected("error 1 (1)"));
  screen.press("e");
  await screen.waitFor(hasSelected("error 2 (3)"));
  screen.press("e");
  await screen.waitFor(hasSelected("error 1 (1)"));
  screen.press("shift+e");

  await screen.waitFor(hasSelected("error 2 (3)"));
});

test("stays put when jumping finds no other match", async () => {
  const screen = await render(
    <TestTable
      items={["alpha", "beta", "gamma"]}
      keys={{
        e: (table) => {
          table.selectMatchingRow(1, () => false);
          table.selectRelativeRow(1);
        },
      }}
    />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected("alpha (0)"));

  screen.press("e");

  await screen.waitFor(hasSelected("beta (1)"));
});

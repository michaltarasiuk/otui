import { expect, test } from "bun:test";

import { useState } from "react";

import { Frame } from "#testing/frame.ts";
import { render } from "#testing/render.tsx";
import { FocusScope } from "#ui/keys/Focus.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";

import { TableBody } from "./TableBody.tsx";
import { type TableState, useTable } from "./useTable.ts";

const SCREEN_SIZE = { width: 20, height: 5 };

const SCROLL_INDICATOR = "█";

interface NumberedRowProps {
  table: TableState<string>;
  row: string;
  index: number;
}

function NumberedRow({ table, row, index }: NumberedRowProps) {
  return (
    <box onMouseDown={() => table.select(row)}>
      <text>{`${table.selectedIndex === index ? ">" : " "} ${row}`}</text>
    </box>
  );
}

interface NumberedRowsProps {
  count: number;
  halfPageKeys?: boolean;
  renderedRows?: Set<string>;
}

function NumberedRows({ count, halfPageKeys = false, renderedRows }: NumberedRowsProps) {
  const rows = Array.from({ length: count }, (_, i) => `row ${i + 1}`);
  const table = useTable({
    rows,
    getId(row) {
      return row;
    },
  });

  return (
    <TableBody table={table} halfPageKeys={halfPageKeys}>
      {(row, i) => {
        renderedRows?.add(row);
        return <NumberedRow table={table} row={row} index={i} />;
      }}
    </TableBody>
  );
}

interface GrowingRowsProps {
  from: number;
  to: number;
  renderedRows?: Set<string>;
}

function GrowingRows({ from, to, renderedRows }: GrowingRowsProps) {
  const [count, setCount] = useState(from);

  return (
    <>
      <NumberedRows count={count} renderedRows={renderedRows} />
      <Key name="g" onPress={() => setCount(to)} />
    </>
  );
}

function getVisibleRows(frame: Frame) {
  return new Frame(frame.text.replaceAll(SCROLL_INDICATOR, "")).lines;
}

function getIndicatorLine(frame: Frame) {
  return frame.text.split("\n").findIndex((line) => line.includes(SCROLL_INDICATOR));
}

function hasSelected(row: number) {
  return (frame: Frame) => getVisibleRows(frame).includes(`> row ${row}`);
}

test("renders only the rows that fit", async () => {
  const screen = await render(<NumberedRows count={20} />, SCREEN_SIZE);

  const frame = await screen.waitFor(hasSelected(1));

  expect(getVisibleRows(frame)).toEqual(["> row 1", "row 2", "row 3", "row 4", "row 5"]);
});

test("renders no more rows than the terminal holds", async () => {
  const renderedRows = new Set<string>();
  const screen = await render(
    <NumberedRows count={1000} renderedRows={renderedRows} />,
    SCREEN_SIZE,
  );

  await screen.waitFor(hasSelected(1));

  expect(renderedRows.size).toBeLessThanOrEqual(SCREEN_SIZE.height);
});

test("renders no more rows than the terminal holds after many rows arrive", async () => {
  const renderedRows = new Set<string>();
  const screen = await render(
    <GrowingRows from={3} to={1000} renderedRows={renderedRows} />,
    SCREEN_SIZE,
  );
  await screen.waitFor(hasSelected(1));

  screen.press("g");

  await screen.waitFor((frame) => getVisibleRows(frame).includes("row 5"));
  expect(renderedRows.size).toBeLessThanOrEqual(SCREEN_SIZE.height);
});

test("keeps the selection in the middle as it moves down", async () => {
  const screen = await render(<NumberedRows count={20} />, SCREEN_SIZE);
  await screen.waitFor(hasSelected(1));

  for (const row of [2, 3, 4]) {
    screen.press("down");
    await screen.waitFor(hasSelected(row));
  }

  const frame = await screen.waitFor(hasSelected(4));
  expect(getVisibleRows(frame)).toEqual(["row 2", "row 3", "> row 4", "row 5", "row 6"]);
});

test("moves with j and k", async () => {
  const screen = await render(<NumberedRows count={20} />, SCREEN_SIZE);
  await screen.waitFor(hasSelected(1));

  screen.press("j");
  await screen.waitFor(hasSelected(2));
  screen.press("k");

  await screen.waitFor(hasSelected(1));
});

test("stops at the first and last rows", async () => {
  const screen = await render(<NumberedRows count={20} />, SCREEN_SIZE);
  await screen.waitFor(hasSelected(1));

  screen.press("up");
  await screen.captureFrame();
  screen.press("down");
  await screen.waitFor(hasSelected(2));

  screen.press("end");
  let frame = await screen.waitFor(hasSelected(20));
  expect(getVisibleRows(frame)).toEqual(["row 16", "row 17", "row 18", "row 19", "> row 20"]);

  screen.press("down");
  await screen.captureFrame();
  screen.press("up");
  frame = await screen.waitFor(hasSelected(19));
  expect(getVisibleRows(frame)).toContain("row 20");
});

test("pages by the number of visible rows", async () => {
  const screen = await render(<NumberedRows count={20} />, SCREEN_SIZE);
  await screen.waitFor(hasSelected(1));

  screen.press("pagedown");
  await screen.waitFor(hasSelected(6));
  screen.press("pagedown");
  await screen.waitFor(hasSelected(11));
  screen.press("pageup");
  await screen.waitFor(hasSelected(6));
  screen.press("home");

  await screen.waitFor(hasSelected(1));
});

test("moves half a page with ctrl+d and ctrl+u when asked", async () => {
  const screen = await render(<NumberedRows count={20} halfPageKeys />, SCREEN_SIZE);
  await screen.waitFor(hasSelected(1));

  screen.press("ctrl+d");
  await screen.waitFor(hasSelected(3));
  screen.press("ctrl+d");
  await screen.waitFor(hasSelected(5));
  screen.press("ctrl+u");

  await screen.waitFor(hasSelected(3));
});

test("selects the clicked row", async () => {
  const screen = await render(<NumberedRows count={20} />, SCREEN_SIZE);
  await screen.waitFor(hasSelected(1));

  await screen.mockMouse.click(2, 3);

  await screen.waitFor(hasSelected(4));
});

test("moves the selection once for every scroll event, however fast they come", async () => {
  const screen = await render(<NumberedRows count={20} />, SCREEN_SIZE);
  await screen.waitFor(hasSelected(1));

  await Promise.all([
    screen.mockMouse.scroll(2, 1, "down"),
    screen.mockMouse.scroll(2, 1, "down"),
    screen.mockMouse.scroll(2, 1, "down"),
  ]);
  await screen.waitFor(hasSelected(4));

  await Promise.all([screen.mockMouse.scroll(2, 1, "up"), screen.mockMouse.scroll(2, 1, "up")]);
  await screen.waitFor(hasSelected(2));
});

test("places the scroll indicator by how far the list has scrolled", async () => {
  const screen = await render(<NumberedRows count={20} />, SCREEN_SIZE);
  const frame = await screen.waitForText(SCROLL_INDICATOR);
  expect(getIndicatorLine(frame)).toBe(0);

  screen.press("end");

  expect(getIndicatorLine(await screen.waitFor(hasSelected(20)))).toBe(SCREEN_SIZE.height - 1);
});

test("draws the scroll indicator only beside rows", async () => {
  const screen = await render(<NumberedRows count={20} />, SCREEN_SIZE);
  const framesWithoutRows: string[] = [];

  await screen.waitFor((frame) => {
    if (frame.text.includes(SCROLL_INDICATOR) && getVisibleRows(frame).length === 0) {
      framesWithoutRows.push(frame.text);
    }
    return hasSelected(1)(frame);
  });

  expect(framesWithoutRows).toEqual([]);
});

test("leaves out the scroll indicator when every row fits", async () => {
  const screen = await render(<NumberedRows count={3} />, SCREEN_SIZE);

  const frame = await screen.waitFor(hasSelected(1));

  expect(getVisibleRows(frame)).toEqual(["> row 1", "row 2", "row 3"]);
  expect(frame.text).not.toContain(SCROLL_INDICATOR);
});

test("ignores keys while its scope is not focused", async () => {
  const screen = await render(
    <box flexDirection="row" flexGrow={1}>
      <box flexGrow={1}>
        <NumberedRows count={3} />
      </box>
      <box flexGrow={1}>
        <FocusScope focused={false}>
          <NumberedRows count={3} />
        </FocusScope>
      </box>
    </box>,
    { width: 40, height: 5 },
  );
  await screen.waitFor((frame) => getVisibleRows(frame)[0] === "> row 1 > row 1");

  screen.press("down");

  const frame = await screen.waitFor((frame) => getVisibleRows(frame)[1] === "> row 2 row 2");
  expect(getVisibleRows(frame)).toEqual(["row 1 > row 1", "> row 2 row 2", "row 3 row 3"]);
});

test("shows more rows after the terminal grows", async () => {
  const screen = await render(<NumberedRows count={20} />, SCREEN_SIZE);
  await screen.waitFor(hasSelected(1));

  screen.resize(SCREEN_SIZE.width, 8);

  const frame = await screen.waitFor((frame) => getVisibleRows(frame).includes("row 8"));
  expect(getVisibleRows(frame)).toHaveLength(8);
});

test("keeps the rows in place on the frame more rows arrive", async () => {
  const screen = await render(<GrowingRows from={3} to={20} />, SCREEN_SIZE);
  await screen.waitFor(hasSelected(1));
  screen.press("down");
  await screen.waitFor(hasSelected(2));
  screen.press("down");
  await screen.waitFor(hasSelected(3));

  screen.press("g");

  const frame = await screen.waitFor((frame) => getVisibleRows(frame).includes("row 4"));
  expect(getVisibleRows(frame)).toEqual(["row 1", "row 2", "> row 3", "row 4", "row 5"]);
});

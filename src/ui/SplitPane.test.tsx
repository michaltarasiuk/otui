import { expect, test } from "bun:test";

import { render } from "#testing/render.tsx";

import { useAvailableSize } from "./AvailableSizeContext.tsx";
import { SplitPane } from "./SplitPane.tsx";
import { TableBody } from "./table/TableBody.tsx";
import { useTable } from "./table/useTable.ts";

interface NumberedRowsProps {
  count: number;
}

function NumberedRows({ count }: NumberedRowsProps) {
  const rows = Array.from({ length: count }, (_, i) => `row ${i + 1}`);
  const table = useTable({
    rows,
    getId(row) {
      return row;
    },
  });

  return <TableBody table={table}>{(row) => <text>{row}</text>}</TableBody>;
}

function Details() {
  const { width } = useAvailableSize();

  return <text>{`details ${width}`}</text>;
}

test("gives the top only the rows it has and the rest to the details", async () => {
  const screen = await render(
    <SplitPane>
      <NumberedRows count={2} />
      <Details />
    </SplitPane>,
    { width: 20, height: 10 },
  );

  const frame = await screen.waitForText("details");

  expect(frame.lines).toEqual(["row 1", "row 2", "─".repeat(20), "details 18"]);
});

test("caps the top at half the height when it has more rows", async () => {
  const screen = await render(
    <SplitPane>
      <NumberedRows count={50} />
      <Details />
    </SplitPane>,
    { width: 20, height: 10 },
  );

  const frame = await screen.waitForText("details");

  expect(frame.lines.indexOf("─".repeat(20))).toBe(5);
});

test("keeps the details in a tiny terminal", async () => {
  const screen = await render(
    <SplitPane>
      <NumberedRows count={50} />
      <Details />
    </SplitPane>,
    { width: 12, height: 4 },
  );

  const frame = await screen.waitForText("details");

  expect(frame.lines).toEqual(["row 1", "row 2", "─".repeat(12), "details 10"]);
});

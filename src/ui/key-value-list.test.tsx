import { expect, test } from "bun:test";

import { render } from "#testing/render.tsx";

import { KeyValueList } from "./key-value-list.tsx";

test("fits keys of wide characters in their column", async () => {
  const screen = await render(
    <box>
      <KeyValueList
        entries={[
          { key: "服务名", value: "value-a" },
          { key: "key-a", value: "value-b" },
        ]}
      />
    </box>,
    { width: 30, height: 4 },
  );

  const frame = await screen.waitForText("value-b");

  const rows = frame.text.split("\n").map((line) => line.trimEnd());

  expect(rows.slice(0, 2)).toEqual(["服务名  value-a", "key-a   value-b"]);
});

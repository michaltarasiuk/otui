import { expect, test } from "bun:test";

import { render } from "#testing/render.tsx";

import { AttributesSection, KeyValueList } from "./key-value-list.tsx";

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

test("lists the attributes under the section title", async () => {
  const screen = await render(
    <AttributesSection
      title="Attributes"
      entries={[
        { key: "key-a", value: "value-a" },
        { key: "key-bb", value: null },
      ]}
    />,
    { width: 30, height: 4 },
  );

  const frame = await screen.waitForText("value-a");

  expect(frame.lines).toEqual(["Attributes", "key-a value-a", "key-bb null"]);
});

test("leaves out a section without attributes", async () => {
  const screen = await render(
    <box>
      <AttributesSection title="Attributes" entries={[]} />
      <text>after</text>
    </box>,
    { width: 30, height: 4 },
  );

  const frame = await screen.waitForText("after");

  expect(frame.lines).toEqual(["after"]);
});

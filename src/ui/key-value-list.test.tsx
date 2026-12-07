import { expect, test } from "bun:test";

import { render } from "#testing/render.tsx";

import { AttributesSection } from "./key-value-list.tsx";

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

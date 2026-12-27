import { expect, test } from "bun:test";

import { render } from "#testing/render.tsx";

import { Header } from "./Header.tsx";
import { Text } from "./Text.tsx";

test("keeps a long title on one line above the meta line", async () => {
  const screen = await render(
    <box>
      <Header title="operation-a with a name that runs past the edge" subtitle="id-a">
        <Text>info-a</Text>
      </Header>
    </box>,
    { width: 30, height: 4 },
  );

  const frame = await screen.waitForText("info-a");

  expect(frame.lines[0]).toEndWith("id-a");
  expect(frame.lines[0]).toContain("...");
  expect(frame.lines[1]).toBe("info-a");
});

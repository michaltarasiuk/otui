import { expect, test } from "bun:test";

import { render } from "#testing/render.tsx";

import { PageBody } from "./page-body.tsx";

function Page() {
  return (
    <box flexGrow={1}>
      <PageBody>
        {Array.from({ length: 20 }, (_, index) => (
          <text key={index} flexShrink={0}>{`line ${index + 1}`}</text>
        ))}
      </PageBody>
      <text>hints</text>
    </box>
  );
}

test("clips a tall body above the footer", async () => {
  const screen = await render(<Page />, { width: 20, height: 5 });

  const frame = await screen.waitForText("hints");

  expect(frame.lines).toEqual(["line 1", "line 2", "line 3", "line 4", "hints"]);
});

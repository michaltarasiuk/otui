import { expect, test } from "bun:test";

import { render } from "#testing/render.tsx";

import { DetailsHeader, Fact, Id, Meta, Title } from "./details.tsx";

test("keeps a long title on one line above the meta line", async () => {
  const screen = await render(
    <box>
      <DetailsHeader>
        <Title>operation-a with a name that runs past the edge</Title>
        <Id>id-a</Id>
      </DetailsHeader>
      <Meta>
        <Fact>fact-a</Fact>
      </Meta>
    </box>,
    { width: 30, height: 4 },
  );

  const frame = await screen.waitForText("fact-a");

  expect(frame.lines[0]).toEndWith("id-a");
  expect(frame.lines[0]).toContain("...");
  expect(frame.lines[1]).toBe("fact-a");
});

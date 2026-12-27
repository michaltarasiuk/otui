import { expect, test } from "bun:test";

import { render } from "#testing/render.tsx";

import { DetailsHeader, InfoText, Subtitle, InfoRow, Title } from "./Details.tsx";

test("keeps a long title on one line above the meta line", async () => {
  const screen = await render(
    <box>
      <DetailsHeader>
        <Title>operation-a with a name that runs past the edge</Title>
        <Subtitle>id-a</Subtitle>
      </DetailsHeader>
      <InfoRow>
        <InfoText>info-a</InfoText>
      </InfoRow>
    </box>,
    { width: 30, height: 4 },
  );

  const frame = await screen.waitForText("info-a");

  expect(frame.lines[0]).toEndWith("id-a");
  expect(frame.lines[0]).toContain("...");
  expect(frame.lines[1]).toBe("info-a");
});

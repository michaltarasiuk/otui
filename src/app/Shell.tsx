import type { BoxRenderable } from "@opentui/core";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTraceMark } from "#traces/TraceMarkContext.tsx";
import { KeysScope } from "#ui/keys/Focus.tsx";
import { Footer, FooterContext } from "#ui/keys/Footer.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";
import { PauseKey } from "#ui/keys/PauseContext.tsx";
import { Region, RegionKeys } from "#ui/keys/Region.tsx";
import { useEditing } from "#ui/keys/useEditing.ts";
import { isDefined } from "#utils/isDefined.ts";

import { useAppKeymap } from "./AppKeymapContext.tsx";
import { Console } from "./Console.tsx";
import { HelpOverlay } from "./HelpOverlay.tsx";
import { PageOutlet } from "./PageOutlet.tsx";
import { useReceiver } from "./ReceiverContext.tsx";
import { ReceiverStatus } from "./ReceiverStatus.tsx";
import { useRouterStore } from "./router.tsx";
import { TabBar, TabKeys } from "./TabBar.tsx";
import { Header, Window } from "./Window.tsx";

export function Shell() {
  const queryClient = useQueryClient();
  const receiver = useReceiver();
  const { regions, help, openHelp } = useAppKeymap();
  const { unmark } = useTraceMark();
  const editing = useEditing();
  const router = useRouterStore();
  const { tab } = router.state;
  const [clears, setClears] = useState(0);
  const [footer, setFooter] = useState<BoxRenderable | null>(null);

  async function handleClear() {
    try {
      await receiver.clear();
    } catch (error) {
      console.error("Clearing telemetry failed", error);
      return;
    }
    router.reset();
    unmark();
    setClears((prevClears) => prevClears + 1);
    await queryClient.resetQueries();
  }

  const appKeys = (
    <>
      {!editing && (
        <>
          <Region regions={regions} name="tabs">
            <TabKeys active={tab} onSelect={(nextTab) => router.selectTab(nextTab)} />
          </Region>
          <PauseKey />
          <RegionKeys regions={regions}>next region</RegionKeys>
          <Key name="?" onPress={() => openHelp()}>
            help
          </Key>
        </>
      )}
      <Key name="ctrl+l" description="clear telemetry" onPress={() => handleClear()} />
    </>
  );

  return (
    <Window>
      <KeysScope enabled={!isDefined(help)}>
        <Header>
          <Region regions={regions} name="tabs">
            <TabBar active={tab} onSelect={(nextTab) => router.selectTab(nextTab)} />
          </Region>
          <ReceiverStatus />
        </Header>
        <Region key={clears} regions={regions} name="content">
          <FooterContext value={{ target: footer, appKeys, shown: true }}>
            <PageOutlet />
          </FooterContext>
        </Region>
      </KeysScope>
      <Footer ref={setFooter} />
      <HelpOverlay />
      <Console />
    </Window>
  );
}

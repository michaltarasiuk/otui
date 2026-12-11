import type { BoxRenderable } from "@opentui/core";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTraceMark } from "#traces/trace-mark.tsx";
import { KeysScope } from "#ui/keys/focus.tsx";
import { Footer, FooterContext } from "#ui/keys/footer.tsx";
import { Key } from "#ui/keys/key-hints.tsx";
import { PauseKey } from "#ui/keys/pause.tsx";
import { Region, RegionKeys } from "#ui/keys/region.tsx";
import { isDefined } from "#utils/is-defined.ts";

import { Console } from "./console.tsx";
import { HelpOverlay } from "./help-overlay.tsx";
import { useAppKeymap } from "./keymap-provider.tsx";
import { useNavigation } from "./navigation.tsx";
import { PageOutlet } from "./page-outlet.tsx";
import { useReceiver } from "./receiver-provider.tsx";
import { ReceiverStatus } from "./receiver-status.tsx";
import { TabBar, TabKeys } from "./tab-bar.tsx";
import { useEditing } from "./use-editing.ts";
import { Header, Window } from "./window.tsx";

export function Shell() {
  const queryClient = useQueryClient();
  const receiver = useReceiver();
  const { regions, help, openHelp } = useAppKeymap();
  const { tab, switchTab, restartTab } = useNavigation();
  const { mark } = useTraceMark();
  const editing = useEditing();
  const [clears, setClears] = useState(0);
  const [footer, setFooter] = useState<BoxRenderable | null>(null);

  async function clear() {
    try {
      await receiver.clear();
    } catch (error) {
      console.error("Clearing telemetry failed", error);
      return;
    }
    restartTab();
    mark(undefined);
    setClears((clears) => clears + 1);
    await queryClient.resetQueries();
  }

  const appKeys = (
    <>
      {!editing && (
        <>
          <Region regions={regions} name="tabs">
            <TabKeys active={tab} onSelect={(tab) => switchTab(tab)} />
          </Region>
          <PauseKey />
          <RegionKeys regions={regions}>next region</RegionKeys>
          <Key name="?" onPress={() => openHelp()}>
            help
          </Key>
        </>
      )}
      <Key name="ctrl+l" description="clear telemetry" onPress={() => clear()} />
    </>
  );

  return (
    <Window>
      <KeysScope enabled={!isDefined(help)}>
        <Header>
          <Region regions={regions} name="tabs">
            <TabBar active={tab} onSelect={(tab) => switchTab(tab)} />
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

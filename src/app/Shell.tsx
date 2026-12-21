import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTraceMark } from "#traces/TraceMarkContext.tsx";
import { KeysScope } from "#ui/keys/Focus.tsx";
import { AppKeysContext, Key } from "#ui/keys/KeyHints.tsx";
import { PauseKey } from "#ui/keys/PauseContext.tsx";
import { Region, RegionKeys } from "#ui/keys/Region.tsx";
import { RouterContext } from "#ui/router.tsx";
import { isDefined } from "#utils/isDefined.ts";

import { useAppKeymap } from "./AppKeymapContext.tsx";
import { ConsoleKey } from "./ConsoleKey.tsx";
import { HelpOverlay } from "./HelpOverlay.tsx";
import { PageOutlet } from "./PageOutlet.tsx";
import { useReceiver } from "./ReceiverContext.tsx";
import { ReceiverStatus } from "./ReceiverStatus.tsx";
import { useAppRouter } from "./router.ts";
import { TabBar, TabKeys } from "./TabBar.tsx";
import { Header, Window } from "./Window.tsx";

export function Shell() {
  const queryClient = useQueryClient();
  const receiver = useReceiver();
  const { regions, help, openHelp } = useAppKeymap();
  const { unmark } = useTraceMark();
  const { state, router, selectTab, reset } = useAppRouter();
  const { tab } = state;
  const [clearCount, setClearCount] = useState(0);

  async function clearTelemetry() {
    try {
      await receiver.clear();
    } catch (error) {
      console.error("Failed to clear telemetry", error);
      return;
    }
    reset();
    unmark();
    setClearCount((old) => old + 1);
    await queryClient.resetQueries();
  }

  const appKeys = (
    <>
      <Region regions={regions} name="tabs">
        <TabKeys active={tab} onSelect={(nextTab) => selectTab(nextTab)} />
      </Region>
      <PauseKey />
      <RegionKeys regions={regions}>next region</RegionKeys>
      <Key name="?" onPress={() => openHelp()}>
        help
      </Key>
      <Key
        name="ctrl+l"
        whileEditing
        description="clear telemetry"
        onPress={() => clearTelemetry()}
      />
    </>
  );

  return (
    <Window>
      <KeysScope enabled={!isDefined(help)}>
        <Header>
          <Region regions={regions} name="tabs">
            <TabBar active={tab} onSelect={(nextTab) => selectTab(nextTab)} />
          </Region>
          <ReceiverStatus />
        </Header>
        <Region key={clearCount} regions={regions} name="content">
          <AppKeysContext value={appKeys}>
            <RouterContext value={router}>
              <PageOutlet state={state} />
            </RouterContext>
          </AppKeysContext>
        </Region>
      </KeysScope>
      <HelpOverlay />
      <ConsoleKey />
    </Window>
  );
}

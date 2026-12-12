import type { BoxRenderable } from "@opentui/core";
import { useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useReducer, useState } from "react";

import { useTraceMark } from "#traces/TraceMarkContext.tsx";
import { KeysScope } from "#ui/keys/Focus.tsx";
import { Footer, FooterContext } from "#ui/keys/Footer.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";
import { PauseKey } from "#ui/keys/PauseContext.tsx";
import { Region, RegionKeys } from "#ui/keys/Region.tsx";
import { isDefined } from "#utils/isDefined.ts";

import { useAppKeymap } from "./AppKeymapContext.tsx";
import { Console } from "./Console.tsx";
import { HelpOverlay } from "./HelpOverlay.tsx";
import { INITIAL_NAVIGATION_STATE, reduceNavigationState } from "./navigation.ts";
import { PageOutlet } from "./PageOutlet.tsx";
import { useReceiver } from "./ReceiverContext.tsx";
import { ReceiverStatus } from "./ReceiverStatus.tsx";
import { TabBar, TabKeys } from "./TabBar.tsx";
import { useEditing } from "./useEditing.ts";
import { Header, Window } from "./Window.tsx";

export function Shell() {
  const queryClient = useQueryClient();
  const receiver = useReceiver();
  const { regions, help, openHelp } = useAppKeymap();
  const { mark } = useTraceMark();
  const editing = useEditing();
  const [navigation, dispatch] = useReducer(reduceNavigationState, INITIAL_NAVIGATION_STATE);
  const deferredNavigation = useDeferredValue(navigation);
  const [clears, setClears] = useState(0);
  const [footer, setFooter] = useState<BoxRenderable | null>(null);

  async function handleClear() {
    try {
      await receiver.clear();
    } catch (error) {
      console.error("Clearing telemetry failed", error);
      return;
    }
    dispatch({ type: "RESET" });
    mark(undefined);
    setClears((prevClears) => prevClears + 1);
    await queryClient.resetQueries();
  }

  const appKeys = (
    <>
      {!editing && (
        <>
          <Region regions={regions} name="tabs">
            <TabKeys
              active={navigation.tab}
              onSelect={(tab) => dispatch({ type: "SELECT_TAB", payload: tab })}
            />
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
            <TabBar
              active={navigation.tab}
              onSelect={(tab) => dispatch({ type: "SELECT_TAB", payload: tab })}
            />
          </Region>
          <ReceiverStatus />
        </Header>
        <Region key={clears} regions={regions} name="content">
          <FooterContext value={{ target: footer, appKeys, shown: true }}>
            <PageOutlet navigation={deferredNavigation} dispatch={dispatch} />
          </FooterContext>
        </Region>
      </KeysScope>
      <Footer ref={setFooter} />
      <HelpOverlay />
      <Console />
    </Window>
  );
}

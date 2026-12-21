import { useKeymap } from "@opentui/keymap/react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTraceMark } from "#traces/TraceMarkContext.tsx";
import { FocusScope } from "#ui/keys/Focus.tsx";
import { AppKeysContext, Key } from "#ui/keys/KeyHints.tsx";
import { PauseKey } from "#ui/keys/PauseContext.tsx";
import { RouterContext } from "#ui/router.tsx";
import { isDefined } from "#utils/isDefined.ts";

import { ConsoleKey } from "./ConsoleKey.tsx";
import { activeHelp, type HelpEntry, HelpOverlay } from "./HelpOverlay.tsx";
import { PageOutlet } from "./PageOutlet.tsx";
import { useReceiver } from "./ReceiverContext.tsx";
import { ReceiverStatus } from "./ReceiverStatus.tsx";
import { type AppRegion, RegionKeys } from "./RegionKeys.tsx";
import { useAppRouter } from "./router.ts";
import { TabBar, TabKeys } from "./TabBar.tsx";

export function Shell() {
  const queryClient = useQueryClient();
  const receiver = useReceiver();
  const keymap = useKeymap();
  const { unmark } = useTraceMark();
  const { state, router, selectTab, reset } = useAppRouter();
  const { tab } = state;
  const [region, setRegion] = useState<AppRegion>("tabs");
  const [help, setHelp] = useState<HelpEntry[]>();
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
      {region === "tabs" && <TabKeys active={tab} onSelect={(next) => selectTab(next)} />}
      <PauseKey />
      <RegionKeys region={region} onChange={(next) => setRegion(next)} />
      <Key name="?" global onPress={() => setHelp(activeHelp(keymap))}>
        help
      </Key>
      <Key
        name="ctrl+l"
        global
        whileEditing
        description="clear telemetry"
        onPress={() => clearTelemetry()}
      />
    </>
  );

  return (
    <box flexGrow={1}>
      <FocusScope enabled={!isDefined(help)}>
        <box height={1} flexDirection="row" justifyContent="space-between" gap={2} paddingRight={1}>
          <TabBar
            active={tab}
            focused={region === "tabs"}
            onSelect={(next) => {
              setRegion("tabs");
              selectTab(next);
            }}
          />
          <ReceiverStatus />
        </box>
        <FocusScope key={clearCount} focused={region === "page"} onFocus={() => setRegion("page")}>
          <AppKeysContext value={appKeys}>
            <RouterContext value={router}>
              <PageOutlet state={state} />
            </RouterContext>
          </AppKeysContext>
        </FocusScope>
      </FocusScope>
      {isDefined(help) && <HelpOverlay entries={help} onClose={() => setHelp(undefined)} />}
      <ConsoleKey />
    </box>
  );
}

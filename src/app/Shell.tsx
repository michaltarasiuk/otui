import { useKeymap } from "@opentui/keymap/react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTraceMark } from "#traces/TraceMarkContext.tsx";
import { AvailableSizeContext, useTerminalSize } from "#ui/AvailableSizeContext.tsx";
import { FocusScope } from "#ui/keys/Focus.tsx";
import { AppKeysContext, Key } from "#ui/keys/KeyHints.tsx";
import { PauseKey } from "#ui/keys/PauseKey.tsx";
import { PAGE_PADDING_RIGHT } from "#ui/PaddedBox.tsx";
import { RouterContext } from "#ui/router.tsx";
import { isDefined } from "#utils/isDefined.ts";

import { ConsoleKey } from "./ConsoleKey.tsx";
import { getHelpEntries, type HelpEntry, HelpDialog } from "./HelpDialog.tsx";
import { PageOutlet } from "./PageOutlet.tsx";
import { type AppRegion, RegionKeys } from "./RegionKeys.tsx";
import { useAppRouter } from "./router.ts";
import { TabBar, TabKeys, TABS_WIDTH } from "./TabBar.tsx";

const TAB_BAR_HEIGHT = 1;
const STATUS_GAP = 2;

interface ShellProps {
  status: React.ReactNode;
  onClear: () => Promise<void>;
}

export function Shell({ status, onClear }: ShellProps) {
  const queryClient = useQueryClient();
  const keymap = useKeymap();
  const { width, height } = useTerminalSize();
  const { unmark } = useTraceMark();
  const appRouter = useAppRouter();
  const { state, router } = appRouter;
  const { tab } = state;
  const [region, setRegion] = useState<AppRegion>("tabs");
  const [helpEntries, setHelpEntries] = useState<HelpEntry[]>();
  const [clearCount, setClearCount] = useState(0);

  async function clearTelemetry() {
    try {
      await onClear();
    } catch (error) {
      console.error("Failed to clear telemetry", error);
      return;
    }
    appRouter.reset();
    unmark();
    setClearCount((cc) => cc + 1);
    await queryClient.resetQueries();
  }

  const appKeys = (
    <>
      {region === "tabs" && <TabKeys active={tab} onSelect={(next) => appRouter.selectTab(next)} />}
      <PauseKey />
      <RegionKeys region={region} onChange={(next) => setRegion(next)} />
      <Key name="?" global onPress={() => setHelpEntries(getHelpEntries(keymap))}>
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
      <FocusScope enabled={!isDefined(helpEntries)}>
        <box
          height={TAB_BAR_HEIGHT}
          flexDirection="row"
          justifyContent="space-between"
          gap={STATUS_GAP}
          paddingRight={PAGE_PADDING_RIGHT}
        >
          <TabBar
            active={tab}
            focused={region === "tabs"}
            onSelect={(next) => {
              setRegion("tabs");
              appRouter.selectTab(next);
            }}
          />
          <AvailableSizeContext
            value={{ width: width - TABS_WIDTH - STATUS_GAP - PAGE_PADDING_RIGHT }}
          >
            {status}
          </AvailableSizeContext>
        </box>
        <FocusScope key={clearCount} focused={region === "page"} onFocus={() => setRegion("page")}>
          <AppKeysContext value={appKeys}>
            <RouterContext value={router}>
              <AvailableSizeContext value={{ width, height: height - TAB_BAR_HEIGHT }}>
                <PageOutlet state={state} />
              </AvailableSizeContext>
            </RouterContext>
          </AppKeysContext>
        </FocusScope>
      </FocusScope>
      {isDefined(helpEntries) && (
        <HelpDialog entries={helpEntries} onClose={() => setHelpEntries(undefined)} />
      )}
      <ConsoleKey />
    </box>
  );
}

import { MouseButton, type TabSelectOption, type TabSelectRenderable } from "@opentui/core";
import { useEffect, useRef } from "react";

import { Key } from "#ui/keys/KeyHints.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { Tab } from "./router.ts";

const TAB_WIDTH = 10;

interface TabOption extends TabSelectOption {
  value: Tab;
}

export const TABS = [
  { name: "Traces", description: "", value: "traces" },
  { name: "Metrics", description: "", value: "metrics" },
  { name: "Logs", description: "", value: "logs" },
] as const satisfies TabOption[];

export const TABS_WIDTH = TABS.length * TAB_WIDTH;

function getTabIndex(tab: Tab) {
  return TABS.findIndex(({ value }) => value === tab);
}

function selectTabAt(index: number, onSelect: (tab: Tab) => void) {
  const tab = TABS[index];
  if (isDefined(tab)) {
    onSelect(tab.value);
  }
}

interface TabBarProps {
  active: Tab;
  focused: boolean;
  onSelect: (tab: Tab) => void;
}

export function TabBar({ active, focused, onSelect }: TabBarProps) {
  const tabsRef = useRef<TabSelectRenderable>(null);

  const index = getTabIndex(active);

  useEffect(() => {
    tabsRef.current?.setSelectedIndex(index);
  }, [index]);

  return (
    <tab-select
      ref={tabsRef}
      focused={false}
      options={TABS}
      tabWidth={TAB_WIDTH}
      width={TABS_WIDTH}
      flexShrink={0}
      textColor={THEME.textMuted}
      selectedTextColor={focused ? THEME.textSelected : THEME.text}
      selectedBackgroundColor={focused ? THEME.backgroundSelected : THEME.background}
      showDescription={false}
      showUnderline={false}
      onMouseDown={(e) => {
        if (e.button === MouseButton.LEFT) {
          selectTabAt(Math.floor((e.x - e.currentTarget!.x) / TAB_WIDTH), onSelect);
        }
      }}
    />
  );
}

interface TabKeysProps {
  active: Tab;
  onSelect: (tab: Tab) => void;
}

export function TabKeys({ active, onSelect }: TabKeysProps) {
  const index = getTabIndex(active);

  return (
    <>
      <Key name="right" global onPress={() => selectTabAt(index + 1, onSelect)}>
        next tab
      </Key>
      <Key name="left" global onPress={() => selectTabAt(index - 1, onSelect)}>
        previous tab
      </Key>
    </>
  );
}

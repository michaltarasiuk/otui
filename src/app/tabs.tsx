import { MouseButton, type TabSelectOption, type TabSelectRenderable } from "@opentui/core";
import { useEffect, useRef } from "react";

import { useFocus } from "#ui/keys/focus.tsx";
import { Key } from "#ui/keys/key-hints.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/is-defined.ts";

import type { Tab } from "./use-navigation.ts";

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

function tabIndex(tab: Tab) {
  return TABS.findIndex(({ value }) => value === tab);
}

function selectAt(index: number, onSelect: (tab: Tab) => void) {
  const tab = TABS[index];
  if (isDefined(tab)) {
    onSelect(tab.value);
  }
}

interface TabsProps {
  current: Tab;
  onSelect: (tab: Tab) => void;
}

export function Tabs({ current, onSelect }: TabsProps) {
  const { focused, requestFocus } = useFocus();
  const tabsRef = useRef<TabSelectRenderable>(null);

  const index = tabIndex(current);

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
      onMouseDown={(event) => {
        if (event.button === MouseButton.LEFT) {
          requestFocus();
          selectAt(Math.floor((event.x - event.currentTarget!.x) / TAB_WIDTH), onSelect);
        }
      }}
    />
  );
}

interface TabKeysProps {
  current: Tab;
  onSelect: (tab: Tab) => void;
}

export function TabKeys({ current, onSelect }: TabKeysProps) {
  const index = tabIndex(current);

  return (
    <>
      <Key name="right" onPress={() => selectAt(index + 1, onSelect)}>
        next tab
      </Key>
      <Key name="left" onPress={() => selectAt(index - 1, onSelect)}>
        previous tab
      </Key>
    </>
  );
}

import { MouseButton } from "@opentui/core";

import { Key } from "#ui/keys/KeyHints.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";

import type { Tab } from "./router.ts";

const TAB_PADDING = 1;

interface TabOption {
  name: string;
  value: Tab;
}

export const TABS = [
  { name: "Traces", value: "traces" },
  { name: "Metrics", value: "metrics" },
  { name: "Logs", value: "logs" },
] as const satisfies TabOption[];

export const TABS_WIDTH = TABS.reduce((acc, { name }) => acc + name.length + TAB_PADDING * 2, 0);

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
  const selectedColor = focused ? THEME.textSelected : THEME.text;

  return (
    <box flexDirection="row" flexShrink={0}>
      {TABS.map(({ name, value }) => (
        <box
          key={value}
          paddingX={TAB_PADDING}
          backgroundColor={focused && value === active ? THEME.backgroundSelected : undefined}
          onMouseDown={(e) => {
            if (e.button === MouseButton.LEFT) {
              onSelect(value);
            }
          }}
        >
          <text fg={value === active ? selectedColor : THEME.textMuted} selectable={false}>
            {name}
          </text>
        </box>
      ))}
    </box>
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

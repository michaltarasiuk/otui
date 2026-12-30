import { useKeymap } from "@opentui/keymap/react";
import { createContext, use, useEffect, useEffectEvent, useId } from "react";

import { PaddedBox } from "#ui/PaddedBox.tsx";
import { THEME } from "#ui/theme.ts";
import { isDefined } from "#utils/isDefined.ts";

import { useFocus } from "./Focus.tsx";

export const AppKeysContext = createContext<React.ReactNode>(undefined);

interface KeyHintsProps {
  children?: React.ReactNode;
}

export function KeyHints({ children }: KeyHintsProps) {
  return (
    <PaddedBox
      height={1}
      flexShrink={0}
      flexDirection="row"
      flexWrap="wrap"
      columnGap={2}
      overflow="hidden"
    >
      {children}
      {use(AppKeysContext)}
    </PaddedBox>
  );
}

interface KeyProps {
  name: string;
  alias?: string;
  description?: string;
  whileEditing?: boolean;
  global?: boolean;
  onPress: () => void | Promise<void>;
  children?: string;
}

export function Key({
  name,
  alias,
  description,
  whileEditing = false,
  global = false,
  onPress,
  children,
}: KeyProps) {
  const keymap = useKeymap();
  const { focused, editing, enabled } = useFocus();
  const id = useId();
  const onRun = useEffectEvent(() => onPress());

  const isVisible = (global || focused) && (whileEditing || !editing);
  const isBound = isVisible && enabled;
  const desc = description ?? children;

  useEffect(() => {
    if (!isBound) {
      return;
    }
    return keymap.registerLayer({
      commands: [
        {
          name: id,
          ...(isDefined(desc) ? { desc } : {}),
          run() {
            return onRun();
          },
        },
      ],
      bindings: [{ key: name, cmd: id }, ...(isDefined(alias) ? [{ key: alias, cmd: id }] : [])],
    });
  }, [keymap, isBound, id, desc, name, alias]);

  if (!isVisible || !isDefined(children)) {
    return null;
  }

  return (
    <text fg={THEME.textMuted} wrapMode="none" flexShrink={0}>
      <span fg={THEME.text}>{name}</span> {children}
    </text>
  );
}

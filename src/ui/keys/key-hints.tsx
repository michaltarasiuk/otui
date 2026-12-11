import { useBindings } from "@opentui/keymap/react";
import { createPortal } from "@opentui/react";
import { type SetStateAction, use, useEffectEvent, useId } from "react";

import type { Selection } from "#ui/table/use-selection.ts";
import { THEME } from "#ui/theme.ts";
import { cycle, type Step } from "#utils/cycle.ts";
import { isDefined } from "#utils/is-defined.ts";
import type { Sort } from "#utils/sort.ts";

import { FocusRoot, useFocus } from "./focus.tsx";
import { FooterContext } from "./footer.tsx";

interface KeyHintsProps {
  children?: React.ReactNode;
}

export function KeyHints({ children }: KeyHintsProps) {
  const { target, appKeys, shown } = use(FooterContext);

  if (!shown || !isDefined(target)) {
    return null;
  }

  return createPortal(
    <>
      {children}
      <FocusRoot>{appKeys}</FocusRoot>
    </>,
    target,
    null,
  ) as unknown as React.ReactNode;
}

interface KeyProps {
  name: string;
  priority?: number;
  description?: string;
  onPress: () => void | Promise<void>;
  children?: string;
}

export function Key({ name, priority = 0, description, onPress, children }: KeyProps) {
  const { focused, keysEnabled } = useFocus();
  const command = useId();
  const press = useEffectEvent(() => onPress());

  const desc = description ?? children;

  useBindings(
    () => ({
      enabled: focused && keysEnabled,
      priority,
      commands: [{ name: command, ...(isDefined(desc) ? { desc } : {}), run: () => press() }],
      bindings: [{ key: name, cmd: command }],
    }),
    [focused, keysEnabled, priority, command, desc, name],
  );

  if (!focused || !isDefined(children)) {
    return null;
  }

  return (
    <text fg={THEME.textMuted} wrapMode="none" flexShrink={0}>
      <span fg={THEME.text}>{name}</span> {children}
    </text>
  );
}

interface StepKeysProps {
  forward: string;
  backward: string;
  priority?: number;
  forwardDescription?: string;
  backwardDescription: string;
  onStep: (step: Step) => void;
  children?: string;
}

export function StepKeys({
  forward,
  backward,
  priority,
  forwardDescription,
  backwardDescription,
  onStep,
  children,
}: StepKeysProps) {
  return (
    <>
      <Key
        name={forward}
        priority={priority}
        description={forwardDescription}
        onPress={() => onStep(1)}
      >
        {children}
      </Key>
      <Key
        name={backward}
        priority={priority}
        description={backwardDescription}
        onPress={() => onStep(-1)}
      />
    </>
  );
}

interface ListKeysProps<T> {
  selection: Selection<T>;
  forwardDescription: string;
  backwardDescription: string;
}

export function ListKeys<T>({
  selection,
  forwardDescription,
  backwardDescription,
}: ListKeysProps<T>) {
  return (
    <>
      <Key name="down" description={forwardDescription} onPress={() => selection.move(1)} />
      <Key name="up" description={backwardDescription} onPress={() => selection.move(-1)} />
      <Key name="j" description={forwardDescription} onPress={() => selection.move(1)} />
      <Key name="k" description={backwardDescription} onPress={() => selection.move(-1)} />
    </>
  );
}

interface SortKeysProps<C> {
  columns: readonly [C, ...C[]];
  ascending?: readonly NoInfer<C>[];
  onChange: (action: SetStateAction<Sort<C>>) => void;
}

export function SortKeys<C>({ columns, ascending = [], onChange }: SortKeysProps<C>) {
  function sortBy(column: C) {
    return { column, descending: !ascending.includes(column) };
  }

  return (
    <>
      <Key name="o" onPress={() => onChange(({ column }) => sortBy(cycle(columns, column, 1)))}>
        sort
      </Key>
      <Key
        name="shift+o"
        onPress={() => onChange((sort) => ({ ...sort, descending: !sort.descending }))}
      >
        reverse
      </Key>
    </>
  );
}

interface ErrorKeysProps<T> {
  selection: Selection<T>;
  isError: (item: T) => boolean;
}

export function ErrorKeys<T>({ selection, isError }: ErrorKeysProps<T>) {
  if (!selection.items.some((item) => isError(item))) {
    return null;
  }

  return (
    <StepKeys
      forward="e"
      backward="shift+e"
      backwardDescription="previous error"
      onStep={(step) => selection.jump(step, (item) => isError(item))}
    >
      next error
    </StepKeys>
  );
}

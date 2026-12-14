import { useBindings } from "@opentui/keymap/react";
import { createPortal } from "@opentui/react";
import { type SetStateAction, use, useEffectEvent, useId } from "react";

import type { Selection } from "#ui/table/useSelection.ts";
import { THEME } from "#ui/theme.ts";
import { cycle, type Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";
import type { Sort } from "#utils/sort.ts";

import { FocusRoot, useFocus } from "./Focus.tsx";
import { FooterContext } from "./Footer.tsx";
import { useIsEditing } from "./useIsEditing.ts";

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
  whileEditing?: boolean;
  onPress: () => void | Promise<void>;
  children?: string;
}

export function Key({
  name,
  priority = 0,
  description,
  whileEditing = false,
  onPress,
  children,
}: KeyProps) {
  const { focused, keysEnabled } = useFocus();
  const isEditing = useIsEditing();
  const command = useId();
  const onRun = useEffectEvent(() => onPress());

  const isShown = focused && (whileEditing || !isEditing);
  const enabled = isShown && keysEnabled;
  const desc = description ?? children;

  useBindings(
    () => ({
      enabled,
      priority,
      commands: [{ name: command, ...(isDefined(desc) ? { desc } : {}), run: () => onRun() }],
      bindings: [{ key: name, cmd: command }],
    }),
    [enabled, priority, command, desc, name],
  );

  if (!isShown || !isDefined(children)) {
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
      <StepKeys
        forward="down"
        backward="up"
        forwardDescription={forwardDescription}
        backwardDescription={backwardDescription}
        onStep={(step) => selection.move(step)}
      />
      <StepKeys
        forward="j"
        backward="k"
        forwardDescription={forwardDescription}
        backwardDescription={backwardDescription}
        onStep={(step) => selection.move(step)}
      />
    </>
  );
}

function sortBy<C>(column: C, ascending: readonly C[]) {
  return { column, descending: !ascending.includes(column) };
}

interface SortKeysProps<C> {
  columns: readonly [C, ...C[]];
  ascending?: readonly NoInfer<C>[];
  onChange: (action: SetStateAction<Sort<C>>) => void;
}

export function SortKeys<C>({ columns, ascending = [], onChange }: SortKeysProps<C>) {
  return (
    <>
      <Key
        name="o"
        onPress={() => onChange(({ column }) => sortBy(cycle(columns, column, 1), ascending))}
      >
        sort
      </Key>
      <Key
        name="shift+o"
        onPress={() => onChange((prevSort) => ({ ...prevSort, descending: !prevSort.descending }))}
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

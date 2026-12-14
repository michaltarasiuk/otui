import { useBindings } from "@opentui/keymap/react";
import { createContext, type SetStateAction, use, useEffectEvent, useId } from "react";

import type { Table } from "#ui/table/useTable.ts";
import { THEME } from "#ui/theme.ts";
import { cycle, type Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";
import type { Sort } from "#utils/sort.ts";

import { FocusRoot, useFocus } from "./Focus.tsx";
import { useIsEditing } from "./useIsEditing.ts";

export const KEY_HINTS_HEIGHT = 1;

export const AppKeysContext = createContext<React.ReactNode>(undefined);

interface KeyHintsProps {
  children?: React.ReactNode;
}

export function KeyHints({ children }: KeyHintsProps) {
  return (
    <box
      height={KEY_HINTS_HEIGHT}
      flexShrink={0}
      flexDirection="row"
      gap={2}
      paddingX={1}
      overflow="hidden"
    >
      {children}
      <FocusRoot>{use(AppKeysContext)}</FocusRoot>
    </box>
  );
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
  table: Table<T>;
  forwardDescription: string;
  backwardDescription: string;
}

export function ListKeys<T>({ table, forwardDescription, backwardDescription }: ListKeysProps<T>) {
  return (
    <>
      <StepKeys
        forward="down"
        backward="up"
        forwardDescription={forwardDescription}
        backwardDescription={backwardDescription}
        onStep={(step) => table.selectRelativeRow(step)}
      />
      <StepKeys
        forward="j"
        backward="k"
        forwardDescription={forwardDescription}
        backwardDescription={backwardDescription}
        onStep={(step) => table.selectRelativeRow(step)}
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
        onPress={() => onChange((old) => ({ ...old, descending: !old.descending }))}
      >
        reverse
      </Key>
    </>
  );
}

interface ErrorKeysProps<T> {
  table: Table<T>;
  isError: (item: T) => boolean;
}

export function ErrorKeys<T>({ table, isError }: ErrorKeysProps<T>) {
  if (!table.rows.some((row) => isError(row.item))) {
    return null;
  }

  return (
    <StepKeys
      forward="e"
      backward="shift+e"
      backwardDescription="previous error"
      onStep={(step) => table.selectMatchingRow(step, (item) => isError(item))}
    >
      next error
    </StepKeys>
  );
}

import { createContext, use, useState } from "react";

import type { Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";

import { FocusScope } from "./Focus.tsx";

export interface Regions<T> {
  active: T;
  focus(name: T): void;
  enter(step: Step): void;
  move(step: Step): boolean;
}

export const RegionsContext = createContext<Regions<string> | undefined>(undefined);

export function useRegions<const T extends string>(names: readonly [T, ...T[]]): Regions<T> {
  const [name, setName] = useState(names[0]);
  const active = names.includes(name) ? name : names[0];

  return {
    active,
    focus: setName,
    enter: (step) => setName(step > 0 ? names[0] : (names.at(-1) ?? names[0])),
    move: (step) => {
      const next = names[names.indexOf(active) + step];
      if (isDefined(next)) {
        setName(next);
      }
      return isDefined(next);
    },
  };
}

interface RegionProps {
  name: string;
  children: React.ReactNode;
}

export function Region({ name, children }: RegionProps) {
  const regions = use(RegionsContext);
  if (!isDefined(regions)) {
    throw new Error("Region must be used within a RegionsContext");
  }

  return (
    <FocusScope focused={regions.active === name} onFocus={() => regions.focus(name)}>
      {children}
    </FocusScope>
  );
}

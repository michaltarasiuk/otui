import { createContext, use, useState } from "react";

import { isDefined } from "#utils/isDefined.ts";
import { type Direction, getLast } from "#utils/list.ts";

import { FocusScope } from "./Focus.tsx";

export interface Regions<T> {
  active: T;
  focus(name: T): void;
  enter(direction: Direction): void;
  move(direction: Direction): boolean;
}

export const RegionsContext = createContext<Regions<string> | undefined>(undefined);

export function useRegions<const T extends string>(names: readonly [T, ...T[]]): Regions<T> {
  const [name, setName] = useState(names[0]);
  const active = names.includes(name) ? name : names[0];

  return {
    active,
    focus(name) {
      setName(name);
    },
    enter(direction) {
      setName(direction === 1 ? names[0] : getLast(names));
    },
    move(direction) {
      const next = names[names.indexOf(active) + direction];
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
    throw new Error("Region must be used within a RegionsContext provider");
  }

  return (
    <FocusScope focused={regions.active === name} onFocus={() => regions.focus(name)}>
      {children}
    </FocusScope>
  );
}

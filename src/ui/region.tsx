import { createContext, use, useState } from "react";

import { cycle, type Step } from "#utils/cycle.ts";
import { isDefined } from "#utils/is-defined.ts";

import { FocusScope } from "./focus.tsx";
import { StepKeys } from "./key-hints.tsx";

interface Enclosing {
  depth: number;
  stepOut?: (step: Step) => void;
}

const EnclosingContext = createContext<Enclosing>({ depth: 0 });

export interface Regions<T> {
  active: T;
  depth: number;
  focus: (name: T) => void;
  step: (step: Step) => void;
}

export function useRegions<const T>(names: readonly [T, ...T[]]): Regions<T> {
  const { depth, stepOut } = use(EnclosingContext);
  const [active, setActive] = useState(names[0]);

  if (!names.includes(active)) {
    setActive(names[0]);
  }

  function focus(name: T) {
    setActive(name);
  }

  function step(step: Step) {
    const leaving = !isDefined(names[names.indexOf(active) + step]);
    if (leaving && isDefined(stepOut)) {
      setActive(names[0]);
      stepOut(step);
    } else {
      setActive(cycle(names, active, step));
    }
  }

  return { active, depth, focus, step };
}

interface RegionProps<T> {
  regions: Regions<T>;
  name: NoInfer<T>;
  children: React.ReactNode;
}

export function Region<T>({ regions, name, children }: RegionProps<T>) {
  return (
    <EnclosingContext value={{ depth: regions.depth + 1, stepOut: regions.step }}>
      <FocusScope focused={regions.active === name} onFocusRequest={() => regions.focus(name)}>
        {children}
      </FocusScope>
    </EnclosingContext>
  );
}

interface RegionKeysProps<T> {
  regions: Regions<T>;
  children?: string;
}

export function RegionKeys<T>({ regions, children }: RegionKeysProps<T>) {
  return (
    <StepKeys
      forward="tab"
      backward="shift+tab"
      priority={regions.depth}
      forwardDescription="next region"
      backwardDescription="previous region"
      onStep={(step) => regions.step(step)}
    >
      {children}
    </StepKeys>
  );
}

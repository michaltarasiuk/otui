import { createContext, use, useState } from "react";

import { cycle, type Step } from "#utils/collection.ts";
import { isDefined } from "#utils/isDefined.ts";

import { FocusScope } from "./Focus.tsx";
import { StepKeys } from "./KeyHints.tsx";

interface ParentRegion {
  depth: number;
  stepOut?: (step: Step) => void;
}

const ParentRegionContext = createContext<ParentRegion>({ depth: 0 });

export interface Regions<T> {
  active: T;
  depth: number;
  focus: (name: T) => void;
  step: (step: Step) => void;
}

export function useRegions<const T>(names: readonly [T, ...T[]]): Regions<T> {
  const { depth, stepOut } = use(ParentRegionContext);
  const [active, setActive] = useState(names[0]);

  if (!names.includes(active)) {
    setActive(names[0]);
  }

  function focus(name: T) {
    setActive(name);
  }

  function step(step: Step) {
    const isLeaving = !isDefined(names[names.indexOf(active) + step]);
    if (isLeaving && isDefined(stepOut)) {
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
    <ParentRegionContext value={{ depth: regions.depth + 1, stepOut: regions.step }}>
      <FocusScope focused={regions.active === name} onFocusRequest={() => regions.focus(name)}>
        {children}
      </FocusScope>
    </ParentRegionContext>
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

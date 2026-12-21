import { use } from "react";

import { Key } from "#ui/keys/KeyHints.tsx";
import { RegionsContext } from "#ui/keys/Region.tsx";
import type { Step } from "#utils/collection.ts";

export type AppRegion = "tabs" | "page";

interface RegionKeysProps {
  region: AppRegion;
  onChange: (region: AppRegion) => void;
}

export function RegionKeys({ region, onChange }: RegionKeysProps) {
  const regions = use(RegionsContext);

  function move(step: Step) {
    if (region === "tabs") {
      onChange("page");
      regions?.enter(step);
    } else if (regions?.move(step) !== true) {
      onChange("tabs");
    }
  }

  return (
    <>
      <Key name="tab" global onPress={() => move(1)}>
        next region
      </Key>
      <Key name="shift+tab" global description="previous region" onPress={() => move(-1)} />
    </>
  );
}

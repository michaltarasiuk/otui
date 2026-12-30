import { createContext, use } from "react";

import { isDefined } from "#utils/isDefined.ts";

import { Key } from "./KeyHints.tsx";

export const BackContext = createContext<(() => void) | undefined>(undefined);

export function useCanGoBack() {
  return isDefined(use(BackContext));
}

export function BackKey() {
  const onBack = use(BackContext);

  return (
    isDefined(onBack) && (
      <Key name="escape" onPress={() => onBack()}>
        back
      </Key>
    )
  );
}

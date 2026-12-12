import { useTerminalDimensions } from "@opentui/react";
import { createContext, use } from "react";

import { isDefined } from "#utils/isDefined.ts";

export interface Size {
  width: number;
  height?: number;
}

const TerminalSizeContext = createContext<Required<Size> | undefined>(undefined);

export const AvailableSizeContext = createContext<Size | undefined>(undefined);

interface TerminalSizeContextControllerProps {
  children: React.ReactNode;
}

export function TerminalSizeContextController({ children }: TerminalSizeContextControllerProps) {
  return <TerminalSizeContext value={useTerminalDimensions()}>{children}</TerminalSizeContext>;
}

export function useTerminalSize() {
  const size = use(TerminalSizeContext);
  if (!isDefined(size)) {
    throw new Error("useTerminalSize must be used inside a TerminalSizeContextController");
  }
  return size;
}

export function useAvailableSize(): Size {
  const terminalSize = useTerminalSize();
  return use(AvailableSizeContext) ?? terminalSize;
}

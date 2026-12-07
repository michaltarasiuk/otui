import { useTerminalDimensions } from "@opentui/react";
import { createContext, use } from "react";

import { isDefined } from "#utils/is-defined.ts";

export interface Size {
  width: number;
  height?: number;
}

const TerminalSizeContext = createContext<Required<Size> | undefined>(undefined);

const AvailableSizeContext = createContext<Size | undefined>(undefined);

interface TerminalSizeProviderProps {
  children: React.ReactNode;
}

export function TerminalSizeProvider({ children }: TerminalSizeProviderProps) {
  return <TerminalSizeContext value={useTerminalDimensions()}>{children}</TerminalSizeContext>;
}

export function useTerminalSize() {
  const size = use(TerminalSizeContext);
  if (!isDefined(size)) {
    throw new Error("useTerminalSize must be used inside a TerminalSizeProvider");
  }
  return size;
}

interface AvailableSizeProviderProps {
  value: Size;
  children: React.ReactNode;
}

export function AvailableSizeProvider({ value, children }: AvailableSizeProviderProps) {
  return <AvailableSizeContext value={value}>{children}</AvailableSizeContext>;
}

export function useAvailableSize(): Size {
  const terminal = useTerminalSize();
  return use(AvailableSizeContext) ?? terminal;
}

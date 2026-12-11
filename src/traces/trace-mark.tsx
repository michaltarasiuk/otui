import { createContext, use, useState } from "react";

import { isDefined } from "#utils/is-defined.ts";

import type { MarkedTrace } from "./trace.ts";

interface TraceMark {
  marked?: MarkedTrace;
  mark: (marked: MarkedTrace | undefined) => void;
}

const TraceMarkContext = createContext<TraceMark | undefined>(undefined);

export function useTraceMark() {
  const traceMark = use(TraceMarkContext);
  if (!isDefined(traceMark)) {
    throw new Error("useTraceMark must be used within a TraceMarkProvider");
  }
  return traceMark;
}

interface TraceMarkProviderProps {
  children: React.ReactNode;
}

export function TraceMarkProvider({ children }: TraceMarkProviderProps) {
  const [marked, setMarked] = useState<MarkedTrace>();

  return (
    <TraceMarkContext value={{ marked, mark: (marked) => setMarked(marked) }}>
      {children}
    </TraceMarkContext>
  );
}

import { createContext, use, useState } from "react";

import { isDefined } from "#utils/isDefined.ts";

import type { MarkedTrace } from "./trace.ts";

interface TraceMark {
  marked?: MarkedTrace;
  mark: (trace: MarkedTrace) => void;
  unmark: () => void;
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
    <TraceMarkContext
      value={{
        marked,
        mark(trace) {
          setMarked(trace);
        },
        unmark() {
          setMarked(undefined);
        },
      }}
    >
      {children}
    </TraceMarkContext>
  );
}

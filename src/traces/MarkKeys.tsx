import { Key } from "#ui/keys/KeyHints.tsx";
import { isDefined } from "#utils/isDefined.ts";

import { type MarkedTrace, hasSameRoot } from "./trace.ts";

interface MarkKeysProps {
  trace: MarkedTrace;
  marked?: MarkedTrace;
  onMark: (trace: MarkedTrace) => void;
  onUnmark: () => void;
  onOpenCompare: (traces: { before: string; after: string }) => void;
}

export function MarkKeys({ trace, marked, onMark, onUnmark, onOpenCompare }: MarkKeysProps) {
  const isMarked = marked?.traceId === trace.traceId;

  return (
    <>
      <Key
        name="m"
        description={
          isMarked ? "unmark the trace to compare with" : "mark the trace to compare with"
        }
        onPress={() => (isMarked ? onUnmark() : onMark(trace))}
      >
        {isMarked ? "unmark" : "mark"}
      </Key>
      {isDefined(marked) && !isMarked && hasSameRoot(marked.root, trace.root) && (
        <Key
          name="v"
          description="compare with the marked trace, which has the same root span"
          onPress={() => onOpenCompare({ before: marked.traceId, after: trace.traceId })}
        >
          compare
        </Key>
      )}
    </>
  );
}

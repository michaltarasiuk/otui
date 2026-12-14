import { Key } from "#ui/keys/KeyHints.tsx";
import { useNavigate } from "#ui/router.tsx";
import { isDefined } from "#utils/isDefined.ts";

import { type MarkedTrace, sameRoot } from "./trace.ts";

interface MarkKeysProps {
  trace: MarkedTrace;
  marked?: MarkedTrace;
  onMark: (trace: MarkedTrace) => void;
  onUnmark: () => void;
}

export function MarkKeys({ trace, marked, onMark, onUnmark }: MarkKeysProps) {
  const navigate = useNavigate();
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
      {isDefined(marked) && !isMarked && sameRoot(marked.root, trace.root) && (
        <Key
          name="v"
          description="compare with the marked trace, which has the same root span"
          onPress={() =>
            navigate({
              to: "/traces/$before/vs/$after",
              params: { before: marked.traceId, after: trace.traceId },
            })
          }
        >
          compare
        </Key>
      )}
    </>
  );
}

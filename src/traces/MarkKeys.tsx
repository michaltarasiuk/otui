import { Key } from "#ui/keys/KeyHints.tsx";
import { useRouter } from "#ui/router.tsx";
import { isDefined } from "#utils/isDefined.ts";

import { type MarkedTrace, hasSameRoot } from "./trace.ts";

interface MarkKeysProps {
  trace: MarkedTrace;
  marked?: MarkedTrace;
  onMark: (trace: MarkedTrace) => void;
  onUnmark: () => void;
}

export function MarkKeys({ trace, marked, onMark, onUnmark }: MarkKeysProps) {
  const router = useRouter();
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
          onPress={() =>
            router.push({ page: "compare", before: marked.traceId, after: trace.traceId })
          }
        >
          compare
        </Key>
      )}
    </>
  );
}

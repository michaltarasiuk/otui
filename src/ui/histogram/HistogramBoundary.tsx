import { COLUMN_GAP } from "#ui/columns.ts";
import { ErrorBoundary, useRetry } from "#ui/ErrorBoundary.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";
import { THEME } from "#ui/theme.ts";

import { HISTOGRAM_HEIGHT } from "./TimeHistogram.tsx";

interface HistogramBoundaryProps {
  children: React.ReactNode;
}

export function HistogramBoundary({ children }: HistogramBoundaryProps) {
  return <ErrorBoundary fallback={<HistogramError />}>{children}</ErrorBoundary>;
}

function HistogramError() {
  const retry = useRetry();

  return (
    <box
      height={HISTOGRAM_HEIGHT}
      flexDirection="row"
      justifyContent="center"
      alignItems="center"
      gap={COLUMN_GAP}
    >
      <text fg={THEME.textError}>Failed to load the timeline</text>
      <Key name="r" onPress={() => retry()}>
        retry
      </Key>
    </box>
  );
}

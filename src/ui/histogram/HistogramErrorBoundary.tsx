import { Key } from "#ui/keys/KeyHints.tsx";
import { QueryErrorBoundary, useRetry } from "#ui/QueryErrorBoundary.tsx";
import { THEME } from "#ui/theme.ts";

import { HISTOGRAM_HEIGHT } from "./TimeHistogram.tsx";

interface HistogramErrorBoundaryProps {
  children: React.ReactNode;
}

export function HistogramErrorBoundary({ children }: HistogramErrorBoundaryProps) {
  return <QueryErrorBoundary fallback={<HistogramError />}>{children}</QueryErrorBoundary>;
}

function HistogramError() {
  const retry = useRetry();

  return (
    <box
      height={HISTOGRAM_HEIGHT}
      flexDirection="row"
      justifyContent="center"
      alignItems="center"
      gap={2}
    >
      <text fg={THEME.textError}>Failed to load histogram</text>
      <Key name="r" onPress={() => retry()}>
        retry
      </Key>
    </box>
  );
}

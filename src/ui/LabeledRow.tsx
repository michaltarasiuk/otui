import { useAvailableSize } from "./AvailableSizeContext.tsx";
import { THEME } from "./theme.ts";

const MAX_LABEL_WIDTH = 32;
const GAP = 2;

export function useRowWidths() {
  const { width } = useAvailableSize();
  const label = Math.min(MAX_LABEL_WIDTH, Math.floor(width / 2));
  return { label, content: Math.max(0, width - label - GAP) };
}

interface LabeledRowProps {
  label: React.ReactNode;
  children: React.ReactNode;
}

export function LabeledRow({ label, children }: LabeledRowProps) {
  const widths = useRowWidths();

  return (
    <box flexDirection="row" gap={GAP}>
      <text width={widths.label} flexShrink={0} fg={THEME.textMuted} wrapMode="none" truncate>
        {label}
      </text>
      <box flexGrow={1} flexBasis={0}>
        {children}
      </box>
    </box>
  );
}

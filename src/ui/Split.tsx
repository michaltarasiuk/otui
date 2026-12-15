import { AvailableSizeContext, useAvailableSize } from "./AvailableSizeContext.tsx";
import { THEME } from "./theme.ts";

interface SplitProps {
  children: [React.ReactNode, React.ReactNode];
}

export function Split({ children: [top, bottom] }: SplitProps) {
  const { width } = useAvailableSize();

  return (
    <box flexGrow={1}>
      {top}
      <box flexGrow={1} flexBasis={0} border={["top"]} borderColor={THEME.textMuted} paddingX={1}>
        <AvailableSizeContext value={{ width: width - 2, height: undefined }}>
          {bottom}
        </AvailableSizeContext>
      </box>
    </box>
  );
}

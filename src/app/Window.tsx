import { AvailableSizeContext, useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { COLUMN_GAP } from "#ui/columns.ts";

const HEADER_HEIGHT = 1;
export const HEADER_PADDING_RIGHT = 1;

interface WindowProps {
  children: React.ReactNode;
}

export function Window({ children }: WindowProps) {
  return <box flexGrow={1}>{children}</box>;
}

interface HeaderProps {
  children: React.ReactNode;
}

export function Header({ children }: HeaderProps) {
  return (
    <box
      height={HEADER_HEIGHT}
      flexDirection="row"
      justifyContent="space-between"
      gap={COLUMN_GAP}
      paddingRight={HEADER_PADDING_RIGHT}
    >
      {children}
    </box>
  );
}

interface ContentProps {
  children: React.ReactNode;
}

export function Content({ children }: ContentProps) {
  const { width, height = 0 } = useAvailableSize();

  return (
    <box flexGrow={1}>
      <AvailableSizeContext value={{ width, height: height - HEADER_HEIGHT }}>
        {children}
      </AvailableSizeContext>
    </box>
  );
}

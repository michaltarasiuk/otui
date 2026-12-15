import { AvailableSizeContext, useAvailableSize } from "#ui/AvailableSizeContext.tsx";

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
    <box height={1} flexDirection="row" justifyContent="space-between" gap={2} paddingRight={1}>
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
      <AvailableSizeContext value={{ width, height: height - 1 }}>{children}</AvailableSizeContext>
    </box>
  );
}

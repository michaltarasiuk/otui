interface PageBodyProps {
  children: React.ReactNode;
}

export function PageBody({ children }: PageBodyProps) {
  return (
    <box flexGrow={1} flexBasis={0} overflow="hidden">
      {children}
    </box>
  );
}

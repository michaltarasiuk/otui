interface Props {
  children: React.ReactNode;
}

export function PageBody({ children }: Props) {
  return (
    <box flexGrow={1} flexBasis={0} overflow="hidden">
      {children}
    </box>
  );
}

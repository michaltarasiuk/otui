import { createContext, use } from "react";

interface Focus {
  focused: boolean;
  keysEnabled: boolean;
  requestFocus: () => void;
}

const FocusContext = createContext<Focus>({
  focused: true,
  keysEnabled: true,
  requestFocus: () => {},
});

export function useFocus() {
  return use(FocusContext);
}

interface FocusScopeProps {
  focused: boolean;
  onFocusRequest?: () => void;
  children: React.ReactNode;
}

export function FocusScope({ focused, onFocusRequest, children }: FocusScopeProps) {
  const parent = useFocus();

  return (
    <FocusContext
      value={{
        ...parent,
        focused: parent.focused && focused,
        requestFocus: () => {
          parent.requestFocus();
          onFocusRequest?.();
        },
      }}
    >
      {children}
    </FocusContext>
  );
}

interface FocusRootProps {
  children: React.ReactNode;
}

export function FocusRoot({ children }: FocusRootProps) {
  const parent = useFocus();

  return <FocusContext value={{ ...parent, focused: true }}>{children}</FocusContext>;
}

interface KeysScopeProps {
  enabled: boolean;
  children: React.ReactNode;
}

export function KeysScope({ enabled, children }: KeysScopeProps) {
  const parent = useFocus();

  return (
    <FocusContext value={{ ...parent, keysEnabled: parent.keysEnabled && enabled }}>
      {children}
    </FocusContext>
  );
}

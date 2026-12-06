import { useRetry } from "#ui/error-boundary.tsx";
import { Key, KeyHints } from "#ui/keys/key-hints.tsx";
import { PageBody } from "#ui/page-body.tsx";
import { Placeholder } from "#ui/placeholder.tsx";
import { isDefined } from "#utils/is-defined.ts";

export function PageLoading() {
  return <Fallback text="Loading..." />;
}

interface PageErrorProps {
  text: string;
  onBack?: () => void;
}

export function PageError({ text, onBack }: PageErrorProps) {
  const retry = useRetry();

  return (
    <Fallback text={text} variant="error">
      <Key name="r" onPress={() => retry()}>
        retry
      </Key>
      {isDefined(onBack) && (
        <Key name="escape" onPress={() => onBack()}>
          back
        </Key>
      )}
    </Fallback>
  );
}

interface FallbackProps extends React.ComponentProps<typeof Placeholder> {
  children?: React.ReactNode;
}

function Fallback({ children, ...placeholder }: FallbackProps) {
  return (
    <box flexGrow={1} paddingTop={1}>
      <PageBody>
        <Placeholder {...placeholder} />
      </PageBody>
      <KeyHints>{children}</KeyHints>
    </box>
  );
}

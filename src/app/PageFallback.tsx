import { useRetry } from "#ui/ErrorBoundary.tsx";
import { Key, KeyHints } from "#ui/keys/KeyHints.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { isDefined } from "#utils/isDefined.ts";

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

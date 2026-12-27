import { BackKey } from "#ui/keys/BackKey.tsx";
import { Key, KeyHints } from "#ui/keys/KeyHints.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useRetry } from "#ui/QueryErrorBoundary.tsx";

export function PageLoading() {
  return <Fallback text="Loading..." />;
}

interface PageErrorProps {
  text: string;
}

export function PageError({ text }: PageErrorProps) {
  const retry = useRetry();

  return (
    <Fallback text={text} variant="error">
      <Key name="r" onPress={() => retry()}>
        retry
      </Key>
      <BackKey />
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

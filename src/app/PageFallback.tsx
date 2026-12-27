import { BackKey } from "#ui/keys/BackKey.tsx";
import { Key, KeyHints } from "#ui/keys/KeyHints.tsx";
import { PageBody } from "#ui/PageBody.tsx";
import { Placeholder } from "#ui/Placeholder.tsx";
import { useRetry } from "#ui/QueryErrorBoundary.tsx";

export function PageLoading() {
  return <PageFallback text="Loading..." />;
}

interface PageErrorProps {
  text: string;
}

export function PageError({ text }: PageErrorProps) {
  const retry = useRetry();

  return (
    <PageFallback text={text} variant="error">
      <Key name="r" onPress={() => retry()}>
        retry
      </Key>
      <BackKey />
    </PageFallback>
  );
}

interface PageFallbackProps extends React.ComponentProps<typeof Placeholder> {
  children?: React.ReactNode;
}

function PageFallback({ children, ...placeholder }: PageFallbackProps) {
  return (
    <box flexGrow={1} paddingTop={1}>
      <PageBody>
        <Placeholder {...placeholder} />
      </PageBody>
      <KeyHints>{children}</KeyHints>
    </box>
  );
}

import { useCanGoBack, useRouter } from "#ui/router.tsx";

import { Key } from "./KeyHints.tsx";

export function BackKey() {
  const router = useRouter();
  const canGoBack = useCanGoBack();

  return (
    canGoBack && (
      <Key name="escape" onPress={() => router.history.back()}>
        back
      </Key>
    )
  );
}

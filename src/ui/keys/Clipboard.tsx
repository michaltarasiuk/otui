import { createContext, use, useEffect, useState } from "react";

import { isDefined } from "#utils/isDefined.ts";

import { Key } from "./KeyHints.tsx";

interface CopyNotice {
  text: "copied" | "copy failed";
}

export const ClipboardContext = createContext<((text: string) => Promise<boolean>) | undefined>(
  undefined,
);

function useClipboard() {
  const copyToClipboard = use(ClipboardContext);
  if (!isDefined(copyToClipboard)) {
    throw new Error("useClipboard must be used within a ClipboardContext provider");
  }
  return copyToClipboard;
}

function useCopy() {
  const copyToClipboard = useClipboard();
  const [notice, setNotice] = useState<CopyNotice>();

  useEffect(() => {
    if (!isDefined(notice)) {
      return;
    }
    const timeoutId = setTimeout(() => setNotice(undefined), 1500);
    return () => clearTimeout(timeoutId);
  }, [notice]);

  async function copy(text: string) {
    try {
      const isCopied = await copyToClipboard(text);
      setNotice({ text: isCopied ? "copied" : "copy failed" });
    } catch (error) {
      console.error("Failed to copy to the clipboard", error);
      setNotice({ text: "copy failed" });
    }
  }

  return [notice?.text, copy] as const;
}

interface CopyKeyProps {
  name: string;
  text: string;
  description?: string;
  children?: string;
}

export function CopyKey({ name, text, description, children }: CopyKeyProps) {
  const [notice, copy] = useCopy();

  if (text === "") {
    return null;
  }

  return (
    <Key name={name} description={description} onPress={() => copy(text)}>
      {isDefined(children) ? (notice ?? children) : undefined}
    </Key>
  );
}

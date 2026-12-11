import { useDeferredValue, useState } from "react";

export function useSearch(text: string, onTextChange: (text: string) => void) {
  const deferredText = useDeferredValue(text);
  const [isEditing, setIsEditing] = useState(false);

  return {
    text,
    deferredText,
    isEditing,
    setText(text: string) {
      onTextChange(text);
    },
    edit() {
      setIsEditing(true);
    },
    apply() {
      setIsEditing(false);
    },
    clear() {
      onTextChange("");
      setIsEditing(false);
    },
  };
}

export type Search = ReturnType<typeof useSearch>;

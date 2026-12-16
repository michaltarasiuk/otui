import { useDeferredValue, useState } from "react";

export function useSearchField() {
  const [text, setText] = useState("");
  const deferredText = useDeferredValue(text);
  const [isEditing, setIsEditing] = useState(false);

  return {
    text,
    deferredText,
    isEditing,
    setText,
    edit() {
      setIsEditing(true);
    },
    apply() {
      setIsEditing(false);
    },
    clear() {
      setText("");
      setIsEditing(false);
    },
  };
}

export type SearchField = ReturnType<typeof useSearchField>;

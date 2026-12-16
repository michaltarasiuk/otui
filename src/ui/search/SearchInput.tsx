import { useFocus } from "#ui/keys/Focus.tsx";
import { THEME } from "#ui/theme.ts";

import type { SearchField } from "./useSearchField.ts";

interface SearchInputProps {
  search: SearchField;
  placeholder: string;
}

export function SearchInput({ search, placeholder }: SearchInputProps) {
  const { focused } = useFocus();

  if (!search.isEditing && search.text === "") {
    return null;
  }

  return (
    <box
      flexDirection="row"
      flexGrow={search.isEditing ? 1 : 0}
      flexBasis={search.isEditing ? 0 : "auto"}
      flexShrink={0}
      minWidth={search.isEditing ? 24 : 0}
    >
      <text fg={THEME.textMuted} flexShrink={0}>
        /
      </text>
      {search.isEditing ? (
        <input
          flexGrow={1}
          focused={focused}
          value={search.text}
          placeholder={placeholder}
          textColor={THEME.text}
          placeholderColor={THEME.textMuted}
          onInput={(text) => search.setText(text)}
        />
      ) : (
        <text fg={THEME.text} wrapMode="none" flexShrink={0}>
          {search.text}
        </text>
      )}
    </box>
  );
}

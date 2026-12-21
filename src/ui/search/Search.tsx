import { useFocus } from "#ui/keys/Focus.tsx";
import { Key } from "#ui/keys/KeyHints.tsx";
import { THEME } from "#ui/theme.ts";

import type { SearchField } from "./useSearchField.ts";

interface SearchProps {
  search: SearchField;
  placeholder: string;
  onApply?: () => void;
}

export function Search({ search, placeholder, onApply }: SearchProps) {
  return (
    <>
      {search.isEditing ? (
        <SearchInput search={search} placeholder={placeholder} />
      ) : (
        search.text !== "" && <SearchText>{search.text}</SearchText>
      )}
      <Key name="/" onPress={() => search.edit()}>
        search
      </Key>
      {search.isEditing && (
        <Key
          name="return"
          whileEditing
          onPress={() => {
            search.apply();
            onApply?.();
          }}
        >
          apply
        </Key>
      )}
      {(search.isEditing || search.text !== "") && (
        <Key name="escape" whileEditing onPress={() => search.clear()}>
          clear
        </Key>
      )}
    </>
  );
}

interface SearchInputProps {
  search: SearchField;
  placeholder: string;
}

function SearchInput({ search, placeholder }: SearchInputProps) {
  const { focused } = useFocus();

  return (
    <box flexDirection="row" flexGrow={1} flexBasis={0} flexShrink={0} minWidth={24}>
      <text fg={THEME.textMuted} flexShrink={0}>
        /
      </text>
      <input
        flexGrow={1}
        focused={focused}
        value={search.text}
        placeholder={placeholder}
        textColor={THEME.text}
        placeholderColor={THEME.textMuted}
        onInput={(text) => search.setText(text)}
      />
    </box>
  );
}

interface SearchTextProps {
  children: string;
}

function SearchText({ children }: SearchTextProps) {
  return (
    <text fg={THEME.text} wrapMode="none" flexShrink={0}>
      <span fg={THEME.textMuted}>/</span>
      {children}
    </text>
  );
}

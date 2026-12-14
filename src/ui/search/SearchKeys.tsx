import { Key } from "#ui/keys/KeyHints.tsx";

import type { Search } from "./useSearchField.ts";

interface SearchKeysProps {
  search: Search;
  onApply?: () => void;
}

export function SearchKeys({ search, onApply }: SearchKeysProps) {
  return (
    <>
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

const LIKE_SPECIAL_CHARACTERS_REGEX = /[\\%_]/g;

export function substringPattern(search: string) {
  return `%${search.replace(LIKE_SPECIAL_CHARACTERS_REGEX, "\\$&")}%`;
}

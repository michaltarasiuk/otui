const likeSpecialCharactersRe = /[\\%_]/g;

export function substringPattern(search: string) {
  return `%${search.replace(likeSpecialCharactersRe, "\\$&")}%`;
}

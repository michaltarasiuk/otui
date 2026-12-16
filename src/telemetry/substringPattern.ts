const likeSpecialCharactersRe = /[\\%_]/g;

export function substringPattern(text: string) {
  return `%${text.replace(likeSpecialCharactersRe, "\\$&")}%`;
}

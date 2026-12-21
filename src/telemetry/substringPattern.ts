const likeSpecialRe = /[\\%_]/g;

export function substringPattern(text: string) {
  return `%${text.replace(likeSpecialRe, "\\$&")}%`;
}

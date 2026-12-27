const specialCharRe = /[\\%_]/g;

export function getSearchPattern(text: string) {
  return `%${text.replace(specialCharRe, "\\$&")}%`;
}

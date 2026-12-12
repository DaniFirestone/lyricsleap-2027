export function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

export function splitWords(line: string): string[] {
  return line.match(/[\p{L}'']+/gu) || [];
}

const codes = {
  bold: [1, 22],
  dim: [2, 22],
  red: [31, 39],
  green: [32, 39],
  yellow: [33, 39],
  blue: [34, 39],
  magenta: [35, 39],
  cyan: [36, 39],
} as const;

export type Style = keyof typeof codes;
export type Paint = (text: string, ...styles: Style[]) => string;

const wrap = (text: string, style: Style) => `\x1b[${codes[style][0]}m${text}\x1b[${codes[style][1]}m`;

export const painter =
  (color: boolean): Paint =>
  (text, ...styles) =>
    color && text != "" ? styles.reduce(wrap, text) : text;

export const stripAnsi = (text: string): string => text.replace(/\x1b\[\d+m/g, "");

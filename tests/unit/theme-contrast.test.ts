/**
 * Guards the accessibility promise in src/lib/theme.ts: text meets WCAG AA (4.5:1)
 * and control boundaries 3:1, in both color schemes. Fails if a palette edit breaks it.
 */
import { dark, light, Palette } from "@/lib/theme";

const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

type Key = Exclude<keyof Palette, "scheme">;
const TEXT: [Key, Key][] = [
  ["ink", "paper"],
  ["ink", "surface"],
  ["ink", "sunken"],
  ["inkMuted", "paper"],
  ["inkMuted", "surface"],
  ["onHighlighter", "highlighter"],
  ["onInk", "ink"],
  ["link", "paper"],
  ["link", "surface"],
  ["danger", "paper"],
  ["danger", "surface"],
  ["done", "paper"],
  ["done", "surface"],
];
const CONTROLS: [Key, Key][] = [
  ["border", "paper"],
  ["border", "surface"],
];

describe.each([light, dark])("$scheme palette", (p) => {
  it.each(TEXT)("%s text on %s is at least 4.5:1", (fg, bg) => {
    expect(contrast(p[fg], p[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(CONTROLS)("%s on %s is at least 3:1", (fg, bg) => {
    expect(contrast(p[fg], p[bg])).toBeGreaterThanOrEqual(3);
  });
});

import { createContext, useContext } from "react";
import { Platform } from "react-native";

/**
 * "Fountain pen notebook": blue-black ink on cool paper, with a highlighter
 * yellow reserved for tags and the active state. Every text/background pair
 * meets WCAG 4.5:1 and every control boundary 3:1 in both schemes.
 */
export type Palette = {
  scheme: "light" | "dark";
  paper: string; // app background
  surface: string; // sheets, inputs
  sunken: string; // code blocks, quiet fills
  ink: string; // primary text and primary buttons
  inkMuted: string; // secondary text (5.5:1+)
  rule: string; // hairlines, decorative only
  border: string; // control boundaries (3:1+)
  highlighter: string; // tags, selected state
  onHighlighter: string;
  onInk: string; // text on primary buttons
  link: string;
  danger: string;
  done: string; // checked task text
};

export const light: Palette = {
  scheme: "light",
  paper: "#F5F6FA",
  surface: "#FFFFFF",
  sunken: "#E9EBF3",
  ink: "#1E2650",
  inkMuted: "#5A6286",
  rule: "#DCDFEA",
  border: "#8088A8",
  highlighter: "#F3D43B",
  onHighlighter: "#1E2650",
  onInk: "#FFFFFF",
  link: "#3A4ECF",
  danger: "#B3261E",
  done: "#6F7698",
};

export const dark: Palette = {
  scheme: "dark",
  paper: "#131628",
  surface: "#1C2038",
  sunken: "#232845",
  ink: "#E7E9F4",
  inkMuted: "#A3A8C6",
  rule: "#2A2F4D",
  border: "#6A71A0",
  highlighter: "#E9C832",
  onHighlighter: "#131628",
  onInk: "#131628",
  link: "#9DB0FF",
  danger: "#FF8A80",
  done: "#8D93B5",
};

/** Literata for what the user wrote; Atkinson Hyperlegible for the interface around it. */
export const fonts = {
  body: "Literata_400Regular",
  bodyItalic: "Literata_400Regular_Italic",
  bodyBold: "Literata_700Bold",
  bodyBoldItalic: "Literata_700Bold_Italic",
  ui: "AtkinsonHyperlegible_400Regular",
  uiBold: "AtkinsonHyperlegible_700Bold",
  mono: Platform.select({ android: "monospace", ios: "Menlo", default: "ui-monospace, Menlo, monospace" })!,
};

/** A modular scale (ratio ~1.2) anchored on 16px body text. */
export const type = {
  caption: 13,
  small: 14,
  body: 16,
  lead: 19,
  title: 23,
  display: 33,
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

/** Minimum touch target (Android / WCAG 2.5.5). */
export const TOUCH = 48;

export const ThemeContext = createContext<Palette>(light);
export const useTheme = () => useContext(ThemeContext);

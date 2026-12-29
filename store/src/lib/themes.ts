import { contrast } from "./contrast";
import type { Theme, ThemeColors, ThemePreset } from "./types";

export const PRESETS: Record<Exclude<ThemePreset, "custom">, { name: string; colors: ThemeColors; accents: string[] }> = {
  eclipse: {
    name: "Eclipse",
    colors: { bg: "#050506", panel: "#0e0f12", text: "#f4f5f7", muted: "#a2a8b3", accent: "#c9ced8", line: "#2a2d34" },
    accents: ["#c9ced8", "#ffffff", "#9fb4c2"],
  },
  chrome: {
    name: "Chrome",
    colors: { bg: "#dfe2e7", panel: "#f1f2f4", text: "#0a0b0d", muted: "#434954", accent: "#1d2026", line: "#b6bcc6" },
    accents: ["#1d2026", "#3b4552", "#000000"],
  },
  christmas: {
    name: "Christmas",
    colors: { bg: "#070304", panel: "#16080b", text: "#f7f3f3", muted: "#c3acae", accent: "#e8384f", line: "#4a2028" },
    accents: ["#e8384f", "#ff6b6b", "#c9ced8"],
  },
};

export const FONTS = {
  signature: { name: "Signature", display: "'Anybody Variable', sans-serif", style: "italic", stretch: "135%", weight: 800 },
  engraved: { name: "Engraved", display: "'Michroma', sans-serif", style: "normal", stretch: "100%", weight: 400 },
  plain: { name: "Plain", display: "'Instrument Sans Variable', sans-serif", style: "normal", stretch: "100%", weight: 650 },
} as const;

export function themeColors(theme: Theme): ThemeColors {
  if (theme.preset === "custom" && theme.custom) return theme.custom;
  const preset = PRESETS[theme.preset === "custom" ? "eclipse" : theme.preset];
  return { ...preset.colors, accent: theme.accent || preset.colors.accent };
}

export function themeWarnings(c: ThemeColors): string[] {
  const out: string[] = [];
  if (contrast(c.text, c.bg) < 4.5) out.push("Text is hard to read on the background.");
  if (contrast(c.muted, c.bg) < 4.5) out.push("Quiet text is hard to read on the background.");
  if (contrast(c.text, c.panel) < 4.5) out.push("Text is hard to read on panels.");
  if (contrast(c.accent, c.bg) < 3) out.push("The accent colour barely shows against the background.");
  return out;
}

/** The two soft lights washed across the page: the hero's violet and blue, or the theme's own colours. */
function aura(preset: ThemePreset, accent: string) {
  const [a, b] = preset === "eclipse" ? ["#8b25ff", "#276bff"]
    : preset === "christmas" ? ["#e8384f", "#1f8a5b"]
    : preset === "chrome" ? ["#9aa6c8", "#aeb8d4"]
    : [accent, accent];
  return { "--aura-a": a, "--aura-b": b };
}

export function themeCss(theme: Theme): Record<string, string> {
  const c = themeColors(theme);
  const f = FONTS[theme.font];
  return {
    "--bg": c.bg, "--panel": c.panel, "--text": c.text, "--muted": c.muted, "--accent": c.accent, "--line": c.line,
    ...aura(theme.preset, c.accent),
    "--display": f.display, "--display-style": f.style, "--display-stretch": f.stretch, "--display-weight": String(f.weight),
  };
}

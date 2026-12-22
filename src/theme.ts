/**
 * The only place brand colors are defined. The layout turns them into CSS variables
 * (--color-…), and the dial, the icons and the PDF read them from here.
 */
export const colors = {
  /** Deep blue, primary: text, main buttons, sleep. */
  primary: "#1E3663",
  /** The brand's sand gold. Text on it is always primary (5.2:1); white would be unreadable. */
  gold: "#D1A443",
  /** Drinks and links. */
  drink: "#2A6FB0",
  /** Leaks and delete. */
  leak: "#A8324A",
  background: "#EFF2F7",
  surface: "#FFFFFF",
  muted: "#4A5872",
  /** The faintest text that is still easy to read on the background. */
  gray: "#646B78",
  line: "#C8D0DE",
  /** Borders of form fields, dark enough to be seen as a boundary (3:1). */
  field: "#6F7D93",
  night: "#0F1D38",
  nightMuted: "#C3CDE2",
  nightLine: "#6A80A8",
  bedShade: "#DDE3EF",
} as const;

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export const colorVariables = `:root{${Object.entries(colors)
  .map(([name, value]) => `--color-${kebab(name)}:${value}`)
  .join(";")}}`;

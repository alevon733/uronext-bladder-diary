import { colors } from "@/theme";

const PATHS = {
  void: "M12 2.5C16 7.5 19 11.3 19 15a7 7 0 0 1-14 0C5 11.3 8 7.5 12 2.5Z",
  drink: "M6 4h12l-1.6 16H7.6Z M6.8 11h10.4",
  leak: "M8 3c2.4 3 4 5.2 4 7.4a4 4 0 0 1-8 0C4 8.2 5.6 6 8 3Z M17 12c1.6 2 2.6 3.5 2.6 5a2.6 2.6 0 0 1-5.2 0c0-1.5 1-3 2.6-5Z",
  bed: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z",
  wake: "M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4",
  back: "M15 5l-7 7 7 7",
  today: "M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0 M12 7v5l3.5 2",
  diary: "M5 6h14M5 12h14M5 18h9",
  share: "M12 15V4M8 7.5 12 3.5l4 4M5 12v8h14v-8",
  settings: "M4 7h8.8M17.2 7H20M4 17h2.8M11.2 17H20 M12.8 7a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0 M6.8 17a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0",
} as const;
/** From Lucide (lucide.dev), see public/icons/lucide-LICENSE.txt. */
const LUCIDE = {
  languages: "m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6",
  check: "M20 6 9 17l-5-5",
  next: "M5 12h14M12 5l7 7-7 7",
  code: "m18 16 4-4-4-4M6 8l-4 4 4 4M14.5 4l-5 16",
  info: "M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M12 16v-4M12 8h.01",
  refresh: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5",
  close: "M18 6 6 18M6 6l12 12",
  down: "m6 9 6 6 6-6",
  add: "M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3M8 12h8M12 8v8",
  copy: "M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",
  install: "M18 13v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h4M17 2v7M14 6.5 17 9.5l3-3M12 18h.01",
  shareIos: "M12 2v13M16 6l-4-4-4 4M8 10H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-2",
} as const;
/** Drawn like the buttons beside the address in Safari and Chrome. */
const BROWSER = {
  page: "M6.5 3h11A2.5 2.5 0 0 1 20 5.5v4a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 9.5v-4A2.5 2.5 0 0 1 6.5 3M4 16.5h16M4 21h10",
  dots: "M4 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M18 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0",
  menu: "M11 5a1 1 0 1 0 2 0a1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M11 19a1 1 0 1 0 2 0a1 1 0 1 0-2 0",
} as const;
const ALL = { ...PATHS, ...LUCIDE, ...BROWSER };
export type IconName = keyof typeof ALL;

export function Icon({ name, size = 24, fill = "none", color = "currentColor" }: { name: IconName; size?: number; fill?: string; color?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: "none" }}
    >
      <path d={ALL[name]} />
    </svg>
  );
}
export const DROP_PATH = PATHS.void;

/** The day ring: a drop inside a 24-hour ring, with the night marked. */
export function Logo({ size = 84, onGold = false }: { size?: number; onGold?: boolean }) {
  const mark = onGold ? colors.primary : colors.gold;
  return (
    <svg className="logo" role="img" aria-label="UroNext" width={size} height={size} viewBox="0 0 100 100" style={{ flex: "none" }}>
      <rect width="100" height="100" rx="22" fill={onGold ? colors.gold : colors.primary} />
      <g fill="none" strokeWidth="8" strokeLinecap="round">
        <path d="M26.7 73.3A33 33 0 1 1 73.3 73.3" stroke={onGold ? colors.primary : colors.surface} />
        <path d="M39 81.1A33 33 0 0 0 61 81.1" stroke={mark} />
      </g>
      <path d="M50 29C58 39.5 64 47 64 54.5a14 14 0 0 1-28 0C36 47 42 39.5 50 29Z" fill={mark} />
    </svg>
  );
}

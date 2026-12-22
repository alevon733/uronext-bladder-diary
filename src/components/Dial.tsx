import type { Translator } from "@/i18n";
import { fill } from "@/i18n";
import type { DiaryDay } from "@/lib/days";
import { deviceOffset, wallHours } from "@/lib/time";
import type { SleepEntry } from "@/lib/types";
import { colors } from "@/theme";
import { DROP_PATH } from "./icons";

const CX = 171;
const CY = 148;
const RING = 104;

/** Position on the 24-hour dial, with noon at the top. */
function at(hour: number, radius: number): [number, number] {
  const angle = ((hour - 12) / 12) * Math.PI;
  const round = (n: number) => Math.round(n * 100) / 100;
  return [round(CX + radius * Math.sin(angle)), round(CY - radius * Math.cos(angle))];
}

function arc(from: number, to: number, radius: number) {
  const span = Math.min(to - from, 23.95);
  if (span <= 0) return "";
  const [x1, y1] = at(from, radius);
  const [x2, y2] = at(from + span, radius);
  return `M${x1} ${y1}A${radius} ${radius} 0 ${span > 12 ? 1 : 0} 1 ${x2} ${y2}`;
}

export function Dial({ day, lastBed, now, tr }: { day: DiaryDay; lastBed: SleepEntry | null; now: number; tr: Translator }) {
  const { t, plural, volume } = tr;
  const hour = (e: { at: number; offset: number }) => wallHours(e.at, e.offset, day.date);
  const current = wallHours(now, deviceOffset(now), day.date);
  const start = day.wake ? hour(day.wake) : null;
  const drinks = day.entries.filter((e) => e.type === "drink");
  const voids = day.entries.filter((e) => e.type === "void");
  const leaks = day.entries.filter((e) => e.type === "leak");

  const fluids = volume(day.fluids);
  const urinations = plural(t.today.urinations, day.voids);
  const summary = [`${fluids} ${t.today.fluids}`, plural(t.today.drinks, drinks.length), urinations, plural(t.today.leaks, day.leaks)].join(", ");
  const size = (text: string, max: number, width: number) => Math.min(max, Math.round(width / (text.length * 0.56)));

  const ticks: [number, string][] = [
    [12, t.today.noon],
    [18, "18"],
    [0, t.today.midnight],
    [6, "6"],
  ];
  return (
    <svg className="dial" role="img" aria-label={fill(t.today.dial, { summary })} viewBox="0 0 342 296">
      <circle cx={CX} cy={CY} r={RING} fill={colors.surface} stroke={colors.line} strokeWidth="16" />
      {lastBed && start !== null && <path d={arc(hour(lastBed), start, RING)} fill="none" stroke={colors.primary} strokeWidth="16" />}
      {day.bed && <path d={arc(hour(day.bed), current, RING)} fill="none" stroke={colors.primary} strokeWidth="16" />}
      {start !== null && <path d={arc(start, current, 92)} fill="none" stroke={colors.primary} strokeWidth="3" />}
      {ticks.map(([h, label]) => {
        const [x, y] = at(h, h % 12 ? 146 : 133);
        return (
          <text key={h} x={x} y={y + (h % 12 ? 5 : 8)} textAnchor="middle" fontSize="14" fontWeight="600" fill={colors.muted}>
            {label}
          </text>
        );
      })}
      {voids.map((e) => {
        const [x, y] = at(hour(e), RING);
        return (
          <g key={e.id} transform={`translate(${x - 14} ${y - 15}) scale(1.17)`}>
            <path d={DROP_PATH} fill={colors.gold} stroke={colors.primary} strokeWidth="1.6" />
          </g>
        );
      })}
      {drinks.map((e) => {
        const [x, y] = at(hour(e), 78);
        return <circle key={e.id} cx={x} cy={y} r="8" fill={colors.drink} stroke={colors.surface} strokeWidth="1" />;
      })}
      {leaks.map((e) => {
        const [x, y] = at(hour(e), RING);
        return <rect key={e.id} x={x - 7.5} y={y - 7.5} width="15" height="15" rx="3" fill={colors.leak} stroke={colors.surface} strokeWidth="2" />;
      })}
      <g textAnchor="middle" fill={colors.primary}>
        <text x={CX} y="132" fontSize={size(fluids, 28, 134)} fontWeight="700" fontFamily="var(--font-heading)">
          {fluids}
        </text>
        <text x={CX} y="150" fontSize="15" fontWeight="600" fill={colors.drink}>
          {t.today.fluids}
        </text>
        <text x={CX} y="181" fontSize={size(urinations, 20, 142)} fontWeight="800">
          {urinations}
        </text>
        <text x={CX} y="200" fontSize="15" fill={colors.muted}>
          {plural(t.today.leaks, day.leaks)}
        </text>
      </g>
    </svg>
  );
}

import type { jsPDF } from "jspdf";
import { fill, type Translator } from "@/i18n";
import { colors } from "@/theme";
import { averages, type DiaryDay, type Volume } from "./days";
import { timeOf, wallHours } from "./time";
import type { Entry } from "./types";

/** Everything the report shows. */
export interface ReportInput {
  days: DiaryDay[];
  tr: Translator;
  name: string;
  /** YYYY-MM-DD or empty. */
  birthDate: string;
  doctor: string | null;
}

const FONTS = [
  ["Inter-Regular", "Inter", "normal"],
  ["Inter-Bold", "Inter", "bold"],
  ["Literata-Bold", "Literata", "bold"],
] as const;
export type FontFiles = Record<(typeof FONTS)[number][0], string>;

let files: Promise<FontFiles> | null = null;

/** Reads the PDF fonts once. They are part of the app, so this works offline. */
export function loadFonts(): Promise<FontFiles> {
  files ??= Promise.all(
    FONTS.map(async ([file]) => {
      const response = await fetch(`/fonts/${file}.ttf`);
      if (!response.ok) throw new Error(`Font ${file}: ${response.status}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      let text = "";
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return [file, btoa(text)] as const;
    }),
  ).then((list) => Object.fromEntries(list) as FontFiles);
  files.catch(() => (files = null));
  return files;
}

// A4 in points.
const PAGE = { width: 595.28, height: 841.89, left: 39, right: 556, top: 36, bottom: 800 };
const WIDTH = PAGE.right - PAGE.left;
/** Days next to each other in the table. A longer diary gets several tables. */
const TABLE_DAYS = 7;

export function drawReport(PDF: typeof jsPDF, fonts: FontFiles, input: ReportInput): jsPDF {
  const { days, tr } = input;
  const { t, n, ml } = tr;
  const r = t.report;
  const doc = new PDF({ unit: "pt", format: "a4", compress: true });
  for (const [file, family, style] of FONTS) {
    doc.addFileToVFS(`${file}.ttf`, fonts[file]);
    doc.addFont(`${file}.ttf`, family, style);
  }
  doc.setProperties({ title: `${r.title}${input.name ? `, ${input.name}` : ""}`, creator: "UroNext" });
  doc.setLanguage(tr.locale as Parameters<typeof doc.setLanguage>[0]);

  type Style = { size?: number; bold?: boolean; heading?: boolean; color?: string; align?: "left" | "center" | "right"; width?: number };
  const font = ({ size = 10, bold, heading, color = colors.primary }: Style) => {
    doc.setFont(heading ? "Literata" : "Inter", heading || bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color);
  };
  const LINE = 1.3;
  /** Writes text with y as the baseline of its first line, and returns the height it took. */
  const write = (text: string, x: number, y: number, style: Style = {}): number => {
    font(style);
    const lines = style.width ? (doc.splitTextToSize(text, style.width) as string[]) : [text];
    doc.text(lines, x, y, { align: style.align ?? "left", lineHeightFactor: LINE });
    return lines.length * (style.size ?? 10) * LINE;
  };
  /** Text on one line: shrinks a little if needed, so nothing is cut off. */
  const fit = (text: string, x: number, y: number, width: number, style: Style = {}) => {
    font(style);
    const size = style.size ?? 10;
    const natural = doc.getTextWidth(text);
    write(text, x, y, { ...style, size: natural > width ? Math.max(5.5, (size * width) / natural) : size });
  };
  const rule = (y: number, color: string = colors.line, thick = 0.6) => {
    doc.setDrawColor(color);
    doc.setLineWidth(thick);
    doc.line(PAGE.left, y, PAGE.right, y);
  };
  let y = PAGE.top;
  const room = (height: number) => {
    if (y + height <= PAGE.bottom) return false;
    doc.addPage();
    y = PAGE.top + 10;
    return true;
  };

  // Header
  const from = days[0].date;
  const to = days[days.length - 1].date;
  write(r.title, PAGE.left, y + 18, { size: 24, heading: true });
  const range = from === to ? tr.fullDate(from) : fill(r.range, { from: tr.fullDate(from), to: tr.fullDate(to) });
  write(`${range}, ${tr.plural(r.days, days.length)}`, PAGE.left, y + 36, { size: 11 });
  font({ size: 12, bold: true });
  const brand = PAGE.right - doc.getTextWidth("UroNext");
  write("UroNext", brand, y + 19, { size: 12, bold: true });
  drawLogo(doc, brand - 38, y, 30);
  y += 50;

  rule(y);
  const people = [
    [r.patient, input.name],
    [r.birthDate, input.birthDate ? tr.fullDate(input.birthDate) : ""],
    ...(input.doctor ? [[r.doctor, input.doctor]] : []),
  ];
  const column = WIDTH / people.length;
  people.forEach(([label, value], i) => {
    const x = PAGE.left + i * column;
    write(label, x, y + 15, { size: 9.5, color: colors.muted });
    fit(value || t.none, x, y + 29, column - 12, { size: 11, bold: true });
  });
  y += 39;
  rule(y);
  y += 10;

  // Values per day
  const avg = averages(days);
  const closed = (d: DiaryDay) => d.status === "closed";
  const volume = (v: Volume | null) => (v ? `${v.missing ? "≥ " : ""}${n(v.ml)}` : t.none);
  const whole = (v: number | null) => (v === null ? t.none : n(Math.round(v)));
  const tenth = (v: number | null) => (v === null ? t.none : n(v));
  const percent = (v: number | null) => (v === null ? t.none : tr.percent(v));
  const rows: [string, (d: DiaryDay) => string, string][] = [
    [r.fluids, (d) => volume(d.fluids), whole(avg.fluids)],
    [r.urine, (d) => volume(d.urineComplete ? d.urine : null), whole(avg.urine)],
    [r.nightUrine, (d) => volume(d.nightUrine), whole(avg.nightUrine)],
    [r.nightShare, (d) => percent(d.nightShare), percent(avg.nightShare)],
    [r.dayVoids, (d) => tenth(d.dayVoids), tenth(avg.dayVoids)],
    [r.nightVoids, (d) => tenth(d.nightVoids), tenth(avg.nightVoids)],
    [r.largest, (d) => whole(d.urineComplete ? d.largestMl : null), whole(avg.largestMl)],
    [r.leaks, (d) => n(d.leaks), tenth(avg.leaks)],
  ];
  for (let first = 0; first < days.length; first += TABLE_DAYS) {
    const group = days.slice(first, first + TABLE_DAYS);
    const isLast = first + TABLE_DAYS >= days.length;
    const heads = [...group.map((d) => tr.shortDate(d.date)), ...(isLast ? [r.average] : [])];
    const labelWidth = heads.length > 5 ? 150 : 205;
    const cell = (WIDTH - labelWidth) / heads.length;
    room(22 + rows.length * 16.5);
    fit(r.perDay, PAGE.left, y + 10, labelWidth, { bold: true });
    heads.forEach((head, i) => fit(head, PAGE.left + labelWidth + cell * (i + 1), y + 10, cell - 6, { bold: true, align: "right" }));
    y += 16;
    rule(y, colors.primary, 1.2);
    for (const [label, value, average] of rows) {
      fit(label, PAGE.left, y + 12, labelWidth - 4);
      const values = [...group.map((d) => (d.status === "waiting" ? t.none : value(d))), ...(isLast ? [average] : [])];
      values.forEach((v, i) => fit(v, PAGE.left + labelWidth + cell * (i + 1), y + 12, cell - 6, { align: "right", bold: isLast && i === values.length - 1 }));
      y += 16.5;
      rule(y);
    }
    y += 12;
  }

  // Charts: one line of time per day, urinations above it and drinks below
  const hour = (e: Entry, d: DiaryDay) => wallHours(e.at, e.offset, d.date);
  const shown = days.filter((d) => d.status !== "waiting");
  const drawn = shown.map((d) => {
    const extra = [d.nextWake, d.nextFirstVoid].filter((e) => e !== null);
    return { day: d, entries: [...d.entries, ...extra.filter((e) => !d.entries.includes(e))] };
  });
  const hours = drawn.flatMap((d) => d.entries.map((e) => hour(e, d.day)));
  const start = Math.floor(Math.min(7, ...hours) * 2 - 0.5) / 2;
  const end = Math.ceil(Math.max(start + 24, ...hours) * 2 + 0.5) / 2;
  const X = (h: number) => PAGE.left + 6 + ((h - start) / (end - start)) * (WIDTH - 12);
  const amounts = (type: "void" | "drink") =>
    drawn.flatMap((d) => d.entries.flatMap((e) => (e.type === type ? [e.ml ?? 0] : [])));
  const UP = 34;
  const DOWN = 24;
  const scaleVoid = UP / Math.max(400, ...amounts("void"));
  const scaleDrink = DOWN / Math.max(400, ...amounts("drink"));

  const legend = () => {
    let x = PAGE.left;
    const item = (label: string, w: number, draw: () => void) => {
      font({ size: 8.5 });
      const width = w + 5 + doc.getTextWidth(label) + 13;
      if (x + width - 13 > PAGE.right) {
        x = PAGE.left;
        y += 13;
      }
      draw();
      write(label, x + w + 5, y + 8, { size: 8.5 });
      x += width;
    };
    doc.setLineWidth(0.6);
    item(r.legendVoid, 8, () => {
      doc.setFillColor(colors.gold).setDrawColor(colors.primary).rect(x, y, 8, 10, "FD");
    });
    item(r.legendDrink, 8, () => doc.setFillColor(colors.drink).rect(x, y, 8, 10, "F"));
    item(r.legendLeak, 9, () => doc.setFillColor(colors.leak).roundedRect(x, y + 0.5, 9, 9, 2, 2, "F"));
    item(r.legendBed, 15, () => doc.setFillColor(colors.bedShade).rect(x, y, 15, 10, "F"));
    item(r.legendMissing, 0, () => {});
    y += 20;
  };
  if (drawn.length) {
    room(130);
    legend();
  }

  for (const { day, entries } of drawn) {
    if (room(106)) legend();
    write(fill(r.dayName, { n: n(day.number), date: tr.longDate(day.date) }), PAGE.left, y + 8, { bold: true });
    const top = y + 13;
    const base = top + UP + 14;
    const bottom = base + DOWN + 12;
    if (day.bed) {
      const x1 = X(hour(day.bed, day));
      const x2 = day.nextWake ? X(hour(day.nextWake, day)) : x1 + 3;
      doc.setFillColor(colors.bedShade).rect(x1, top, Math.max(1, x2 - x1), bottom - top, "F");
    }
    // Labels that would touch the one before move up or down a line.
    const labels: { x: number; y: number; w: number }[] = [];
    const label = (text: string, x: number, baseline: number, direction: 1 | -1) => {
      font({ size: 7.5 });
      const w = doc.getTextWidth(text) + 1.5;
      let at = baseline;
      while (labels.some((l) => Math.abs(l.x - x) < (l.w + w) / 2 && Math.abs(l.y - at) < 7.5)) at += direction * 7.5;
      labels.push({ x, y: at, w });
      write(text, x, at, { size: 7.5, align: "center" });
    };
    doc.setLineWidth(0.6);
    for (const e of entries) {
      const x = X(hour(e, day));
      if (e.type === "void") {
        const h = (e.ml ?? 0) * scaleVoid;
        if (h) doc.setFillColor(colors.gold).setDrawColor(colors.primary).rect(x - 4, base - h, 8, h, "FD");
        label(e.ml === null ? "?" : n(e.ml), x, base - h - 3, -1);
      } else if (e.type === "drink") {
        const h = (e.ml ?? 0) * scaleDrink;
        if (h) doc.setFillColor(colors.drink).rect(x - 4, base, 8, h, "F");
        label(e.ml === null ? "?" : n(e.ml), x, base + h + 8, 1);
      }
    }
    doc.setDrawColor(colors.primary).setLineWidth(1.1).line(PAGE.left, base, PAGE.right, base);
    doc.setLineWidth(1).setDrawColor(colors.surface).setFillColor(colors.leak);
    for (const e of entries) if (e.type === "leak") doc.roundedRect(X(hour(e, day)) - 5, base - 5, 10, 10, 2, 2, "FD");
    for (let h = Math.ceil((start + 0.5) / 3) * 3; h <= end - 0.5; h += 3) {
      write(`${String(h % 24).padStart(2, "0")}:00`, X(h), bottom + 9, { size: 7.5, color: colors.muted, align: "center" });
    }
    y = bottom + 18;
  }

  // Notes
  const values = drawn.flatMap((d) => d.entries).filter((e) => e.type === "void" || e.type === "drink");
  const incomplete = values.some((e) => e.ml === null) || days.some((d) => !closed(d) || !d.urineComplete || d.nightVoids === null);
  const notes = [r.notesNight, ...(incomplete ? [r.notesMissing] : []), ...(avg.partial ? [r.notesPartial] : []), r.notesSource].join(" ");
  font({ size: 8.5 });
  const noteLines = (doc.splitTextToSize(notes, WIDTH) as string[]).length;
  room(noteLines * 11.1 + 4);
  y += write(notes, PAGE.left, y + 8, { size: 8.5, color: colors.muted, width: WIDTH });

  // Every entry, in time order
  doc.addPage();
  y = PAGE.top;
  write(r.entries, PAGE.left, y + 14, { size: 17, heading: true });
  y += 28;
  const cols = { time: PAGE.left, entry: PAGE.left + 45, amount: PAGE.left + 235, details: PAGE.left + 250 };
  const heading = (title: string) => {
    y += 6;
    write(title, PAGE.left, y + 10, { size: 11, bold: true });
    y += 17;
    const small = { size: 8.5, color: colors.muted };
    write(r.time, cols.time, y + 7, small);
    write(r.entry, cols.entry, y + 7, small);
    write(r.amount, cols.amount, y + 7, { ...small, align: "right" });
    write(r.details, cols.details, y + 7, small);
    y += 11;
    rule(y, colors.primary, 1);
  };
  const section = (title: string, entries: Entry[]) => {
    room(70);
    heading(title);
    if (!entries.length) {
      write(t.none, cols.time, y + 11);
      y += 16;
    }
    for (const e of entries) {
      const details = detailsOf(e);
      font({ size: 9.5 });
      const width = PAGE.right - cols.details;
      const lines = details ? (doc.splitTextToSize(details, width) as string[]).length : 1;
      const height = 5 + lines * 9.5 * LINE;
      if (room(height)) heading(title);
      write(timeOf(e.at, e.offset), cols.time, y + 11, { size: 9.5 });
      const isDrink = e.type === "drink" && e.kind;
      fit(isDrink ? `${t.diary.entries.drink}: ${t.log.kinds[e.kind!]}` : t.diary.entries[e.type], cols.entry, y + 11, 125, { size: 9.5, bold: true });
      if (e.type === "void" || e.type === "drink") fit(e.ml === null ? t.none : ml(e.ml), cols.amount, y + 11, 60, { size: 9.5, align: "right" });
      if (details) write(details, cols.details, y + 11, { size: 9.5, width });
      y += height;
      rule(y);
    }
    y += 8;
  };
  function detailsOf(e: Entry): string {
    const parts: string[] = [];
    if (e.type === "void") {
      if (e.ml === null) parts.push(e.unmeasured ? r.unmeasured : r.noAmount);
      if (e.urge) parts.push(fill(r.urge, { value: t.log.urges[e.urge] }));
    } else if (e.type === "drink") {
      if (e.ml === null) parts.push(r.noAmount);
    } else if (e.type === "leak") {
      if (e.size) parts.push(t.log.sizes[e.size]);
      if (e.cause) parts.push(t.log.causes[e.cause]);
      if (e.changed) parts.push(r.padChanged);
    }
    return parts.join(" · ");
  }
  for (const day of shown) section(fill(r.dayName, { n: n(day.number), date: tr.longDate(day.date) }), day.entries);
  const last = days[days.length - 1];
  const morning = [last.nextWake, last.nextFirstVoid].filter((e) => e !== null);
  if (morning.length) section(r.nextMorning, morning);

  // Footer
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    const small = { size: 8.5, color: colors.muted };
    fit(input.name || r.title, PAGE.left, 822, 350, small);
    write(fill(r.page, { n: page, total }), PAGE.right, 822, { ...small, align: "right" });
  }
  return doc;
}

function drawLogo(doc: jsPDF, x: number, y: number, size: number) {
  const s = size / 100;
  const P = (px: number, py: number) => [x + px * s, y + py * s] as const;
  doc.setFillColor(colors.primary).roundedRect(x, y, size, size, 22 * s, 22 * s, "F");
  doc.setLineWidth(8 * s).setLineCap("round").setLineJoin("round");
  // Angles clockwise from the top. The night is the gold part at the bottom.
  const ring = (from: number, to: number, color: string) => {
    doc.setDrawColor(color);
    const steps = 40;
    const point = (i: number) => {
      const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
      return P(50 + 33 * Math.sin(a), 50 - 33 * Math.cos(a));
    };
    const [x0, y0] = point(0);
    const moves = Array.from({ length: steps }, (_, i) => {
      const [ax, ay] = point(i);
      const [bx, by] = point(i + 1);
      return [bx - ax, by - ay];
    });
    doc.lines(moves, x0, y0, [1, 1], "S");
  };
  ring(-135, 135, colors.surface);
  ring(160.5, 199.5, colors.gold);
  // The drop
  const [dx, dy] = P(50, 29);
  const k = (n: number) => n * s;
  doc.setFillColor(colors.gold).lines(
    [
      [k(8), k(10.5), k(14), k(18), k(14), k(25.5)],
      [0, k(7.73), k(-6.27), k(14), k(-14), k(14)],
      [k(-7.73), 0, k(-14), k(-6.27), k(-14), k(-14)],
      [0, k(-7.5), k(6), k(-15), k(14), k(-25.5)],
    ],
    dx,
    dy,
    [1, 1],
    "F",
    true,
  );
  doc.setLineCap("butt");
}

export async function makeReport(input: ReportInput): Promise<File> {
  const [{ jsPDF: PDF }, fonts] = await Promise.all([import("jspdf"), loadFonts()]);
  const blob = drawReport(PDF, fonts, input).output("blob");
  return new File([blob], `${input.tr.t.report.file}-${input.days[0].date}.pdf`, { type: "application/pdf" });
}

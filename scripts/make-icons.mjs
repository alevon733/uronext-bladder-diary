// Draws the app icons from the day ring logo: `node scripts/make-icons.mjs`. Run it again when the brand colors change.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const theme = await readFile(new URL("../src/theme.ts", import.meta.url), "utf8");
const color = (name) => theme.match(new RegExp(`${name}: "(#[0-9A-F]{6})"`))[1];
const blue = color("primary");
const gold = color("gold");

const mark = (ring, drop) => `
  <g fill="none" stroke-width="8" stroke-linecap="round">
    <path d="M26.7 73.3A33 33 0 1 1 73.3 73.3" stroke="${ring}"/>
    <path d="M39 81.1A33 33 0 0 0 61 81.1" stroke="${drop}"/>
  </g>
  <path d="M50 29C58 39.5 64 47 64 54.5a14 14 0 0 1-28 0C36 47 42 39.5 50 29Z" fill="${drop}"/>`;
const svg = (content) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512">${content}</svg>`;

const rounded = svg(`<rect width="100" height="100" rx="22" fill="${blue}"/>${mark("#FFFFFF", gold)}`);
// Phones cut their own shape out of these, so the background fills the square.
const full = (scale) =>
  svg(`<rect width="100" height="100" fill="${blue}"/><g transform="translate(${50 - 50 * scale} ${50 - 50 * scale}) scale(${scale})">${mark("#FFFFFF", gold)}</g>`);
// Android shows only the outline of a badge.
const badge = svg(mark("#FFFFFF", "#FFFFFF"));

const out = new URL("../public/icons/", import.meta.url);
await mkdir(out, { recursive: true });
const png = (source, size, name) => sharp(Buffer.from(source), { density: 300 }).resize(size, size).png().toFile(new URL(name, out).pathname);
await writeFile(new URL("icon.svg", out), rounded);
await Promise.all([
  png(rounded, 192, "icon-192.png"),
  png(rounded, 512, "icon-512.png"),
  png(full(0.78), 512, "maskable-512.png"),
  png(full(0.92), 180, "apple-touch-icon.png"),
  png(badge, 96, "badge-96.png"),
]);

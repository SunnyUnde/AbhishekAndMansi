import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The palette is read out of the stylesheet rather than copied here, so this
// measures what the page actually ships. Retune :root and this test retunes
// with it, which is the point: the 4.5:1 floor is a property of the palette,
// not of one particular set of hex values.
const css = readFileSync(new URL("../assets/style.css", import.meta.url), "utf8");

function token(name) {
  const found = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  assert.ok(found, `style.css defines no --${name}`);
  return found[1].trim();
}

function channels(name) {
  const value = token(name);
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
  const list = value.match(/^rgb\(var\(--([a-z-]+)\)\)$/);
  if (list) return token(list[1]).split(",").map((n) => Number(n.trim()));
  throw new Error(`--${name} is ${value}, which this test cannot read`);
}

// One dot of the dust field at its strongest point, laid over the page.
// The dot is what a letter can land on, so the dot is what gets measured.
function over(fg, bg, alpha) {
  return fg.map((c, i) => c * alpha + bg[i] * (1 - alpha));
}

function luminance([r, g, b]) {
  const lin = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// The alphas are read from the .dust rule for the same reason the palette is
// read from :root: nobody should be able to strengthen the dust without this
// number moving.
function dustAlpha(rgbToken) {
  const rule = css.match(/\.dust\s*{[\s\S]*?}/);
  assert.ok(rule, "style.css has no .dust rule");
  const found = rule[0].match(new RegExp(`rgba\\(var\\(--${rgbToken}\\),\\s*([0-9.]+)\\)\\s`));
  assert.ok(found, `the .dust rule has no rgba(var(--${rgbToken}), ...) layer`);
  return Number(found[1]);
}

const page = channels("page");
const cardLo = channels("card-lo");
const accent = channels("accent");
const WHITE = [255, 255, 255];
const text = channels("text");
const textSoft = channels("text-soft");
const gold = channels("gold");

const dustGold = over(gold, page, dustAlpha("gold-rgb"));
const dustText = over(text, page, dustAlpha("text-rgb"));

// Every pair of text colour and the surface under it. The text is dark, so
// the darkest stop of the card gradient is the one that decides.
const PAIRS = [
  ["names on the cover before the painting arrives", text, page],
  ["ceremony dates and countdown digits on a card", text, cardLo],
  ["ceremony names on a card", accent, cardLo],
  ["ceremony place and countdown labels on a card", textSoft, cardLo],
  ["body text on a gold dust dot", text, dustGold],
  ["shloka, address and footer on the bare page", textSoft, page],
  ["shloka and footer on a gold dust dot", textSoft, dustGold],
  ["shloka and footer on a dark dust dot", textSoft, dustText],
  ["the mantra and the passed note on a dark dust dot", accent, dustText],
  ["the language toggle", WHITE, accent],
  ["the map button", text, gold]
];

test("the paper the ink is drawn on is the page's own", () => {
  const ink = readFileSync(new URL("../assets/ink.js", import.meta.url), "utf8");
  const paper = ink.match(/vec3 paper = vec3\(([^)]+)\)/)[1].split(",").map((n) => Math.round(Number(n) * 255));
  assert.deepEqual(paper, page);
});

test("every text carrying pair measures at least 4.5:1", () => {
  const failures = [];
  for (const [what, fg, bg] of PAIRS) {
    const measured = ratio(fg, bg);
    console.log(`${measured.toFixed(2)}:1  ${what}`);
    if (measured < 4.5) failures.push(`${what} is ${measured.toFixed(2)}:1`);
  }
  assert.deepEqual(failures, [], `below the 4.5:1 floor: ${failures.join("; ")}`);
});

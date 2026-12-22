import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { DONE, NAMED, ON_SCREEN, tooSlow, playInk } from "../assets/ink.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const html = read("index.html");
const css = read("assets/style.css");
const ink = read("assets/ink.js");
const app = read("assets/app.js");
const hero = html.match(/<section class="hero"[\s\S]*?<\/section>/)[0];
const painting = hero.match(/<img class="hero__painting"[\s\S]*?>/)[0];
const files = [...painting.matchAll(/(images\/wedding\/[\w-]+\.webp) (\d+)w/g)].map(([, file, w]) => [file, Number(w)]);

test("the painting is an ordinary decorative image, finished without a script", () => {
  assert.match(painting, /\salt=""/);
  assert.equal(files.length, 3);
  for (const [file] of files) assert.ok(statSync(new URL(`../${file}`, import.meta.url)).size > 0);
  assert.match(html, /<section class="hero" aria/, "the cover is blanked in the markup; only a script may do that");
});

// Measured from the exported files: 199, 375 and 570 KB.
test("each size of the painting stays inside its weight budget", () => {
  const budget = { 720: 220e3, 1080: 400e3, 1442: 600e3 };
  for (const [file, width] of files) {
    const { size } = statSync(new URL(`../${file}`, import.meta.url));
    assert.ok(size <= budget[width], `${file} is ${size} bytes, over ${budget[width]}`);
  }
});

test("the mask has the painting's proportions, so it covers the figures it was drawn for", () => {
  const png = readFileSync(new URL("../images/wedding/figures-mask.png", import.meta.url));
  const mask = png.readUInt32BE(16) / png.readUInt32BE(20);
  const [, w, h] = painting.match(/width="(\d+)" height="(\d+)"/).map(Number);
  assert.ok(Math.abs(mask - w / h) < 0.002, `mask is ${mask}, painting is ${w / h}`);
});

test("the names turn white before the reveal ends, and it ends inside four seconds", () => {
  assert.ok(NAMED < DONE);
  assert.ok(DONE <= 4);
});

test("the painting is uncovered after the canvas is up and before the names need it", () => {
  assert.ok(ON_SCREEN > 0.1 && ON_SCREEN < NAMED);
  assert.match(ink, /if \(time >= ON_SCREEN\) hero\.classList\.remove\("is-blank"\)/);
  assert.match(ink, /function finish\(\) \{[^}]*remove\("is-blank", "is-paper"\)/, "skipping the reveal would strand a blank cover");
});

test("a phone under 20 frames a second is too slow, judged only on a full sample", () => {
  assert.equal(tooSlow(Array(20).fill(60)), true);
  assert.equal(tooSlow(Array(20).fill(17)), false);
  assert.equal(tooSlow(Array(19).fill(200)), false, "judged before the sample was full");
  assert.equal(tooSlow([200, ...Array(19).fill(17)]), false, "one slow first frame is not a slow phone");
});

// Runs the inline script from index.html against a pretend browser.
function opening({ webgl2, reduce }) {
  const classes = new Set();
  const source = hero.match(/<script>([\s\S]*?)<\/script>/)[1];
  new Function("window", "matchMedia", "document", source)(
    webgl2 ? { WebGL2RenderingContext: true } : {},
    () => ({ matches: reduce }),
    { currentScript: { parentNode: { classList: { add: (...names) => names.forEach((n) => classes.add(n)) } } } }
  );
  return [...classes];
}

test("the cover opens as blank paper only where the ink can and may run", () => {
  assert.deepEqual(opening({ webgl2: true, reduce: false }), ["is-blank", "is-paper"]);
  assert.deepEqual(opening({ webgl2: true, reduce: true }), [], "reduced motion was given the ink");
  assert.deepEqual(opening({ webgl2: false, reduce: false }), [], "a phone without WebGL2 was left on blank paper");
});

test("nothing can strand a guest on blank paper", () => {
  assert.match(html, /src="assets\/app\.js"\s+onerror="[^"]*classList\.remove\('is-blank', 'is-paper'\)"/);
  assert.match(app, /function start\(\) \{\s*(\/\/.*\s*)*playInk\(document, window\);/, "the ink no longer starts first");
});

function cover(...names) {
  const classes = new Set(names);
  const element = { classList: { contains: (n) => classes.has(n), remove: (...gone) => gone.forEach((n) => classes.delete(n)) }, querySelector: () => ({}) };
  const root = {
    querySelector: () => element,
    getElementById: () => ({}),
    createElement: () => ({ setAttribute() {}, remove() {}, getContext: () => null })
  };
  return { classes, root };
}

test("a phone that fails to start the ink gets the finished cover back", () => {
  const { classes, root } = cover("is-blank", "is-paper");
  playInk(root, { cancelAnimationFrame() {} });
  assert.deepEqual([...classes], []);
});

test("a cover that was never blanked is left alone", () => {
  const { root } = cover();
  root.createElement = () => assert.fail("a canvas was made under reduced motion");
  playInk(root, {});
});

// The rule the family would notice first: no ink, tint or half uncovered face
// on Radha and Krishna. Both ink terms and the reveal itself carry the mask.
test("every place ink is laid down is held off the deities", () => {
  assert.match(ink, /float veil = a \* 0\.55 \* \(1\.0 - deity\)/);
  assert.match(ink, /mix\(paper, ink, a \* 0\.95 \* \(1\.0 - deity\)\)/);
  assert.match(ink, /float k = min\(a, 0\.78\) \* \(1\.0 - deity\)/);
  assert.match(ink, /r = mix\(r, smoothstep\([^)]*time\), deity\)/);
  assert.match(ink, /vec2 at = art \+ wob \* 3\.0 \* \(1\.0 - deity\)/, "the colour wash ripples across the figures");
});

test("the canvas never takes a tap and is not printed", () => {
  assert.match(css, /\.ink \{[^}]*pointer-events: none/);
  assert.match(css.slice(css.indexOf("@media print")), /\.ink \{ display: none; \}/);
});

test("the borrowed simulation keeps its licence notice", () => {
  assert.match(ink, /MIT License, Copyright \(c\) 2017 Pavel Dobryakov/);
});

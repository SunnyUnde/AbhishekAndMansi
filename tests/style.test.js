import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../assets/style.css", import.meta.url), "utf8");

// The 390px wrap bug was uppercase plus 0.08em tracking in Cormorant Garamond
// turning "With the blessings of" into two awkward centred lines. Sentence
// case is the fix, so a future pass that puts the caps back should turn red.
test("section titles are not set in tracked uppercase", () => {
  const rule = css.match(/\.section__title\s*\{[^}]*\}/);
  assert.ok(rule, "no .section__title rule found");
  assert.doesNotMatch(rule[0], /text-transform:\s*uppercase/, ".section__title is uppercase again");
  const tracking = rule[0].match(/letter-spacing:\s*([\d.]+)em/);
  assert.ok(tracking, ".section__title should still state its letter-spacing explicitly");
  assert.ok(Number(tracking[1]) <= 0.02, `letter-spacing ${tracking[1]}em is too wide for a 360px phone`);
});

// The palette is allowed two hues. A token nothing uses is a name the page has
// not earned, which is how --sage got here in the first place.
test("every custom property declared in :root is used somewhere in the stylesheet", () => {
  const root = css.match(/:root\s*\{[\s\S]*?\}/);
  assert.ok(root, "no :root block found");
  const declared = [...root[0].matchAll(/(--[a-z-]+):/g)].map((m) => m[1]);
  assert.ok(declared.length > 0, "no custom properties declared");
  const unused = declared.filter((name) => !css.includes(`var(${name})`));
  assert.deepEqual(unused, [], `style.css declares tokens nothing uses: ${unused.join(", ")}`);
});

// Some Android browsers darken any page that does not opt out, which turned the
// paper brown and left a pale strip under the painting.
test("the page opts out of being darkened, or having its dates turned into links", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /<meta name="color-scheme" content="only light">/);
  assert.match(html, /<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">/);
  assert.match(css, /html \{ color-scheme: only light;/);
});

// Tiro Devanagari Marathi has one weight. Asking for another makes the browser
// smear a fake bold over the matras.
test("nothing asks for a bold the fonts do not have", () => {
  const weights = [...css.matchAll(/font-weight:\s*(\w+)|font:\s*(\d{3})\s/g)].map((m) => m[1] ?? m[2]);
  assert.deepEqual(weights.filter((w) => w !== "400"), []);
});

test("every web font the stylesheet names is loaded, and English keeps a Devanagari fallback", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const loaded = [...html.match(/css2\?([^"]+)"/)[1].matchAll(/family=([^:&]+)/g)].map((m) => m[1].replaceAll("+", " "));
  const named = new Set([...css.matchAll(/--(?:display|body|script):([^;]+);/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((f) => f[1])));
  assert.deepEqual([...named].sort(), loaded.sort());
  const english = css.match(/:root\[lang="en"\] \{[^}]*\}/)[0];
  assert.match(english, /--display:[^;]*"Rozha One"/);
  assert.match(english, /--body:[^;]*"Tiro Devanagari Marathi"/);
});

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

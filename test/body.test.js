/* npm test — no dependencies, no browser, no key. */
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path"), vm = require("vm");
const pub = (f) => path.join(__dirname, "..", "public", f), read = (f) => fs.readFileSync(pub(f), "utf8");
const Hand = require(pub("hand-mesh.js")), Notes = require(pub("body-notes.js"));
const COPY = vm.runInNewContext(read("copy.js") + "\nCOPY"), KIND = vm.runInNewContext(read("copy.js") + "\nBODY_KINDNESS");
const mesh = Hand.build(0.3);
const note = (over, day) => Notes.make({ studentId: "mei", hand: "left", area: "wrist-back", level: "mild", areas: Hand.IDS, ...over }, new Date(2026, 11, day || 20, 15));

test("the hand is one closed surface, facing outwards", () => {
  const edges = new Map(); let volume = 0;
  const p = (i) => mesh.position.subarray(i * 3, i * 3 + 3);
  for (let i = 0; i < mesh.index.length; i += 3) {
    const t = mesh.index.subarray(i, i + 3);
    for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; edges.set(`${a}>${b}`, (edges.get(`${a}>${b}`) || 0) + 1); }
    const [a, b, c] = [p(t[0]), p(t[1]), p(t[2])];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  for (const k of edges.keys()) { const [a, b] = k.split(">"); assert.ok(edges.has(`${b}>${a}`), "hole at " + k); }
  assert.ok(volume > 0);
  assert.ok(mesh.position.every(Number.isFinite) && mesh.normal.every(Number.isFinite));
});
test("every area can be tapped, and has wording and a rest step", () => {
  const size = Hand.IDS.map(() => 0);
  mesh.zone.forEach((z) => size[z]++);
  Hand.IDS.forEach((id, i) => { assert.ok(size[i] > 40, `${id} is too small: ${size[i]}`); assert.ok(KIND[COPY.body.areas[id].rest], id); });
  assert.deepEqual(Object.keys(COPY.body.areas).sort(), [...Hand.IDS].sort());
});
test("areas are where a hand has them", () => {
  const at = { thumb: [6.9, 8.5, 1.2], index: [3.5, 14, 1], middle: [1.1, 16, 1], ring: [-1.5, 15, 1], little: [-3.8, 12.5, 1], "thumb-base": [3, 3, 2.3], "little-side": [-2.5, 4, 1.8], palm: [0, 6, 1.1], back: [0, 6, -1.2], "wrist-palm": [0, 0, 1.3], "wrist-back": [0, 0, -1.3], "forearm-palm": [0, -8, 2], "forearm-back": [0, -8, -2] };
  for (const [id, p] of Object.entries(at)) { // the nearest point of the real surface: what a tap would hit
    let best = 1e9, zone = -1;
    for (let v = 0; v < mesh.zone.length; v++) { const d = Math.hypot(...p.map((q, k) => mesh.position[v * 3 + k] - q)); if (d < best) { best = d; zone = mesh.zone[v]; } }
    assert.ok(best < 0.8, `${id}: no surface near ${p}`); assert.equal(Hand.IDS[zone], id);
  }
});
test("a note needs a real hand, area and level", () => {
  const n = note();
  assert.equal(n.level, "mild"); assert.equal(n.sharedId, null);
  for (const bad of [{ hand: "foot" }, { area: "nose" }, { level: null }]) assert.equal(note(bad), null);
});
test("one mild or moderate note is a practice check; a severe one asks for a grown-up", () => {
  for (const [level, kind] of [["mild", "check"], ["moderate", "check"], ["severe", "grownup"]]) { const n = note({ level }); assert.equal(Notes.flagFor(n, [n]).kind, kind); }
});
test("the same spot on three different days in two weeks asks for a grown-up", () => {
  const a = note({}, 10), b = note({}, 15), c = note({}, 20);
  assert.equal(Notes.flagFor(c, [a, b, c]).returning, true);
  assert.equal(Notes.flagFor(b, [a, b, c]).returning, false, "an older note is judged on what came before it");
  assert.equal(Notes.flagFor(c, [note({}, 20), note({}, 20), c]).returning, false, "same day counts once");
  assert.equal(Notes.flagFor(c, [note({}, 6), b, c]).returning, false, "15 days ago is too old");
  assert.equal(Notes.flagFor(c, [note({ hand: "right" }, 10), b, c]).returning, false, "the other hand is another spot");
  assert.equal(Notes.flagFor(c, [note({ studentId: "x" }, 10), b, c]).returning, false, "other students never count");
});
test("wording never diagnoses, scolds or judges", () => {
  const B = COPY.body, all = JSON.stringify(B, (k, v) => (typeof v === "function" ? v("x", "y", "z", "d") : v)).toLowerCase();
  for (const w of ["tendonitis", "tendinitis", "carpal", "rsi", "strain", "injur", "diagnos", "you have ", "wrong", "incorrect", "failed", "should have", "streak", "logged", "tracked", "lazy"]) assert.ok(!new RegExp(`\\b${w}`).test(all), w);
  assert.match(B.persists, /teacher and a grown-up/); assert.doesNotMatch(B.persistsSelf, /teacher/);
});
test("pain stays out of the developer counts and off the network", () => {
  const code = ["body-page.js", "body-notes.js", "hand-view.js"].map(read).join("").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(code, /bumpDev|devEvents|fetch\(|XMLHttpRequest|sendBeacon|https?:/);
});
test("Three.js is bundled with its MIT licence", () => {
  assert.match(read("vendor/three.min.js").slice(0, 200), /SPDX-License-Identifier: MIT/);
  assert.match(read("vendor/three.LICENSE.txt"), /The MIT License/);
});

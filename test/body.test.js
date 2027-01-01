/* npm test — no dependencies, no browser, no key. */
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path"), vm = require("vm");
const pub = (f) => path.join(__dirname, "..", "public", f), read = (f) => fs.readFileSync(pub(f), "utf8");
const Body = require(pub("body-mesh.js")), Notes = require(pub("body-notes.js"));
const COPY = vm.runInNewContext(read("copy.js") + "\nCOPY"), KIND = vm.runInNewContext(read("copy.js") + "\nBODY_KINDNESS");
const VIEWS = Object.keys(Body.VIEWS), bytes = (v) => { const b = fs.readFileSync(pub(`models/${v}.bin`)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, mesh = Object.fromEntries(VIEWS.map((v) => [v, Body.read(bytes(v))]));
const IDS = VIEWS.flatMap((v) => Body.VIEWS[v].IDS), limbOf = (a) => (COPY.body.groups[COPY.body.areas[a].group].view === "back" ? "back" : "arm");
const flagFor = (n, all) => Notes.flagFor(n, all, limbOf);
const note = (over, day) => Notes.make({ studentId: "mei", hand: "left", area: "wrist-back", level: "mild", areas: IDS, ...over }, new Date(2026, 11, day || 20, 15));

test("hand, arm and back are each closed, smooth surfaces, facing outwards", () => {
  for (const v of VIEWS) {
    const m = mesh[v], edges = new Set(), ids = new Map(), at = [], shown = []; let volume = 0, rough = 0;
    const p = (i) => m.position.subarray(i * 3, i * 3 + 3), nn = (i) => m.normal.subarray(i * 3, i * 3 + 3), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (let i = 0; i < m.count; i++) { const k = p(i).join(); if (!ids.has(k)) ids.set(k, ids.size); at[i] = ids.get(k); shown[at[i]] = m.look[i * 4 + 3]; } // borders are stored once per spot: join them again
    for (let i = 0; i < m.index.length; i += 3) {
      const t = m.index.subarray(i, i + 3), [a, b, c] = [p(t[0]), p(t[1]), p(t[2])], q = [...t].map((k) => at[k]);
      assert.ok(m.zone[t[0]] === m.zone[t[1]] && m.zone[t[1]] === m.zone[t[2]], "a triangle belongs to one spot");
      for (let k = 0; k < 3; k++) { if (q[k] !== q[(k + 1) % 3]) edges.add(`${q[k]}>${q[(k + 1) % 3]}`); if (dot(nn(t[k]), nn(t[(k + 1) % 3])) < 0.7) rough++; }
      volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
    let holes = 0; for (const k of edges) { const [a, b] = k.split(">"); if (!edges.has(`${b}>${a}`) && shown[a] > 0) holes++; } // open only where it has faded to nothing
    assert.equal(holes, 0, v); assert.ok(volume > 0, v); assert.ok(m.position.every(Number.isFinite) && m.normal.every(Number.isFinite), v);
    assert.ok(rough / m.index.length < 0.004, `${v}: ${rough} sharp edges`);
  }
});
test("cropped ends fade out, and every spot has plenty of skin that hasn't faded", () => {
  for (const v of VIEWS) {
    const m = mesh[v], solid = {}; let top = 0, n = 0;
    for (let i = 0; i < m.count; i++) { const y = m.position[i * 3 + 1], f = m.look[i * 4 + 3]; if (f > 0.5) solid[m.zone[i]] = (solid[m.zone[i]] || 0) + 1; if (v === "back" && y > 58) { top = Math.max(top, f); n++; } }
    Body.VIEWS[v].IDS.forEach((id, k) => assert.ok(solid[k] > 100, `${id}: ${solid[k]}`));
    if (v === "back") assert.ok(n > 0 && top < 0.02, "the neck fades to nothing: there is no head");
  }
});
test("the model files are what models/shapes.js describes", () => {
  const { bake } = require("../models/bake.js"); // the quickest one to make; npm run build:body makes all three
  assert.ok(bake("back").equals(fs.readFileSync(pub("models/back.bin"))), "run npm run build:body");
});
test("every spot is on its model, on both sides of the back, and has wording in the right view", () => {
  for (const v of VIEWS) {
    const { LABELS } = Body.VIEWS[v], size = {}, m = mesh[v];
    m.zone.forEach((z, i) => { const k = LABELS[z] + (v === "back" ? (m.position[i * 3] < 0 ? ":left" : ":right") : ""); size[k] = (size[k] || 0) + 1; });
    for (const id of Body.VIEWS[v].IDS) {
      for (const k of v === "back" ? [id + ":left", id + ":right"] : [id]) assert.ok(size[k] > 120, `${k} is too small: ${size[k]}`);
      const a = COPY.body.areas[id], g = COPY.body.groups[a.group];
      assert.equal(g.view, v, id); assert.ok(a.name && g.look && KIND[g.rest], id);
    }
  }
  const offered = Object.keys(COPY.body.areas).filter((k) => !COPY.body.areas[k].old);
  assert.deepEqual(offered.sort(), [...IDS].sort(), "the list offers exactly the spots on the models");
  const names = offered.map((k) => COPY.body.areas[k].name); assert.equal(new Set(names).size, names.length, "no two spots share a name");
});
test("spots are where a body has them", () => {
  const at = {
    hand: { thumb: [6.9, 8.5, 1.2], ring: [-1.5, 15, 1], di1: [3.4, 5.5, -1.1], di2: [1.5, 6.5, -1.3], di3: [0, 6.5, -1.3], di4: [-1.6, 6.5, -1.2], apb: [3.6, 2.6, 2.2], fpb: [2.3, 3.6, 2.2], adp: [1.4, 5, 1.2], adm: [-3.6, 3.5, 1], fdm: [-2, 3.5, 1.9], lum2: [2.7, 7.4, 1], lum3: [0.9, 7.4, 1.1], lum4: [-0.9, 7.4, 1], lum5: [-2.7, 7, 1], "mid-palm": [-0.3, 4.5, 1.2], "wrist-back": [0, -1, -1.4], "wrist-palm": [0, -1, 1.4], "wrist-thumb": [2.5, -1, 0], "wrist-little": [-2.5, -1, 0] },
    // palm side from thumb to little finger: fcr, fds, fcu. Back: ecrl, ecrb, ed, ecu
    arm: { fcr: [0.5, -7, 2.6], fds: [-1.5, -7, 2.2], fcu: [-2.8, -8, 0.7], fdp: [-2.8, -9, -1], brachioradialis: [2.5, -10, 1.6], ecrl: [3.2, -10, 0.1], ecrb: [3, -10, -1.3], ed: [1, -10, -3], ecu: [-1.3, -10, -2.9], supinator: [2.7, -14, -2], pronator: [0.2, -13, 3.2], fpl: [1.8, -4, 1.6], "thumb-ext": [2.3, -4, -0.3], "elbow-inner": [-3.4, -17, 0], "elbow-outer": [3.3, -17, 0], "elbow-back": [0, -17, -3], "elbow-front": [0, -17, 3], biceps: [0, -26, 4], brachialis: [3.2, -23, 0.3], "tri-medial": [0, -22, -3.4], "tri-lateral": [2, -30, -3.6], "tri-long": [-2, -30, -3.6] },
    back: { "upper-trap": [9, 43, 3], levator: [5.5, 46, 2.5], rhomboids: [3.5, 33, 9], "lower-trap": [2, 21, 9], infraspinatus: [10, 34, 7], teres: [11, 27.5, 6], "delt-rear": [17, 36, 5], "delt-side": [22, 35, 0], "delt-front": [17, 36, -5], lat: [9, 17, 7.5], "low-back": [3, 4, 7], "low-back-side": [9, 2, 6] },
  };
  for (const v of VIEWS) {
    assert.deepEqual(Body.VIEWS[v].IDS.filter((id) => !at[v][id]), v === "hand" ? ["index", "middle", "little"] : []);
    for (const [id, p] of Object.entries(at[v])) for (const flip of v === "back" ? [1, -1] : [1]) { // the nearest point of the real surface: what a tap would hit
      const m = mesh[v], q = [p[0] * flip, p[1], p[2]]; let best = 1e9, zone = -1;
      for (let i = 0; i < m.zone.length; i++) { const d = Math.hypot(m.position[i * 3] - q[0], m.position[i * 3 + 1] - q[1], m.position[i * 3 + 2] - q[2]); if (d < best) { best = d; zone = m.zone[i]; } }
      assert.ok(best < (v === "back" ? 3 : 1), `${id}: no surface near ${q} (${best.toFixed(2)})`); assert.equal(Body.VIEWS[v].LABELS[zone], id);
    }
  }
});
test("a note needs a real hand, area and level", () => {
  const n = note();
  assert.equal(n.level, "mild"); assert.equal(n.sharedId, null);
  for (const bad of [{ hand: "foot" }, { area: "nose" }, { level: null }, { feels: ["burning"] }]) assert.equal(note(bad), null);
});
test("feelings are optional, several can be kept, and they come back in a fixed order", () => {
  assert.deepEqual(note().feels, []);
  assert.deepEqual(note({ feels: ["locked", "tight", "locked"] }).feels, ["tight", "locked"]);
  assert.deepEqual(Object.keys(COPY.body.feels), Notes.FEELS);
});
test("what asks for a grown-up: a severe note, or one that feels numb or sharp", () => {
  const kind = (o) => { const n = note(o); return flagFor(n, [n]).kind; };
  for (const level of ["mild", "moderate"]) for (const feels of [[], ["sore"], ["tight", "locked"]]) assert.equal(kind({ level, feels }), "check");
  for (const o of [{ level: "severe" }, { feels: ["numb"] }, { feels: ["sore", "sharp"] }]) assert.equal(kind(o), "grownup");
  const old = { ...note({}), area: "forearm-back" }; delete old.feels; // a note from the first version
  assert.equal(flagFor(old, [old]).kind, "check");
});
test("three different days in two weeks asks for a grown-up, even when the spot moves", () => {
  const a = note({ area: "ed" }, 10), b = note({ area: "di3" }, 15), c = note({ area: "wrist-back" }, 20);
  assert.equal(flagFor(c, [a, b, c]).returning, true, "forearm, back of the hand and wrist are one arm");
  assert.equal(flagFor(b, [a, b, c]).returning, false, "an older note is judged on what came before it");
  assert.equal(flagFor(c, [note({}, 20), note({}, 20), c]).returning, false, "same day counts once");
  assert.equal(flagFor(c, [note({}, 6), b, c]).returning, false, "15 days ago is too old");
  assert.equal(flagFor(c, [note({ hand: "right" }, 10), b, c]).returning, false, "the other side is separate");
  assert.equal(flagFor(c, [note({ area: "levator" }, 10), b, c]).returning, false, "the back is separate from the arm");
  assert.equal(flagFor(c, [note({ studentId: "x" }, 10), b, c]).returning, false, "other students never count");
});
test("wording never diagnoses, scolds or judges", () => {
  const B = COPY.body, all = JSON.stringify(B, (k, v) => (typeof v === "function" ? v("x", "y", "z", "d") : v)).toLowerCase();
  for (const w of ["tendonitis", "tendinitis", "carpal", "rsi", "strain", "injur", "diagnos", "you have ", "wrong", "incorrect", "failed", "should have", "streak", "logged", "tracked", "lazy"]) assert.ok(!new RegExp(`\\b${w}`).test(all), w);
  assert.match(B.persists, /teacher and a grown-up/); assert.doesNotMatch(B.persistsSelf, /teacher/);
});
test("pain stays out of the developer counts and off the network (the page only loads its own models)", () => {
  const code = ["body-page.js", "body-notes.js", "body-view.js", "body-mesh.js"].map(read).join("").replace("fetch(`models/${name}.bin`)", "").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(code, /bumpDev|devEvents|fetch\(|XMLHttpRequest|sendBeacon|https?:/);
});
test("Three.js is bundled with its MIT licence", () => {
  assert.match(read("vendor/three.min.js").slice(0, 200), /SPDX-License-Identifier: MIT/);
  assert.match(read("vendor/three.LICENSE.txt"), /The MIT License/);
});

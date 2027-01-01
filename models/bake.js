/* =====================================================================
 *  Notice — bakes the body models:  npm run build:body
 *  Turns each shape in shapes.js into a smooth mesh and writes
 *  public/models/<view>.bin, which the browser loads as it is.
 * ===================================================================== */
const fs = require("fs"), path = require("path");
const { clamp, smooth, gradient, settle } = require("./sculpt");
const SHAPES = require("./shapes"), { VIEWS, HEADER, STRIDE } = require("../public/body-mesh.js");

function bake(view) {
  const V = SHAPES[view], LABELS = VIEWS[view].LABELS, base = V.shape, spots = V.spots, paired = VIEWS[view].paired;
  const ids = Object.keys(spots).map((id) => { if (!LABELS.includes(id)) throw new Error("unknown spot " + id); return LABELS.indexOf(id); }), list = Object.values(spots);

  /* which spot, and how far from its border */
  function spotAt(px, y, z) {
    const x = paired ? Math.abs(px) : px; let s1 = 1e9, s2 = 1e9, k1 = 0, k2 = 0;
    for (let k = 0; k < list.length; k++) { let s = 1e9; for (const f of list[k]) s = Math.min(s, f(x, y, z)); if (s < s1) { s2 = s1; k2 = k1; s1 = s; k1 = k; } else if (s < s2) { s2 = s; k2 = k; } }
    return { k: k1, other: k2, edge: (s2 - s1) / 2 };
  }
  const scoreOf = (k, px, y, z) => { const x = paired ? Math.abs(px) : px; let s = 1e9; for (const f of list[k]) s = Math.min(s, f(x, y, z)); return s; };
  const plain = new Set(["none", "to-hand", "to-arm"].map((id) => Object.keys(spots).indexOf(id)).filter((k) => k >= 0));
  const pale = Object.keys(spots).map((id, k) => (VIEWS[view].TENDON.has(id) || !VIEWS[view].IDS.includes(id) ? k : -1)).filter((k) => k >= 0);
  /* how red and raised the muscle is here: 1 in the belly, 0 at tendons and beyond its own width */
  function bellyAt(px, y, z, k, info) {
    const x = paired ? Math.abs(px) : px; let best = 1e9, out = {};
    for (const f of list[k]) { const o = {}, s = f(x, y, z, o); if (s < best) { best = s; out = o; } }
    if (info) Object.assign(info, out);
    return clamp(out.belly) * (1 - smooth(1, 1 + V.soft, out.dist / Math.max(out.width, 0.05) - 0.35));
  }
  /* 0 where muscle meets skin or tendon, 1 further in: it melts instead of stopping */
  const melt = (x, y, z, k) => smooth(0, V.groove * 1.6, (Math.min(...pale.map((j) => scoreOf(j, x, y, z))) - scoreOf(k, x, y, z)) / 2);
  function muscle(x, y, z) { // the finished surface: the base form with every muscle raised
    const d = base(x, y, z) + (V.detail ? V.detail(x, y, z) : 0), s = spotAt(x, y, z); if (pale.includes(s.k)) return d;
    return d - V.raise * bellyAt(x, y, z, s.k) * melt(x, y, z, s.k) * (1 - Math.exp(-((s.edge / V.groove) ** 2)));
  }

  /* 1. the base surface on a grid ("surface nets") */
  const { lo, hi, step } = V, n = lo.map((v, i) => Math.ceil((hi[i] - v) / step) + 1), sx = 1, sy = n[0], sz = n[0] * n[1];
  const grid = new Float32Array(sz * n[2]), B = 4, skip = B * step * 1.7 + V.reach;
  for (let k0 = 0; k0 < n[2]; k0 += B) for (let j0 = 0; j0 < n[1]; j0 += B) for (let h0 = 0; h0 < n[0]; h0 += B) {
    const mid = base(lo[0] + (h0 + B / 2) * step, lo[1] + (j0 + B / 2) * step, lo[2] + (k0 + B / 2) * step), far = Math.abs(mid) > skip;
    for (let k = k0; k < Math.min(k0 + B, n[2]); k++) for (let j = j0; j < Math.min(j0 + B, n[1]); j++) for (let h = h0; h < Math.min(h0 + B, n[0]); h++)
      grid[h + j * sy + k * sz] = far ? mid : base(lo[0] + h * step, lo[1] + j * step, lo[2] + k * step);
  }
  const cell = new Int32Array(grid.length).fill(-1), P = [], tri = [];
  const corners = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy], at = (c) => [c & 1, (c >> 1) & 1, c >> 2];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let h = 0; h < n[0] - 1; h++) {
    const i = h + j * sy + k * sz; let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of edges) {
      const va = grid[i + corners[a]], vb = grid[i + corners[b]]; if (va < 0 === vb < 0) continue;
      const t = va / (va - vb), A = at(a), C = at(b); x += A[0] + (C[0] - A[0]) * t; y += A[1] + (C[1] - A[1]) * t; z += A[2] + (C[2] - A[2]) * t; m++;
    }
    if (m) { cell[i] = P.length; P.push([lo[0] + (h + x / m) * step, lo[1] + (j + y / m) * step, lo[2] + (k + z / m) * step]); }
  }
  const quads = [], quad = (...q) => quads.push(q);
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let h = 1; h < n[0] - 1; h++) {
    const i = h + j * sy + k * sz, inside = grid[i] < 0;
    if (inside !== grid[i + sx] < 0) quad(cell[i - sy - sz], cell[i - sz], cell[i - sy], cell[i], !inside);
    if (inside !== grid[i + sy] < 0) quad(cell[i - sx - sz], cell[i - sx], cell[i - sz], cell[i], !inside);
    if (inside !== grid[i + sz] < 0) quad(cell[i - sx - sy], cell[i - sy], cell[i - sx], cell[i], !inside);
  }
  for (let i = 0; i < P.length; i++) P[i] = settle(base, P[i]);
  const N = P.map((p) => gradient(muscle, ...p, step * 0.7).n), same = (a, b) => N[a][0] * N[b][0] + N[a][1] * N[b][1] + N[a][2] * N[b][2];
  for (const [a, b, c, d, flip] of quads) { // split each square along the way the surface runs, so ridges stay smooth
    const t = same(b, c) >= same(a, d) ? [[a, b, c], [b, d, c]] : [[a, b, d], [a, d, c]];
    for (const [x, y, z] of t) tri.push(flip ? [x, z, y] : [x, y, z]);
  }

  /* 2. cut every triangle exactly where one spot meets the next */
  const spot = P.map((p) => spotAt(...p).k), sideOf = (p) => (paired && p[0] < 0 ? 1 : 0), cuts = new Map(), faces = []; // faces: [a, b, c, spot]
  function cut(a, b) {
    const key = a < b ? a + "_" + b : b + "_" + a; if (cuts.has(key)) return cuts.get(key);
    const ka = spot[a], kb = spot[b]; let t0 = 0, t1 = 1; const A = P[a], C = P[b], p = (t) => A.map((v, k) => v + (C[k] - v) * t);
    for (let i = 0; i < 14; i++) { const t = (t0 + t1) / 2, q = p(t); if (scoreOf(ka, ...q) < scoreOf(kb, ...q)) t0 = t; else t1 = t; }
    P.push(settle(base, p(t0))); spot.push(-1); cuts.set(key, P.length - 1); return P.length - 1;
  }
  for (const [a, b, c] of tri) {
    const s = [spot[a], spot[b], spot[c]];
    if (s[0] === s[1] && s[1] === s[2]) { faces.push([a, b, c, s[0]]); continue; }
    let v = [a, b, c];
    if (s[0] !== s[1] && s[1] !== s[2] && s[0] !== s[2]) { // three spots meet
      const ab = cut(a, b), bc = cut(b, c), ca = cut(c, a); P.push(settle(base, [0, 1, 2].map((k) => (P[ab][k] + P[bc][k] + P[ca][k]) / 3))); spot.push(-1); const m = P.length - 1;
      faces.push([a, ab, m, s[0]], [a, m, ca, s[0]], [b, bc, m, s[1]], [b, m, ab, s[1]], [c, ca, m, s[2]], [c, m, bc, s[2]]); continue;
    }
    while (spot[v[1]] !== spot[v[2]]) v = [v[1], v[2], v[0]]; // v[0] is the odd one out
    const ab = cut(v[0], v[1]), ca = cut(v[2], v[0]);
    faces.push([v[0], ab, ca, spot[v[0]]], [ab, v[1], v[2], spot[v[1]]], [ab, v[2], ca, spot[v[1]]]);
  }

  faces.sort((a, b) => (Object.keys(spots)[a[3]] === "to-arm") - (Object.keys(spots)[b[3]] === "to-arm")); // drawn last, so the body shows through where an arm fades

  /* 3. corners on a border are kept once per spot, so colours never bleed across */
  const corner = new Map(), out = [], index = [];
  for (const [a, b, c, k] of faces) for (const v of [a, b, c]) {
    const key = v * 64 + k; if (!corner.has(key)) { corner.set(key, out.length); out.push([v, k]); }
    index.push(corner.get(key));
  }
  const fine = P.map((p) => { const q = settle(muscle, p, 5); return { q, n: gradient(muscle, ...q, step * 0.9).n }; });

  /* 4. write it down */
  const box = [0, 1, 2].map((k) => [Math.min(...fine.map((f) => f.q[k])), Math.max(...fine.map((f) => f.q[k]))]);
  const count = out.length, buf = new ArrayBuffer(HEADER + count * STRIDE + index.length * (count > 65535 ? 4 : 2)), d = new DataView(buf);
  d.setUint32(0, count, true); d.setUint32(4, index.length, true); box.flat().forEach((v, i) => d.setFloat32(8 + i * 4, v, true));
  out.forEach(([v, k], i) => {
    const { q, n: nn } = fine[v], o = HEADER + i * STRIDE, info = {};
    for (let a = 0; a < 3; a++) { d.setUint16(o + a * 2, Math.round(((q[a] - box[a][0]) / (box[a][1] - box[a][0])) * 65535), true); d.setInt16(o + 6 + a * 2, Math.round(nn[a] * 32767), true); }
    const raw = spotAt(...q), edge = raw.k === k ? raw.edge : 0; let belly = plain.has(k) ? 0 : bellyAt(...q, k, info);
    if (belly) belly *= melt(...q, k);
    let ao = 0, norm = 0; for (let s = 1; s <= 6; s++) { const h = V.shade * s * s * 0.06, w = 1 / (1 + s * 0.35); ao += w * clamp((h - base(q[0] + nn[0] * h, q[1] + nn[1] * h, q[2] + nn[2] * h)) / h); norm += w; }
    let across = 0;
    if (info.dir) { // signed distance from the middle of the stroke, in muscle widths
      const sx = paired && q[0] < 0 ? -1 : 1, r = [q[0] * sx - info.at[0], q[1] - info.at[1], q[2] - info.at[2]], m = [nn[0] * sx, nn[1], nn[2]], t = info.dir, tl = Math.hypot(...t) || 1;
      across = ((t[1] * m[2] - t[2] * m[1]) * r[0] + (t[2] * m[0] - t[0] * m[2]) * r[1] + (t[0] * m[1] - t[1] * m[0]) * r[2]) / tl / Math.max(info.width, V.groove * 0.8);
    }
    d.setInt16(o + 12, Math.round(clamp(across / 8, -1, 1) * 32767), true);
    [k === undefined ? 0 : ids[k], (1 - ao / norm) * 255, clamp(edge / (V.groove * 3)) * 255, belly * 255, V.fade(...q) * 255, V.nail ? V.nail(...q) * 255 : 0].forEach((b, a) => d.setUint8(o + 14 + a, Math.round(clamp(b, 0, 255))));
  });
  const at0 = HEADER + count * STRIDE; index.forEach((v, i) => (count > 65535 ? d.setUint32(at0 + i * 4, v, true) : d.setUint16(at0 + i * 2, v, true)));
  return Buffer.from(buf);
}

if (require.main === module) for (const view of process.argv[2] ? [process.argv[2]] : Object.keys(VIEWS)) {
  const t = Date.now(), b = bake(view); fs.writeFileSync(path.join(__dirname, "..", "public", "models", view + ".bin"), b);
  console.log(view.padEnd(5), b.readUInt32LE(0), "corners", b.readUInt32LE(4) / 3, "triangles", Math.round(b.length / 1024) + " KB", ((Date.now() - t) / 1000).toFixed(1) + "s");
}
module.exports = { bake };

/* =====================================================================
 *  Notice — a small sculpting tool for the body models.
 *  A body is a set of SWEEPS: curved forms with an oval cross-section that
 *  swells and tapers along its length, blended into one smooth surface.
 *  A spot is a set of STROKES: a curve drawn along the muscle, with a
 *  width. Each point of the skin belongs to the nearest stroke, so borders
 *  come out curved and tapering. The same strokes raise each muscle
 *  slightly, leave a soft groove between neighbours, and give the
 *  direction of the fine fibre lines.
 *  Everything here is maths: no scanned, downloaded or traced model.
 * ===================================================================== */
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/* joins two surfaces with a soft fillet of size k */
const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k * (1 / 6); };

/* a smooth curve through rows of numbers */
function curve(rows, per = 14) {
  if (rows.length === 1) return [rows[0], rows[0]];
  const out = [], n = rows.length, at = (i) => rows[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < per + (i === n - 2); k++) {
    const t = k / per, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  return out;
}

/* rows: [x, y, z, half width, half depth]. Width runs across (away from `depthAxis`).
   Returns the distance to the form's surface (approximate, smooth, exact sign). */
function sweep(rows, { depth = [0, 0, 1], square = 2 } = {}) {
  const pts = curve(rows.map((r) => (r.length < 5 ? [r[0], r[1], r[2], r[3], r[3]] : r)));
  const box = [0, 1, 2].map((k) => [Math.min(...pts.map((p) => p[k] - Math.max(p[3], p[4]))), Math.max(...pts.map((p) => p[k] + Math.max(p[3], p[4])))]);
  const seg = pts.slice(0, -1).map((a, i) => {
    const b = pts[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9, len = Math.sqrt(len2), t = d.map((v) => v / len);
    let s = [t[1] * depth[2] - t[2] * depth[1], t[2] * depth[0] - t[0] * depth[2], t[0] * depth[1] - t[1] * depth[0]]; const sl = Math.hypot(...s) || 1; s = s.map((v) => v / sl);
    return { a, b, d, len2, t, s, n: [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]] };
  });
  return (x, y, z) => {
    const bx = Math.max(box[0][0] - x, 0, x - box[0][1]), by = Math.max(box[1][0] - y, 0, y - box[1][1]), bz = Math.max(box[2][0] - z, 0, z - box[2][1]), away = Math.hypot(bx, by, bz);
    if (away > 5) return away;
    let best = 1e18, hit = null, u = 0;
    for (const g of seg) {
      const raw = ((x - g.a[0]) * g.d[0] + (y - g.a[1]) * g.d[1] + (z - g.a[2]) * g.d[2]) / g.len2, t = raw < 0 ? 0 : raw > 1 ? 1 : raw;
      const e = (x - g.a[0] - g.d[0] * t) ** 2 + (y - g.a[1] - g.d[1] * t) ** 2 + (z - g.a[2] - g.d[2] * t) ** 2;
      if (e < best) { best = e; hit = g; u = t; }
    }
    const { a, b, d, s, n, t } = hit, q = [x - a[0] - d[0] * u, y - a[1] - d[1] * u, z - a[2] - d[2] * u];
    const w = mix(a[3], b[3], u), h = mix(a[4], b[4], u), m = Math.min(w, h);
    const qs = Math.abs(q[0] * s[0] + q[1] * s[1] + q[2] * s[2]), qn = Math.abs(q[0] * n[0] + q[1] * n[1] + q[2] * n[2]), qt = q[0] * t[0] + q[1] * t[1] + q[2] * t[2];
    const k0 = ((qs / w) ** square + (qn / h) ** square + Math.abs(qt / m) ** square) ** (1 / square);
    if (k0 < 1e-6) return -m;
    const k1 = Math.hypot(qs / (w * w), qn / (h * h), qt / (m * m));
    return (k0 * (k0 - 1)) / k1;
  };
}

/* strokes: rows [x, y, z, width, belly]. belly 1 = red muscle, 0 = pale tendon. */
function stroke(rows) {
  const pts = curve(rows, 10), seg = pts.slice(0, -1).map((a, i) => { const b = pts[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return { a, b, d, len2: d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9 }; });
  return (x, y, z, out) => {
    let best = 1e18;
    for (const g of seg) {
      const t = clamp(((x - g.a[0]) * g.d[0] + (y - g.a[1]) * g.d[1] + (z - g.a[2]) * g.d[2]) / g.len2);
      const e = Math.sqrt((x - g.a[0] - g.d[0] * t) ** 2 + (y - g.a[1] - g.d[1] * t) ** 2 + (z - g.a[2] - g.d[2] * t) ** 2), w = mix(g.a[3], g.b[3], t), s = e - w;
      if (s < best) { best = s; if (out) { out.dist = e; out.width = w; out.belly = mix(g.a[4], g.b[4], t); out.at = [g.a[0] + g.d[0] * t, g.a[1] + g.d[1] * t, g.a[2] + g.d[2] * t]; out.dir = g.d; } }
    }
    return best;
  };
}

function gradient(f, x, y, z, e = 0.03) {
  const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], len = Math.hypot(...g) || 1;
  return { n: g.map((v) => v / len), len: len / (2 * e) };
}
/* slides a point onto the surface */
function settle(f, p, times = 6) {
  let [x, y, z] = p;
  for (let i = 0; i < times; i++) { const d = f(x, y, z); if (Math.abs(d) < 1e-4) break; const { n, len } = gradient(f, x, y, z), s = clamp(d / Math.max(len, 0.35), -1, 1); x -= n[0] * s; y -= n[1] * s; z -= n[2] * s; }
  return [x, y, z];
}
/* walks from outside towards `to` until it meets the surface */
function cast(f, from, to) {
  for (let t = 0; t <= 1; t += 0.002) { const p = from.map((v, k) => mix(v, to[k], t)); if (f(...p) < 0) return settle(f, p); }
  throw new Error("nothing there: " + from);
}

module.exports = { mix, clamp, smooth, blend, curve, sweep, stroke, gradient, settle, cast };

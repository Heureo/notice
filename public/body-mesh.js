/* =====================================================================
 *  Notice — the hand, arm and back, generated from code.
 *  Original, simplified shapes: no scanned, downloaded or traced model is
 *  used (see CREDITS.md). Each is a few rounded forms, blended together,
 *  then turned into one mesh ("surface nets"). Every corner of the mesh is
 *  labelled with the spot it belongs to. The labels sit where each muscle
 *  is nearest the skin; they are a guide, not exact anatomy.
 *  No Three.js here, so Node can test it.
 *
 *  Units are roughly centimetres (the arm is shortened). Hand and arm are
 *  a RIGHT one, raised: palm towards +z, fingers up (+y), thumb towards
 *  +x; the view mirrors them for the left. The back faces +z, so +x is
 *  the student's own right side.
 * ===================================================================== */
const BodyMesh = (() => {
  /* ---------- Tools ---------- */
  const near = { t: 0 };
  /* distance to a tapered capsule; near.t says how far along it we are */
  function cone(x, y, z, a, b, ra, rb) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const raw = ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz);
    const t = Math.min(1, Math.max(0, raw));
    near.t = raw;
    return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - ra - (rb - ra) * t;
  }
  const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const join = (d, list, x, y, z, k) => { for (const c of list) d = blend(d, cone(x, y, z, ...c), k); return d; };
  const mix = (a, b, t) => a + (b - a) * t;
  const around = (x, z) => (Math.atan2(x, z) * 180) / Math.PI; // 0 = palm side, 90 = thumb side, ±180 = back, -90 = little-finger side

  /* ---------- Hand ---------- */
  const hand = (() => {
    const IDS = ["thumb", "index", "middle", "ring", "little", "di1", "di2", "di3", "di4", "apb", "fpb", "adp", "adm", "fdm", "lum2", "lum3", "lum4", "lum5", "mid-palm", "wrist-palm", "wrist-back", "wrist-thumb", "wrist-little"];
    const TENDON = new Set(["thumb", "index", "middle", "ring", "little", "mid-palm", "wrist-palm", "wrist-back", "wrist-thumb", "wrist-little"]);
    // finger: knuckle → joints → tip, and the thickness at each
    const FINGERS = {
      thumb:  { p: [[4.7, 4.9, 1.1], [6.1, 7.2, 1.3], [6.8, 9.2, 1.2]], r: [1.05, 0.92, 0.72] },
      index:  { p: [[3.0, 9.2, 0], [3.4, 12.6, 0.25], [3.55, 14.9, 0.6], [3.6, 16.7, 1.05]], r: [0.98, 0.86, 0.74, 0.6] },
      middle: { p: [[0.95, 9.6, -0.1], [1.05, 13.4, 0.15], [1.1, 16.0, 0.5], [1.1, 17.9, 1.0]], r: [1.0, 0.88, 0.76, 0.62] },
      ring:   { p: [[-1.05, 9.2, 0], [-1.35, 12.7, 0.25], [-1.5, 15.1, 0.65], [-1.55, 16.9, 1.15]], r: [0.95, 0.83, 0.72, 0.58] },
      little: { p: [[-2.9, 8.2, 0.1], [-3.55, 10.9, 0.35], [-3.85, 12.6, 0.7], [-4.0, 14.0, 1.1]], r: [0.85, 0.72, 0.62, 0.5] },
    };
    const PALM = [ // the four long bones of the hand
      [[1.1, 0.8, 0], [3.0, 9.0, 0], 1.15, 1.05], [[0.4, 0.8, 0], [0.95, 9.4, -0.1], 1.2, 1.08],
      [[-0.4, 0.8, 0], [-1.05, 9.0, 0], 1.2, 1.02], [[-1.1, 0.8, 0], [-2.9, 8.0, 0.1], 1.1, 0.95],
    ];
    const THENAR = [[1.7, 1.5, 0.9], [4.4, 4.8, 1.1], 1.4, 1.1];
    const HYPOTHENAR = [[-1.9, 1.6, 0.75], [-2.75, 5.6, 0.7], 1.2, 0.85];
    const WEB = [[2.9, 3.6, -0.35], [3.7, 6.8, -0.1], 0.95, 0.75];
    const BETWEEN = [ // soft ridges between the bones, on the back
      [[0.95, 2.8, -0.75], [1.85, 7.8, -0.7], 0.45, 0.5], [[0, 2.8, -0.8], [-0.05, 7.9, -0.75], 0.45, 0.5], [[-0.95, 2.8, -0.7], [-1.9, 7.3, -0.6], 0.42, 0.48],
    ];
    const WRIST = [[[0.85, 1.0, 0], [0.95, -6, 0], 1.3, 1.55], [[-0.85, 1.0, 0], [-0.95, -6, 0], 1.3, 1.55]];
    const FLOOR = -3.4;
    const finger = (f, x, y, z) => { let d = 1e9; for (let i = 0; i < f.p.length - 1; i++) d = blend(d, cone(x, y, z, f.p[i], f.p[i + 1], f.r[i], f.r[i + 1]), 0.12); return d; };
    // where each bone runs at this height, spread a little so the strips are easy to tap
    const bones = (y) => { const t = Math.min(1, Math.max(0, (y - 0.8) / 8.2)); return PALM.map(([a, b]) => mix(a[0], b[0], t) * mix(1.35, 1.05, t)); };
    function shape(x, y, z) {
      let d = join(1e9, PALM, x, y, z, 0.9), fingers = 1e9;
      d = blend(d, cone(x, y, z, ...THENAR), 0.7); d = blend(d, cone(x, y, z, ...HYPOTHENAR), 0.6); d = blend(d, cone(x, y, z, ...WEB), 0.8);
      d = join(d, BETWEEN, x, y, z, 0.3);
      for (const k in FINGERS) fingers = Math.min(fingers, finger(FINGERS[k], x, y, z)); // fingers stay separate from each other
      return Math.max(blend(blend(d, join(1e9, WRIST, x, y, z, 1.2), 1.4), fingers, 0.7), FLOOR - y);
    }
    function zoneAt(x, y, z) {
      let best = null, bestD = 0.45;
      for (const k in FINGERS) {
        const f = FINGERS[k], d = finger(f, x, y, z);
        cone(x, y, z, f.p[0], f.p[1], 1, 1);
        if (near.t > (k === "thumb" ? 0.12 : 0.16) && d < bestD) { best = k; bestD = d; }
      }
      if (best) return best;
      const a = around(x, z), [b2, b3, b4, b5] = bones(y);
      if (y < (z > 0 ? 0.9 : 1.7)) return Math.abs(a) < 52 ? "wrist-palm" : Math.abs(a) > 128 ? "wrist-back" : a > 0 ? "wrist-thumb" : "wrist-little";
      const thenar = cone(x, y, z, ...THENAR), along = near.t, hypo = cone(x, y, z, ...HYPOTHENAR), web = cone(x, y, z, ...WEB);
      if (z < -0.1) return x > b2 ? "di1" : x > b3 ? "di2" : x > b4 ? "di3" : x > b5 - 0.45 ? "di4" : "adm";
      if (thenar < 0.14 && thenar <= hypo && along < 1.15) { // across the thumb muscles: outer edge, then the side nearer the palm
        const s = ((x - 1.7) * 3.3 - (y - 1.5) * 2.7) / 4.264;
        return s > -0.3 ? "apb" : "fpb";
      }
      if (y > 2.2 && x > 2.4 && web < 0.35 && z < 0.55) return "di1";
      if (y > 6.5) return x > (b2 + b3) / 2 ? "lum2" : x > (b3 + b4) / 2 ? "lum3" : x > (b4 + b5) / 2 ? "lum4" : "lum5";
      if (x < -1.25) return x < -2.35 - (y - 1.5) * 0.12 ? "adm" : "fdm";
      return x > 0.55 && y > 2.6 ? "adp" : "mid-palm";
    }
    const SLANT = { apb: -0.75, fpb: -0.6, adp: 1.1, di1: -0.6, adm: 0.18, fdm: 0.18 };
    const fibre = (x, y, z, id) => { const s = SLANT[id] || 0; return s ? x * Math.cos(s) + y * Math.sin(s) : x / (1 + 0.04 * Math.abs(y + 1)); };
    return { IDS, TENDON, shape, zoneAt, fibre, freq: 17, step: 0.19, lo: [-5.4, -3.9, -3.1], hi: [8.1, 19.0, 3.3], frame: { x: 0.9, y: 7.5, h: 12.2, w: 7.2, near: 4.2 } };
  })();

  /* ---------- Arm (raised, hand closed, shortened) ---------- */
  const arm = (() => {
    const IDS = ["brachioradialis", "pronator", "fcr", "fds", "fcu", "fdp", "fpl", "ecrl", "ecrb", "ed", "ecu", "supinator", "thumb-ext", "elbow-front", "elbow-outer", "elbow-inner", "elbow-back", "biceps", "brachialis", "tri-lateral", "tri-long", "tri-medial"];
    const TENDON = new Set(["elbow-front", "elbow-outer", "elbow-inner", "elbow-back"]);
    const ELBOW = -17, FLOOR = -34;
    const CORE = [[[0.65, 0.5, 0], [0.9, -12.5, 0], 1.5, 2.45], [[-0.65, 0.5, 0], [-0.9, -12.5, 0], 1.5, 2.45], [[0, -12, 0], [0, -18, 0], 2.7, 2.75], [[0, -17, 0], [0, -36, 0], 2.7, 3.5]];
    const turn = (deg, r, y) => [Math.sin((deg * Math.PI) / 180) * r * 1.12, y, Math.cos((deg * Math.PI) / 180) * r];
    // one soft strand per surface muscle of the forearm
    const STRANDS = [-112, -75, -35, 5, 45, 82, 115, 156, 205].map((d) => [turn(d, 2.2, -14.2), turn(d, 1.35, -4), 1.05, 0.55]);
    const UPPER = [[[0.2, -20.5, 1.5], [0.2, -30, 1.9], 1.5, 2.3], [[1.7, -22.5, -1.5], [1.9, -31, -1.9], 1.5, 2.0], [[-1.5, -22.5, -1.6], [-1.6, -32, -1.9], 1.5, 2.1], [[0, -20, -1.6], [0, -25, -1.7], 1.3, 1.5]];
    const ELBOWS = [[[-2.5, -16.9, -0.4], [-2.3, -17.6, -0.4], 1.1, 1.0], [[2.3, -16.9, -0.4], [2.2, -17.6, -0.4], 1.0, 0.95], [[0, -16.2, -1.9], [0, -17.8, -1.9], 1.05, 1.0]];
    const FIST = [[[0.9, 1.2, 0], [1.9, 6.0, 0], 1.2, 1.1], [[0, 1.2, 0], [0.55, 6.3, 0], 1.25, 1.1], [[-0.5, 1.2, 0], [-0.8, 6.0, 0], 1.2, 1.05], [[-1.0, 1.2, 0], [-2.05, 5.3, 0], 1.1, 0.95]];
    const CURLED = [[1.95, 6.3], [0.6, 6.7], [-0.8, 6.3], [-2.1, 5.5]].flatMap(([x, y]) => [[[x, y, 0.2], [x, y + 0.5, 1.9], 0.92, 0.82], [[x, y + 0.5, 1.9], [x * 0.9, y - 1.9, 2.5], 0.82, 0.7]]);
    const THUMB = [[[1.7, 2.0, 0.8], [3.0, 4.2, 1.7], 1.1, 0.9], [[3.0, 4.2, 1.7], [2.0, 5.5, 3.2], 0.85, 0.7]];
    function shape(x, y, z) {
      let d = join(1e9, CORE, x, y, z, 1.6);
      d = join(d, STRANDS, x, y, z, 0.4); d = join(d, UPPER, x, y, z, 0.7); d = join(d, ELBOWS, x, y, z, 0.9);
      let h = join(1e9, FIST, x, y, z, 0.9); h = blend(h, join(1e9, THUMB, x, y, z, 0.3), 0.5);
      let c = 1e9; for (let i = 0; i < CURLED.length; i += 2) c = Math.min(c, blend(cone(x, y, z, ...CURLED[i]), cone(x, y, z, ...CURLED[i + 1]), 0.15));
      return Math.max(blend(d, blend(h, c, 0.3), 1.2), FLOOR - y);
    }
    function zoneAt(x, y, z) {
      if (y > 0.6) return "to-hand";
      const a = around(x / 1.12, z), b = a < -130 ? a + 360 : a; // b runs -130 … 230, round the arm from the little-finger side
      if (y < ELBOW - 1.9) { // upper arm
        const up = (ELBOW - y) / (ELBOW - FLOOR), abs = Math.abs(a);
        if (abs < 48) return "biceps";
        if (abs < 92 && up < 0.72) return "brachialis";
        if (abs < 70) return "biceps";
        if (abs > 125 && up < 0.45) return "tri-medial";
        return a > 0 ? "tri-lateral" : "tri-long";
      }
      if (y < ELBOW + 1.7) return Math.abs(a) < 50 ? "elbow-front" : Math.abs(a) > 138 ? "elbow-back" : a > 0 ? "elbow-outer" : "elbow-inner";
      const t = y / ELBOW; // 0 = wrist, 1 = elbow
      if (t > 0.56 && b < 42 && Math.abs(b - (48 - ((t - 0.56) / 0.34) * 84)) < 19) return "pronator"; // slants across, inner elbow to thumb side, passing under brachioradialis
      if (t > 0.69 && b > 104 && b < 150) return "supinator";
      if (b < -95) return "fdp";
      if (b < -55) return "fcu";
      if (b < -15) return "fds";
      if (b < 25) return "fcr";
      if (b < 65) return t < 0.42 ? "fpl" : "brachioradialis";
      if (b < 132) return t < 0.4 ? "thumb-ext" : b < 98 ? "ecrl" : "ecrb";
      return b < 182 ? "ed" : "ecu";
    }
    const SLANT = { pronator: 0.8, supinator: -0.8, "thumb-ext": -0.5 };
    const fibre = (x, y, z, id) => { const a = around(x, z), b = (a < -130 ? a + 360 : a) * 0.052, s = SLANT[id] || 0; return b * Math.cos(s) + y * Math.sin(s); };
    return { IDS, TENDON, shape, zoneAt, fibre, freq: 9, step: 0.3, lo: [-5.6, -34.6, -5.2], hi: [5.6, 8.6, 5.2], frame: { x: 0, y: -13.2, h: 22.6, w: 6.2, near: -9 } };
  })();

  /* ---------- Back, shoulders and neck ---------- */
  const back = (() => {
    const IDS = ["upper-trap", "levator", "rhomboids", "lower-trap", "infraspinatus", "teres", "delt-rear", "delt-side", "delt-front", "lat", "low-back", "low-back-side"];
    const TENDON = new Set(), FLAT = 0.66, FLOOR = -5;
    // drawn for one side; |x| gives the other
    const TORSO = [[[4.5, -8, 0], [3.9, 4, 0], 10.2, 8.8], [[3.9, 4, 0], [6.6, 28, 0.5], 8.8, 9.4], [[6.6, 28, 0.5], [6, 35, 0], 9.4, 7], [[0, 39.5, 0], [14.5, 38, 0], 5.2, 4.4]];
    const ROUND = [[[0, 40, 0], [0, 55, -0.8], 5.2, 4.9], [[0, 48, 1.2], [12.5, 40.6, 0.6], 3.4, 2.7], [[17, 37.6, -0.2], [18.4, 31, -0.2], 4.7, 4.2]];
    const UPPER_ARM = [[18.2, 33, -0.2], [20.6, 16, -0.2], 4.0, 3.5];
    const RELIEF = [[[2.5, -6, 4.6], [2.3, 16, 4.6], 2.1, 1.7], [[7.4, 29, 5.2], [9.8, 35.5, 4.4], 1.9, 2.1], [[8.6, 27, 4.9], [14.5, 31.5, 2.8], 1.6, 1.3]];
    const HEAD = [[0, 58, -1.4], [0, 62.5, -1.2], 6.2, 6.0];
    function shape(px, y, z) {
      const x = Math.abs(px);
      let d = join(1e9, TORSO, x, y, z / FLAT, 3) * FLAT; // flattened front to back
      d = join(d, ROUND, x, y, z, 1.8); d = blend(d, Math.max(cone(x, y, z, ...UPPER_ARM), 18.5 - y), 1.2); d = join(d, RELIEF, x, y, z, 1.6);
      d = blend(d, cone(x, y, z, ...HEAD), 1.2);
      if (z > 0) d += 0.55 * Math.min(1, Math.max(0, (48 - y) / 12)) * Math.exp(-((x / 0.9) ** 2)) * Math.min(1, z / 3); // the line of the spine
      return Math.max(d, FLOOR - y);
    }
    function zoneAt(px, y, z) {
      const x = Math.abs(px);
      if (y > 55.5) return "none";
      if (x > 14.2 && y > 15) {
        if (y < 28.5) return "to-arm";
        if (y < 42.5) { const a = around(x - 16.2, z); return a > 128 ? "delt-front" : a > 52 ? "delt-side" : a > -40 ? "delt-rear" : "delt-front"; }
      }
      if (z < (y > 42 ? -0.8 : 0)) return "none"; // the front of the body isn't part of this map
      if (y > 39.5 - x * 0.02) {
        const c = mix(6.3, 4.6, (y - 39.5) / 14);
        return Math.abs(x - c) < 1.6 && y < 54 ? "levator" : "upper-trap";
      }
      if (y > 37.2) return "upper-trap";
      const blade = mix(6.0, 7.2, (37.2 - y) / 12); // inner edge of the shoulder blade
      if (x < blade && y > 26.5) return "rhomboids";
      if (y > 30.5 - Math.max(0, 9 - x) * 0.5) return "infraspinatus";
      if (x > blade && y > 25.5 - Math.max(0, 9 - x) * 0.3) return "teres";
      if (y > 13 && x < (7.0 * (y - 13)) / 13.5) return "lower-trap";
      if (y < 11 && x < 5.4) return "low-back";
      return y < 6.5 ? "low-back-side" : "lat";
    }
    const SLANT = { "upper-trap": 0.9, levator: 0.15, rhomboids: 1.0, "lower-trap": -0.55, infraspinatus: 1.2, teres: 1.0, lat: -0.75, "low-back-side": 0.3 };
    const fibre = (x, y, z, id) => { const s = SLANT[id] || 0; return (id.startsWith("delt") ? z : Math.abs(x)) * Math.cos(s) + y * Math.sin(s); };
    return { IDS, TENDON, shape, zoneAt, fibre, freq: 5, step: 0.55, lo: [-25.5, -5.6, -9.5], hi: [25.5, 69.5, 10], frame: { x: 0, y: 31.8, h: 38.5, w: 25.5, near: 36 }, paired: true };
  })();

  const VIEWS = { hand, arm, back };
  for (const k in VIEWS) VIEWS[k].LABELS = [...VIEWS[k].IDS, "none", "to-hand", "to-arm"]; // the last three can't be noted

  /* Turns a shape into triangles. step = grid size. */
  function build(view, step = VIEWS[view].step) {
    const { shape, zoneAt, LABELS, lo, hi } = VIEWS[view];
    const n = lo.map((v, i) => Math.ceil((hi[i] - v) / step) + 1), sx = 1, sy = n[0], sz = n[0] * n[1];
    const grid = new Float32Array(n[0] * n[1] * n[2]);
    const B = 4, skip = B * step * 0.87 + step * 2.5; // blocks far from the surface are filled in one go, which keeps phones quick
    for (let k0 = 0; k0 < n[2]; k0 += B) for (let j0 = 0; j0 < n[1]; j0 += B) for (let h0 = 0; h0 < n[0]; h0 += B) {
      const mid = shape(lo[0] + (h0 + B / 2) * step, lo[1] + (j0 + B / 2) * step, lo[2] + (k0 + B / 2) * step), far = Math.abs(mid) > skip;
      for (let k = k0; k < Math.min(k0 + B, n[2]); k++) for (let j = j0; j < Math.min(j0 + B, n[1]); j++) for (let h = h0; h < Math.min(h0 + B, n[0]); h++)
        grid[h + j * sy + k * sz] = far ? mid : shape(lo[0] + h * step, lo[1] + j * step, lo[2] + k * step);
    }

    const cell = new Int32Array(grid.length).fill(-1), pos = [], index = [];
    const corners = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy];
    const at = (c) => [c & 1, (c >> 1) & 1, c >> 2];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let h = 0; h < n[0] - 1; h++) {
      const i = h + j * sy + k * sz;
      let x = 0, y = 0, z = 0, m = 0;
      for (const [a, b] of edges) {
        const va = grid[i + corners[a]], vb = grid[i + corners[b]];
        if (va < 0 === vb < 0) continue;
        const t = va / (va - vb), A = at(a), B = at(b);
        x += A[0] + (B[0] - A[0]) * t; y += A[1] + (B[1] - A[1]) * t; z += A[2] + (B[2] - A[2]) * t; m++;
      }
      if (!m) continue;
      cell[i] = pos.length / 3;
      pos.push(lo[0] + (h + x / m) * step, lo[1] + (j + y / m) * step, lo[2] + (k + z / m) * step);
    }
    const quad = (a, b, c, d, flip) => (flip ? index.push(a, c, b, b, c, d) : index.push(a, b, c, b, d, c));
    for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let h = 1; h < n[0] - 1; h++) {
      const i = h + j * sy + k * sz, inside = grid[i] < 0;
      if (inside !== grid[i + sx] < 0) quad(cell[i - sy - sz], cell[i - sz], cell[i - sy], cell[i], !inside);
      if (inside !== grid[i + sy] < 0) quad(cell[i - sx - sz], cell[i - sx], cell[i - sz], cell[i], !inside);
      if (inside !== grid[i + sz] < 0) quad(cell[i - sx - sy], cell[i - sy], cell[i - sx], cell[i], !inside);
    }

    const count = pos.length / 3, normal = new Float32Array(pos.length), zone = new Uint8Array(count), e = step / 10;
    for (let v = 0; v < count; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      const g = [shape(x + e, y, z) - shape(x - e, y, z), shape(x, y + e, z) - shape(x, y - e, z), shape(x, y, z + e) - shape(x, y, z - e)];
      const len = Math.hypot(...g) || 1;
      normal.set(g.map((q) => q / len), v * 3);
      zone[v] = LABELS.indexOf(zoneAt(x, y, z));
    }
    // corners where two spots meet: drawn pale, like the tissue between muscles. `touch` lists which spots are neighbours.
    const edge = new Uint8Array(count), touch = LABELS.map(() => new Set());
    for (let i = 0; i < index.length; i += 3) {
      const t = [index[i], index[i + 1], index[i + 2]];
      for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if (zone[a] !== zone[b]) { edge[a] = edge[b] = 1; touch[zone[a]].add(zone[b]); touch[zone[b]].add(zone[a]); } }
    }
    return { edge, touch, position: new Float32Array(pos), normal, zone, index: new Uint32Array(index) };
  }

  return { VIEWS, build };
})();
if (typeof module !== "undefined") module.exports = BodyMesh;

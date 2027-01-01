/* =====================================================================
 *  Notice — the hand, generated from code.
 *  An original, simplified shape: no scanned, downloaded or traced model
 *  is used (see CREDITS.md). The hand is described as a few rounded forms,
 *  blended together, then turned into one mesh ("surface nets"). Every
 *  corner of the mesh is labelled with the body area it belongs to.
 *  No Three.js here, so Node can test it.
 *
 *  Units are roughly centimetres. This is a RIGHT hand: palm towards +z,
 *  fingers up (+y), thumb towards +x. The view mirrors it for a left hand.
 * ===================================================================== */
const HandMesh = (() => {
  // area ids, in the order used by the mesh's `zone` numbers
  const IDS = ["thumb", "index", "middle", "ring", "little", "thumb-base", "little-side", "palm", "web", "back", "wrist-palm", "wrist-back", "forearm-palm", "forearm-back"];
  const MUSCLE = new Set(["thumb-base", "little-side", "palm", "web", "back", "forearm-palm", "forearm-back"]); // the rest is mostly tendon and joint

  // finger: knuckle → two joints → tip, and the thickness at each
  const FINGERS = {
    thumb:  { p: [[4.7, 4.9, 1.1], [6.1, 7.2, 1.3], [6.8, 9.2, 1.2]], r: [1.05, 0.92, 0.72] },
    index:  { p: [[3.0, 9.2, 0], [3.4, 12.6, 0.25], [3.55, 14.9, 0.6], [3.6, 16.7, 1.05]], r: [0.98, 0.86, 0.74, 0.6] },
    middle: { p: [[0.95, 9.6, -0.1], [1.05, 13.4, 0.15], [1.1, 16.0, 0.5], [1.1, 17.9, 1.0]], r: [1.0, 0.88, 0.76, 0.62] },
    ring:   { p: [[-1.05, 9.2, 0], [-1.35, 12.7, 0.25], [-1.5, 15.1, 0.65], [-1.55, 16.9, 1.15]], r: [0.95, 0.83, 0.72, 0.58] },
    little: { p: [[-2.9, 8.2, 0.1], [-3.55, 10.9, 0.35], [-3.85, 12.6, 0.7], [-4.0, 14.0, 1.1]], r: [0.85, 0.72, 0.62, 0.5] },
  };
  // palm bones, and the soft muscle forms that sit on them
  const PALM = [
    [[1.1, 0.8, 0], [3.0, 9.0, 0], 1.15, 1.05], [[0.4, 0.8, 0], [0.95, 9.4, -0.1], 1.2, 1.08],
    [[-0.4, 0.8, 0], [-1.05, 9.0, 0], 1.2, 1.02], [[-1.1, 0.8, 0], [-2.9, 8.0, 0.1], 1.1, 0.95],
  ];
  const THENAR = [[1.7, 1.5, 0.9], [4.4, 4.8, 1.1], 1.35, 1.1];
  const HYPOTHENAR = [[-1.9, 1.6, 0.75], [-2.75, 5.6, 0.7], 1.15, 0.8];
  const WEB = [[2.9, 3.6, -0.35], [3.7, 6.8, -0.1], 0.95, 0.75];
  const ARM = [[[0.85, 1.0, 0], [1.1, -12, 0], 1.3, 1.9], [[-0.85, 1.0, 0], [-1.1, -12, 0], 1.3, 1.9]];
  const BELLIES = [ // forearm muscles: palm side, then back
    [[0.9, -3.2, 0.75], [1.5, -11, 1.2], 0.6, 1.35], [[-0.9, -3.2, 0.75], [-1.3, -11, 1.1], 0.6, 1.3],
    [[0.8, -3.2, -0.7], [1.5, -11, -1.05], 0.6, 1.25], [[-0.8, -3.2, -0.7], [-1.2, -11, -1.0], 0.6, 1.2],
  ];
  const FLOOR = -9.6; // the forearm is cut flat here

  /* distance to a tapered capsule; `t` says how far along it we are */
  const near = { t: 0 };
  function cone(x, y, z, a, b, ra, rb) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const raw = ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz);
    const t = Math.min(1, Math.max(0, raw));
    near.t = raw;
    return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - ra - (rb - ra) * t;
  }
  const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

  function finger(f, x, y, z) {
    let d = 1e9;
    for (let i = 0; i < f.p.length - 1; i++) d = blend(d, cone(x, y, z, f.p[i], f.p[i + 1], f.r[i], f.r[i + 1]), 0.12);
    return d;
  }
  function shape(x, y, z) {
    let hand = 1e9, arm = 1e9, fingers = 1e9;
    for (const c of PALM) hand = blend(hand, cone(x, y, z, ...c), 0.9);
    hand = blend(hand, cone(x, y, z, ...THENAR), 0.7);
    hand = blend(hand, cone(x, y, z, ...HYPOTHENAR), 0.6);
    hand = blend(hand, cone(x, y, z, ...WEB), 0.8);
    for (const c of ARM) arm = blend(arm, cone(x, y, z, ...c), 1.2);
    for (const c of BELLIES) arm = blend(arm, cone(x, y, z, ...c), 0.45);
    for (const k in FINGERS) fingers = Math.min(fingers, finger(FINGERS[k], x, y, z)); // fingers stay separate from each other
    return Math.max(blend(blend(hand, arm, 1.4), fingers, 0.7), FLOOR - y);
  }

  /* Which area is this point of the surface? */
  function zoneAt(x, y, z) {
    let best = null, bestD = 0.45;
    for (const k in FINGERS) {
      const f = FINGERS[k], d = finger(f, x, y, z);
      cone(x, y, z, f.p[0], f.p[1], 1, 1);
      if (near.t > (k === "thumb" ? 0.12 : 0.16) && d < bestD) { best = k; bestD = d; }
    }
    if (best) return best;
    const palmSide = z > 0;
    if (y < -2.4) return palmSide ? "forearm-palm" : "forearm-back";
    if (y < 0.9) return palmSide ? "wrist-palm" : "wrist-back";
    const thenar = cone(x, y, z, ...THENAR), hypo = cone(x, y, z, ...HYPOTHENAR), web = cone(x, y, z, ...WEB);
    if (z > -0.15) {
      if (thenar < 0.12 && thenar <= hypo) return "thumb-base";
      if (hypo < 0.12) return "little-side";
    }
    if (x > 2.2 && y > 2.2 && y < 8.2 && web < 0.35) return "web";
    return palmSide ? "palm" : "back";
  }

  /* Turns the shape into triangles. step = grid size in cm. */
  function build(step = 0.2) {
    const lo = [-5.4, FLOOR - 0.5, -3.1], hi = [8.1, 19.0, 3.3];
    const n = lo.map((v, i) => Math.ceil((hi[i] - v) / step) + 1), sx = 1, sy = n[0], sz = n[0] * n[1];
    const grid = new Float32Array(n[0] * n[1] * n[2]);
    const B = 4, skip = B * step * 0.87 + 0.5; // blocks far from the surface are filled in one go, which keeps phones quick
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

    const count = pos.length / 3, normal = new Float32Array(pos.length), zone = new Uint8Array(count), e = 0.02;
    for (let v = 0; v < count; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      const g = [shape(x + e, y, z) - shape(x - e, y, z), shape(x, y + e, z) - shape(x, y - e, z), shape(x, y, z + e) - shape(x, y, z - e)];
      const len = Math.hypot(...g) || 1;
      normal.set(g.map((q) => q / len), v * 3);
      zone[v] = IDS.indexOf(zoneAt(x, y, z));
    }
    // corners where two areas meet: drawn pale, like the tissue between muscles
    const edge = new Uint8Array(count);
    for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i], index[i + 1], index[i + 2]]; if (zone[a] !== zone[b] || zone[b] !== zone[c]) edge[a] = edge[b] = edge[c] = 1; }
    return { edge, position: new Float32Array(pos), normal, zone, index: new Uint32Array(index) };
  }

  return { IDS, MUSCLE, build, zoneAt };
})();
if (typeof module !== "undefined") module.exports = HandMesh;

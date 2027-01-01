/* =====================================================================
 *  Notice — which spots each 3D model has, and how to read its file.
 *  The models are original and made from code: models/shapes.js describes
 *  them, and `npm run build:body` writes public/models/*.bin.
 *  No Three.js here, so Node can use it too.
 *
 *  Hand and arm are a RIGHT one, raised: palm towards +z, fingers up (+y),
 *  thumb towards +x; the view mirrors them for the left. The back faces
 *  +z, so +x is the student's own right side.
 * ===================================================================== */
const BodyMesh = (() => {
  const VIEWS = {
    hand: {
      IDS: ["thumb", "index", "middle", "ring", "little", "di1", "di2", "di3", "di4", "apb", "fpb", "adp", "adm", "fdm", "lum2", "lum3", "lum4", "lum5", "mid-palm", "wrist-palm", "wrist-back", "wrist-thumb", "wrist-little"],
      TENDON: new Set(["thumb", "index", "middle", "ring", "little", "mid-palm", "wrist-palm", "wrist-back", "wrist-thumb", "wrist-little"]),
      frame: { x: 0.9, y: 6.9, h: 12.0, w: 7.6, near: 4.4 }, // what the picture shows; near = where zooming in starts
    },
    arm: {
      IDS: ["brachioradialis", "pronator", "fcr", "fds", "fcu", "fdp", "fpl", "ecrl", "ecrb", "ed", "ecu", "supinator", "thumb-ext", "elbow-front", "elbow-outer", "elbow-inner", "elbow-back", "biceps", "brachialis", "tri-lateral", "tri-long", "tri-medial"],
      TENDON: new Set(["elbow-front", "elbow-outer", "elbow-inner", "elbow-back"]),
      frame: { x: 0, y: -10.4, h: 25.4, w: 7, near: -9 },
    },
    back: {
      IDS: ["upper-trap", "levator", "rhomboids", "lower-trap", "infraspinatus", "teres", "delt-rear", "delt-side", "delt-front", "lat", "low-back", "low-back-side"],
      TENDON: new Set(),
      frame: { x: 0, y: 23.5, h: 36.5, w: 27, near: 35 },
      paired: true, // both sides are on the one model
    },
  };
  for (const k in VIEWS) VIEWS[k].LABELS = [...VIEWS[k].IDS, "none", "to-hand", "to-arm"]; // the last three can't be noted

  /* File: header (counts, size), then one row per corner, then the triangles.
     Row: position ×3, normal ×3, fibre, then spot, light, edge, belly, fade, nail (one byte each). */
  const HEADER = 32, STRIDE = 20;
  function read(buffer) {
    const d = new DataView(buffer), count = d.getUint32(0, true), size = d.getUint32(4, true), box = Array.from({ length: 6 }, (_, i) => d.getFloat32(8 + i * 4, true));
    const m = { count, position: new Float32Array(count * 3), normal: new Float32Array(count * 3), fibre: new Float32Array(count), zone: new Uint8Array(count), look: new Float32Array(count * 4), nail: new Float32Array(count) };
    for (let i = 0; i < count; i++) {
      const o = HEADER + i * STRIDE;
      for (let a = 0; a < 3; a++) { m.position[i * 3 + a] = box[a * 2] + (d.getUint16(o + a * 2, true) / 65535) * (box[a * 2 + 1] - box[a * 2]); m.normal[i * 3 + a] = d.getInt16(o + 6 + a * 2, true) / 32767; }
      m.fibre[i] = (d.getInt16(o + 12, true) / 32767) * 8; m.zone[i] = d.getUint8(o + 14);
      for (let a = 0; a < 4; a++) m.look[i * 4 + a] = d.getUint8(o + 15 + a) / 255; // light, edge, belly, fade
      m.nail[i] = d.getUint8(o + 19) / 255;
    }
    const at = HEADER + count * STRIDE;
    m.index = count > 65535 ? new Uint32Array(buffer.slice(at, at + size * 4)) : new Uint16Array(buffer.slice(at, at + size * 2));
    return m;
  }
  return { VIEWS, HEADER, STRIDE, read };
})();
if (typeof module !== "undefined") module.exports = BodyMesh;

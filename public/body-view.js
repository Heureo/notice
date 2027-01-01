/* =====================================================================
 *  Notice — draws the hand, arm or back with Three.js and reports which
 *  spot was tapped. Three.js and the models are loaded only when this page
 *  opens. bodyView() rejects if WebGL or a file isn't there; the page then
 *  keeps its plain list of spots, which does the same job.
 * ===================================================================== */
/* Soft muscle tones. Neighbours always get different ones. */
const TONES = ["#d98d7a", "#c4705f", "#e5ac93", "#cf8468", "#b96a63", "#e0a07c"];

/* Finds the nearest front-facing triangle a ray meets. Triangles are kept in small boxed
   groups, so a tap or a moving pointer checks a few hundred of them, not all 70,000. */
function picker({ position: P, index: I }) {
  const SIZE = 48, boxes = new Float32Array(Math.ceil(I.length / 3 / SIZE) * 6);
  for (let b = 0; b * 6 < boxes.length; b++) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = b * SIZE * 3; i < Math.min(I.length, (b + 1) * SIZE * 3); i++) for (let a = 0; a < 3; a++) { const v = P[I[i] * 3 + a]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    boxes.set([...lo, ...hi], b * 6);
  }
  return (o, d) => { // start and direction, in the model's own space → { corner, x } or null
    let best = Infinity, hit = null;
    for (let b = 0; b * 6 < boxes.length; b++) {
      let t0 = 0, t1 = best;
      for (let a = 0; a < 3; a++) { const u = (boxes[b * 6 + a] - o[a]) / d[a], v = (boxes[b * 6 + 3 + a] - o[a]) / d[a]; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
      if (t0 > t1) continue;
      for (let i = b * SIZE * 3; i < Math.min(I.length, (b + 1) * SIZE * 3); i += 3) {
        const a = I[i] * 3, e = I[i + 1] * 3, f = I[i + 2] * 3;
        const ux = P[e] - P[a], uy = P[e + 1] - P[a + 1], uz = P[e + 2] - P[a + 2], vx = P[f] - P[a], vy = P[f + 1] - P[a + 1], vz = P[f + 2] - P[a + 2];
        const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz;
        if (det < 1e-12) continue; // edge-on, or facing away
        const sx = o[0] - P[a], sy = o[1] - P[a + 1], sz = o[2] - P[a + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue;
        const t = (vx * qx + vy * qy + vz * qz) / det;
        if (t > 0 && t < best) { best = t; hit = { corner: I[i], x: o[0] + d[0] * t }; }
      }
    }
    return hit;
  };
}

async function bodyView(box, { onPick, onGo, onHover, onMove, onLost }) {
  const T = await import("./vendor/three.min.js");
  const canvas = document.createElement("canvas");
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); // throws without WebGL
  gl.toneMapping = 7; gl.toneMappingExposure = 1.02; // "neutral": soft highlights, true colours

  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, transparent: true });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
        attribute vec4 look; attribute vec4 more; varying vec4 vLook; varying vec4 vMore;`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vLook = look; vMore = more;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec4 vLook; varying vec4 vMore; // look: light, edge, belly, fade. more: fibre, nail, mark (1 chosen, 0.5 noted, 0.25 under the pointer), is it muscle
        const vec3 SKIN = vec3(0.855, 0.665, 0.545);`)
      .replace("#include <color_fragment>", `
        float belly = smoothstep(0.02, 0.85, vLook.z), edge = vLook.y, mark = vMore.z;
        vec3 tone = mix(SKIN, vColor.rgb, belly * 0.94);
        // fine fibres that follow the muscle and fade where they would be too small to see
        float f = vMore.x * 15.0, w = fwidth(f);
        float lines = (sin(f + sin(f * 0.37) * 1.3) * 0.5 + 0.5) * (1.0 - smoothstep(0.9, 2.4, w));
        tone *= 1.0 - 0.085 * lines * belly;
        // a soft seam between neighbours
        float seam = 1.0 - smoothstep(0.0, 0.34, edge);
        tone = mix(tone, mix(SKIN * 1.04, tone * 0.78, 0.35), seam * smoothstep(0.0, 0.3, belly + 0.12) * 0.55);
        tone = mix(tone, vec3(0.93, 0.62, 0.55), vMore.y * 0.55);
        // chosen: a warm clay with a light outline. noted before: honey. pointer: a little lighter
        float on = smoothstep(0.75, 1.0, mark), was = smoothstep(0.35, 0.5, mark) * (1.0 - on), over = smoothstep(0.1, 0.25, mark) * (1.0 - smoothstep(0.3, 0.45, mark));
        // the colour fills the muscle itself and only tints the skin around it; joints and tendons fill softly to their edge
        float fill = mix(0.66 * smoothstep(0.0, 1.0, edge), max(smoothstep(0.06, 0.42, belly) * smoothstep(0.0, 0.10, edge), 0.16 * smoothstep(0.0, 0.8, edge)), vMore.w);
        tone = mix(tone, vec3(0.56, 0.085, 0.055) * (1.0 - 0.14 * lines * vMore.w), on * fill * 0.92);
        tone = mix(tone, vec3(0.80, 0.44, 0.12) * (1.0 - 0.08 * lines), was * fill * 0.74);
        tone = mix(tone, vec3(1.0, 0.84, 0.74), over * fill * 0.32);
        float ring = smoothstep(0.02, 0.16, belly) * (1.0 - smoothstep(0.16, 0.44, belly)) * vMore.w;
        tone = mix(tone, vec3(1.0, 0.90, 0.82), on * ring * 0.85); // a light line round the chosen one
        float shade = mix(0.38, 1.0, pow(vLook.x, 0.9));
        diffuseColor.rgb = tone * mix(vec3(0.80, 0.60, 0.53), vec3(1.0), shade) * mix(0.82, 1.0, shade); // shadows stay warm
        diffuseColor.a *= vLook.w;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.34, vMore.y * 0.8);")
      .replace("#include <opaque_fragment>", `
        float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        outgoingLight += vec3(1.0, 0.72, 0.58) * rim * 0.16 * vLook.x; // light caught at the edge, as on skin
        #include <opaque_fragment>`);
  };

  /* One model per view, loaded the first time that view is opened */
  const made = {};
  async function load(name) {
    if (made[name]) return made[name];
    const res = await fetch(`models/${name}.bin`);
    if (!res.ok) throw new Error("model " + res.status);
    const V = BodyMesh.VIEWS[name], data = BodyMesh.read(await res.arrayBuffer()), { count } = data, geo = new T.BufferGeometry();
    const color = new Float32Array(count * 3), more = new T.BufferAttribute(new Float32Array(count * 4), 4), facing = {}, touch = V.LABELS.map(() => new Set()), seen = new Map();
    const isMuscle = (id) => V.IDS.includes(id) && !V.TENDON.has(id);
    for (let v = 0; v < count; v++) {
      const id = V.LABELS[data.zone[v]], [x, y, z] = data.position.subarray(v * 3, v * 3 + 3);
      more.setXYZW(v, data.fibre[v], data.nail[v], 0, isMuscle(id) ? 1 : 0);
      const f = (facing[id + (V.paired && x < 0 ? ":left" : "")] ||= [0, 0, 0, 0]); // the average direction and height of each spot
      f[0] += data.normal[v * 3]; f[1] += data.normal[v * 3 + 2]; f[2] += y; f[3]++;
      const key = x + "," + y + "," + z, other = seen.get(key); // corners shared by two spots: they are neighbours
      if (other) for (const k of other) { touch[k].add(data.zone[v]); touch[data.zone[v]].add(k); }
      seen.set(key, [...(other || []), data.zone[v]]);
    }
    const tone = [];
    V.LABELS.forEach((id, i) => { const used = [...touch[i]].map((k) => tone[k]); tone[i] = isMuscle(id) ? Math.max(0, TONES.findIndex((_, k) => !used.includes(k))) : -1; });
    const c = TONES.map((t) => new T.Color(t)), pale = new T.Color("#ecd2c0");
    for (let v = 0; v < count; v++) { const q = c[tone[data.zone[v]]] || pale; color.set([q.r, q.g, q.b], v * 3); }
    geo.setAttribute("position", new T.BufferAttribute(data.position, 3)); geo.setAttribute("normal", new T.BufferAttribute(data.normal, 3)); geo.setAttribute("color", new T.BufferAttribute(color, 3));
    geo.setAttribute("look", new T.BufferAttribute(data.look, 4)); geo.setAttribute("more", more); geo.setIndex(new T.BufferAttribute(data.index, 1));
    return (made[name] = { V, data, count, geo, more, facing, pick: picker(data), mesh: new T.Mesh(geo, mat) });
  }

  const turn = new T.Group(), scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 600);
  const light = (color, power, ...at) => { const l = new T.DirectionalLight(color, power); l.position.set(...at); scene.add(l); };
  light("#fff3e6", 2.3, -9, 13, 15); light("#ffe9dc", 0.55, 12, 2, 12); light("#dfe8ff", 0.9, 10, 9, -12); // key, fill, rim
  scene.add(turn, new T.HemisphereLight("#ffffff", "#d9b9a4", 1.35));

  let now = null, side = "right", picked = null, over = null, noted = new Set(), frame = 0, angle = 0, goal = 0, tilt = 0, near = false, level = 0, gone = false, wanted = 0;
  const sideOf = (x) => (now.V.paired ? (x < 0 ? "left" : "right") : side);
  function marks() {
    const { V, data, count, more } = now;
    for (let v = 0; v < count; v++) {
      const id = V.LABELS[data.zone[v]], here = sideOf(data.position[v * 3]);
      more.setZ(v, id === picked && here === side ? 1 : noted.has(here + ":" + id) ? 0.5 : over === here + ":" + id ? 0.25 : 0);
    }
    more.needsUpdate = true;
  }
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const draw = () => { // only when something changed: no constant animation, no battery drain
    frame = 0;
    if (gone) return;
    if (!canvas.isConnected) return close(); // the student left the page
    angle = calm || Math.abs(goal - angle) < 0.01 ? goal : angle + (goal - angle) * 0.16;
    turn.rotation.set(tilt, angle, 0);
    gl.render(scene, cam);
    if (angle !== goal) redraw();
  };
  const redraw = () => { frame ||= requestAnimationFrame(draw); };
  const HALF = Math.tan((12 * Math.PI) / 180); // half the camera's angle
  const fit = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(w, h, false);
    cam.aspect = w / h;
    if (now) { const f = now.V.frame; cam.position.z = Math.max(f.h / HALF, f.w / (HALF * cam.aspect)) * (near ? 0.46 : 1) + f.w * 0.3; }
    cam.updateProjectionMatrix(); redraw();
  };
  const watch = new ResizeObserver(fit);
  function close() {
    if (gone) return;
    gone = true;
    watch.disconnect(); window.removeEventListener("hashchange", close); cancelAnimationFrame(frame);
    for (const m of Object.values(made)) m.geo.dispose();
    mat.dispose(); gl.dispose(); canvas.remove();
  }

  /* drag sideways to turn, tap to choose; up-and-down still scrolls the page on touch */
  const ray = new T.Raycaster(), at = new T.Vector2();
  const spotAt = (e) => {
    if (!now) return null;
    const r = canvas.getBoundingClientRect();
    at.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    turn.rotation.set(tilt, angle, 0); scene.updateMatrixWorld();
    ray.setFromCamera(at, cam);
    const from = now.mesh.worldToLocal(ray.ray.origin.clone()), to = now.mesh.worldToLocal(ray.ray.origin.clone().add(ray.ray.direction));
    const hit = now.pick([from.x, from.y, from.z], [to.x - from.x, to.y - from.y, to.z - from.z]);
    if (!hit || now.data.look[hit.corner * 4 + 3] < 0.15) return null; // missed, or where the picture has faded out
    const id = now.V.LABELS[now.data.zone[hit.corner]]; // every triangle belongs to one spot
    return id === "none" ? null : { id, side: sideOf(hit.x) };
  };
  const hover = (s, e) => {
    const key = s && !s.id.startsWith("to-") ? s.side + ":" + s.id : null;
    if (key !== over) { over = key; marks(); redraw(); }
    onHover(s, e);
  };
  let drag = null;
  const lookAt = (y) => { const f = now.V.frame; level = Math.min(f.y + f.h * 0.8, Math.max(f.y - f.h * 0.8, y)); now.mesh.position.y = -level; };
  canvas.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, from: goal, tilt, moved: false, level }; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine without */ } };
  canvas.onpointermove = (e) => {
    if (!drag) { if (e.pointerType === "mouse") { const s = spotAt(e); canvas.style.cursor = s ? "pointer" : "grab"; if (now) hover(s, e); } return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; canvas.style.cursor = "grabbing"; if (now) hover(null, e); onMove(); }
    if (!drag.moved || !now) return;
    goal = angle = drag.from + dx * 0.011;
    if (near) lookAt(drag.level + (dy * 2 * (cam.position.z - now.V.frame.w * 0.3) * HALF) / canvas.clientHeight); // zoomed in: up and down moves along
    else if (e.pointerType === "mouse") tilt = Math.max(-0.6, Math.min(0.6, drag.tilt + dy * 0.006));
    redraw();
  };
  canvas.onpointerup = (e) => {
    const tap = drag && !drag.moved; drag = null; const s = tap && spotAt(e);
    if (s) s.id.startsWith("to-") ? onGo(s.id.slice(3)) : onPick(s.id, s.side);
  };
  canvas.onpointercancel = () => { drag = null; };
  canvas.onpointerleave = (e) => { if (!drag && now) hover(null, e); };
  canvas.addEventListener("webglcontextlost", (e) => { if (gone) return; e.preventDefault(); close(); onLost(); });
  window.addEventListener("hashchange", close);
  canvas.setAttribute("aria-hidden", "true"); // the list beside it is the accessible way in

  await load("hand"); // if this fails the page keeps its list
  box.replaceChildren(canvas);
  watch.observe(box);

  function apply(m, { hand, area, notedSpots, face, zoom }) {
    if (m !== now) { if (now) turn.remove(now.mesh); now = m; over = null; turn.add(m.mesh); goal = angle = tilt = 0; near = null; }
    side = hand; picked = area; noted = new Set(notedSpots);
    const flip = !m.V.paired && side === "left" ? -1 : 1;
    m.mesh.scale.x = flip; m.mesh.position.x = -m.V.frame.x * flip;
    marks();
    const spot = m.facing[area + (m.V.paired && side === "left" ? ":left" : "")], f = face === "spot" ? spot : null;
    if (zoom !== near || (near && face === "spot")) { // from the list, or when zooming, bring the spot to the middle
      near = zoom;
      lookAt(!near ? m.V.frame.y : spot ? spot[2] / spot[3] : m.V.frame.near);
      canvas.style.touchAction = near ? "none" : "pan-y";
      fit();
    }
    const to = f ? -Math.atan2(f[0], f[1]) * flip : typeof face === "number" ? ((face * Math.PI) / 180) * flip : null;
    if (to !== null) { goal = to + Math.round((goal - to) / (2 * Math.PI)) * 2 * Math.PI; tilt = 0; } // the shorter way round
    redraw();
  }
  return {
    /* face: an angle in degrees to turn to, or "spot" to bring the chosen spot to the front */
    set(state) {
      if (gone) return;
      const turnNo = ++wanted, m = made[state.view];
      if (m) return apply(m, state);
      load(state.view).then((ready) => { if (!gone && turnNo === wanted) apply(ready, state); }).catch(() => { if (!gone) { close(); onLost(); } });
    },
    close,
  };
}

/* =====================================================================
 *  Notice — draws the hand, arm or back with Three.js and reports which
 *  spot was tapped. Three.js (536 KB, 137 KB zipped) is loaded only when
 *  this page opens. bodyView() rejects if WebGL or the file isn't there;
 *  the page then keeps its plain list of spots, which does the same job.
 * ===================================================================== */
const SHADES = ["#d99c89", "#c27a67", "#e3b3a1", "#cd8b72", "#b86f60", "#dba58a"]; // neighbours always get different ones

async function bodyView(box, { onPick, onGo, onLost }) {
  const T = await import("./vendor/three.min.js");
  const canvas = document.createElement("canvas");
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); // throws without WebGL

  /* One model per view, made the first time that view is opened */
  const made = {};
  function model(name) {
    if (made[name]) return made[name];
    const V = BodyMesh.VIEWS[name], data = BodyMesh.build(name), count = data.zone.length, geo = new T.BufferGeometry();
    const color = new T.BufferAttribute(new Float32Array(count * 3), 3), fibre = new T.BufferAttribute(new Float32Array(count * 2), 2);
    const isMuscle = (id) => V.IDS.includes(id) && !V.TENDON.has(id);
    const facing = {}; // the average direction each spot faces, so choosing from the list can turn it to the front
    for (let v = 0; v < count; v++) {
      const id = V.LABELS[data.zone[v]], [x, y, z] = data.position.subarray(v * 3, v * 3 + 3);
      fibre.setXY(v, V.fibre(x, y, z, id) * V.freq, isMuscle(id) ? 1 : 0); // (where across the muscle, is it muscle)
      const f = (facing[id + (V.paired && x < 0 ? ":left" : "")] ||= [0, 0, 0, 0]);
      f[0] += data.normal[v * 3]; f[1] += data.normal[v * 3 + 2]; f[2] += y; f[3]++; // ... and its average height
    }
    geo.setAttribute("position", new T.BufferAttribute(data.position, 3)); geo.setAttribute("normal", new T.BufferAttribute(data.normal, 3));
    geo.setAttribute("color", color); geo.setAttribute("fibre", fibre); geo.setIndex(new T.BufferAttribute(data.index, 1));
    const shade = [];
    V.LABELS.forEach((id, i) => { const used = [...data.touch[i]].map((k) => shade[k]); shade[i] = isMuscle(id) ? SHADES.findIndex((_, k) => !used.includes(k)) : -1; });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.y = -V.frame.y;
    return (made[name] = { V, data, count, geo, color, facing, mesh, shade: shade.map((k) => (k < 0 ? null : new T.Color(SHADES[k]))) });
  }

  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  mat.onBeforeCompile = (s) => { // fine lines along the muscles, so they read as muscle
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 fibre; varying vec2 vFibre;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFibre = fibre;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFibre;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb *= 1.0 - 0.13 * vFibre.y * smoothstep(0.1, 1.0, sin(vFibre.x));`);
  };
  const turn = new T.Group(), scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 200);
  const key = new T.DirectionalLight(0xffffff, 2.1); key.position.set(-8, 12, 18);
  const rim = new T.DirectionalLight(0xffe3cc, 0.9); rim.position.set(12, 4, -10);
  scene.add(turn, key, rim, new T.HemisphereLight(0xffffff, 0xd8c4b0, 1.5));

  const paint = { tendon: new T.Color("#efdccb"), other: new T.Color("#e6e1da"), noted: new T.Color("#b98a3c"), on: new T.Color("#9c2415") };
  let now = null, side = "right", picked = null, noted = new Set(), frame = 0, angle = 0, goal = 0, tilt = 0, near = false, level = 0, gone = false;
  const sideOf = (x) => (now.V.paired ? (x < 0 ? "left" : "right") : side);
  function recolour() {
    const { V, data, count, color, shade } = now, p = paint.tendon;
    for (let v = 0; v < count; v++) {
      const k = data.zone[v], id = V.LABELS[k], here = sideOf(data.position[v * 3]);
      const on = id === picked && here === side;
      const c = on ? paint.on : noted.has(here + ":" + id) ? paint.noted : shade[k] || (V.TENDON.has(id) ? p : paint.other);
      const e = data.edge[v] && !on ? 0.6 : 0;
      color.setXYZ(v, c.r + (p.r - c.r) * e, c.g + (p.g - c.g) * e, c.b + (p.b - c.b) * e);
    }
    color.needsUpdate = true;
  }
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const draw = () => { // only when something changed: no constant animation, no battery drain
    frame = 0;
    if (gone) return;
    if (!canvas.isConnected) return close(); // the student left the page
    angle = calm || Math.abs(goal - angle) < 0.01 ? goal : angle + (goal - angle) * 0.18;
    turn.rotation.set(tilt, angle, 0);
    gl.render(scene, cam);
    if (angle !== goal) redraw();
  };
  const redraw = () => { frame ||= requestAnimationFrame(draw); };
  const fit = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(w, h, false);
    cam.aspect = w / h;
    const half = Math.tan(Math.PI / 12); // whole hand in view, on narrow phones too
    if (now) { const f = now.V.frame; cam.position.z = Math.max(f.h / half, f.w / (half * cam.aspect)) * (near ? 0.46 : 1) + f.w * 0.3; }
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
    const r = canvas.getBoundingClientRect();
    at.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    turn.rotation.set(tilt, angle, 0); scene.updateMatrixWorld();
    ray.setFromCamera(at, cam);
    const hit = now && ray.intersectObject(now.mesh)[0];
    if (!hit) return null;
    const { V, data } = now, P = data.position, q = now.mesh.worldToLocal(hit.point.clone()); // the corner nearest the finger
    const far = (v) => (P[v * 3] - q.x) ** 2 + (P[v * 3 + 1] - q.y) ** 2 + (P[v * 3 + 2] - q.z) ** 2;
    const v = [hit.face.a, hit.face.b, hit.face.c].reduce((a, b) => (far(b) < far(a) ? b : a)), id = V.LABELS[data.zone[v]];
    return id === "none" ? null : { id, side: sideOf(P[v * 3]) };
  };
  let drag = null;
  const lookAt = (y) => { const f = now.V.frame; level = Math.min(f.y + f.h * 0.8, Math.max(f.y - f.h * 0.8, y)); now.mesh.position.y = -level; };
  canvas.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, from: goal, tilt, moved: false, level }; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine without */ } };
  canvas.onpointermove = (e) => {
    if (!drag) { if (e.pointerType === "mouse") canvas.style.cursor = spotAt(e) ? "pointer" : "grab"; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) drag.moved = true;
    if (!drag.moved) return;
    goal = angle = drag.from + dx * 0.011;
    if (near) lookAt(drag.level + (dy * 2 * (cam.position.z - now.V.frame.w * 0.3) * Math.tan(Math.PI / 12)) / canvas.clientHeight); // zoomed in: up and down moves along
    else if (e.pointerType === "mouse") tilt = Math.max(-0.6, Math.min(0.6, drag.tilt + dy * 0.006));
    redraw();
  };
  canvas.onpointerup = (e) => { const tap = drag && !drag.moved; drag = null; const s = tap && spotAt(e);
    if (s) s.id.startsWith("to-") ? onGo(s.id.slice(3)) : onPick(s.id, s.side); };
  canvas.onpointercancel = () => { drag = null; };
  canvas.addEventListener("webglcontextlost", (e) => { if (gone) return; e.preventDefault(); close(); onLost(); });
  window.addEventListener("hashchange", close);

  canvas.setAttribute("aria-hidden", "true"); // the list beside it is the accessible way in
  box.replaceChildren(canvas);
  watch.observe(box);

  return {
    /* face: an angle in degrees to turn to, or "spot" to bring the chosen spot to the front */
    set({ view, hand, area, notedSpots, face, zoom }) {
      if (gone) return;
      const m = model(view);
      if (m !== now) { if (now) turn.remove(now.mesh); now = m; turn.add(m.mesh); goal = angle = tilt = 0; near = null; }
      side = hand; picked = area; noted = new Set(notedSpots);
      const flip = !m.V.paired && side === "left" ? -1 : 1;
      m.mesh.scale.x = flip; m.mesh.position.x = -m.V.frame.x * flip;
      recolour();
      const spot = m.facing[area + (m.V.paired && side === "left" ? ":left" : "")];
      const f = face === "spot" ? spot : null;
      if (zoom !== near || (near && face === "spot")) { // from the list, or when zooming, bring the spot to the middle
        near = zoom;
        lookAt(!near ? m.V.frame.y : spot ? spot[2] / spot[3] : m.V.frame.near);
        canvas.style.touchAction = near ? "none" : "pan-y";
        fit();
      }
      const to = f ? -Math.atan2(f[0], f[1]) * flip : typeof face === "number" ? ((face * Math.PI) / 180) * flip : null;
      if (to !== null) { goal = to + Math.round((goal - to) / (2 * Math.PI)) * 2 * Math.PI; tilt = 0; } // the shorter way round
      redraw();
    },
    close,
  };
}

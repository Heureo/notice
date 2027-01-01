/* =====================================================================
 *  Notice — draws the hand with Three.js and reports which area was tapped.
 *  Three.js (536 KB, 137 KB zipped) is loaded only when this page opens.
 *  handView() rejects if WebGL or the file isn't available; the page then
 *  keeps its plain list of areas, which does the same job.
 * ===================================================================== */
/* A shade and a fibre direction per muscle, so neighbours can be told apart */
const SHADES = { "thumb-base": "#c98573", "little-side": "#cf8f7b", palm: "#dda795", web: "#c98573", back: "#d79a87", "forearm-palm": "#d3937f", "forearm-back": "#cf8f7b" };
const SLANT = { "thumb-base": -0.75, web: -0.6, "little-side": 0.18 };

async function handView(box, { onPick, onLost }) {
  const T = await import("./vendor/three.min.js");
  const canvas = document.createElement("canvas");
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); // throws without WebGL
  const data = HandMesh.build(), count = data.zone.length;

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(data.position, 3));
  geo.setAttribute("normal", new T.BufferAttribute(data.normal, 3));
  geo.setIndex(new T.BufferAttribute(data.index, 1));
  const color = new T.BufferAttribute(new Float32Array(count * 3), 3), fibre = new T.BufferAttribute(new Float32Array(count * 2), 2);
  for (let v = 0; v < count; v++) { // (where across the muscle, is it muscle)
    const id = HandMesh.IDS[data.zone[v]], x = data.position[v * 3], y = data.position[v * 3 + 1];
    const slant = SLANT[id] || 0;
    fibre.setXY(v, slant ? x * Math.cos(slant) + y * Math.sin(slant) : x / (1 + 0.04 * Math.abs(y + 1)), HandMesh.MUSCLE.has(id) ? 1 : 0);
  }
  geo.setAttribute("color", color); geo.setAttribute("fibre", fibre);

  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  mat.onBeforeCompile = (s) => { // fine lines along the muscles, so they read as muscle
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 fibre; varying vec2 vFibre;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFibre = fibre;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFibre;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb *= 1.0 - 0.13 * vFibre.y * smoothstep(0.1, 1.0, sin(vFibre.x * 17.0));`);
  };
  const mesh = new T.Mesh(geo, mat), turn = new T.Group(), scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 200);
  mesh.position.y = -4.4; turn.add(mesh);
  const key = new T.DirectionalLight(0xffffff, 2.1); key.position.set(-8, 12, 18);
  const rim = new T.DirectionalLight(0xffe3cc, 0.9); rim.position.set(12, 4, -10);
  scene.add(turn, key, rim, new T.HemisphereLight(0xffffff, 0xd8c4b0, 1.5));

  const shade = Object.fromEntries(Object.entries(SHADES).map(([k, v]) => [k, new T.Color(v)]));
  const paint = { tendon: new T.Color("#efdccb"), noted: new T.Color("#c98a5a"), on: new T.Color("#a8321f") };
  let picked = null, noted = new Set(), frame = 0, angle = 0, goal = 0, tilt = 0, gone = false;
  function recolour() {
    for (let v = 0; v < count; v++) {
      const id = HandMesh.IDS[data.zone[v]];
      const c = id === picked ? paint.on : noted.has(id) ? paint.noted : shade[id] || paint.tendon;
      const e = data.edge[v] && id !== picked ? 0.6 : 0, p = paint.tendon;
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
    cam.position.z = Math.max(15.2 / half, 8.6 / (half * cam.aspect)) + 2;
    cam.updateProjectionMatrix(); redraw();
  };
  const watch = new ResizeObserver(fit);
  function close() {
    if (gone) return;
    gone = true;
    watch.disconnect(); window.removeEventListener("hashchange", close); cancelAnimationFrame(frame);
    geo.dispose(); mat.dispose(); gl.dispose(); canvas.remove();
  }

  /* drag sideways to turn, tap to choose; up-and-down still scrolls the page on touch */
  const ray = new T.Raycaster(), at = new T.Vector2();
  const areaAt = (e) => {
    const r = canvas.getBoundingClientRect();
    at.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    turn.rotation.set(tilt, angle, 0); scene.updateMatrixWorld();
    ray.setFromCamera(at, cam);
    const hit = ray.intersectObject(mesh)[0];
    return hit ? HandMesh.IDS[data.zone[hit.face.a]] : null;
  };
  let drag = null;
  canvas.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, from: goal, tilt, moved: false }; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine without */ } };
  canvas.onpointermove = (e) => {
    if (!drag) { if (e.pointerType === "mouse") canvas.style.cursor = areaAt(e) ? "pointer" : "grab"; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) drag.moved = true;
    if (!drag.moved) return;
    goal = angle = drag.from + dx * 0.011;
    if (e.pointerType === "mouse") tilt = Math.max(-0.6, Math.min(0.6, drag.tilt + dy * 0.006));
    redraw();
  };
  canvas.onpointerup = (e) => { const tap = drag && !drag.moved; drag = null; const id = tap && areaAt(e); if (id) onPick(id); };
  canvas.onpointercancel = () => { drag = null; };
  canvas.addEventListener("webglcontextlost", (e) => { if (gone) return; e.preventDefault(); close(); onLost(); });
  window.addEventListener("hashchange", close);

  canvas.setAttribute("aria-hidden", "true"); // the list beside it is the accessible way in
  box.replaceChildren(canvas);
  recolour(); watch.observe(box); fit();

  return {
    set({ hand, area, notedAreas, side }) {
      if (gone) return;
      mesh.scale.x = hand === "left" ? -1 : 1;
      picked = area; noted = new Set(notedAreas); recolour();
      if (side) { // nearest turn that shows that side
        const face = side === "back" ? Math.PI : 0;
        goal = face + Math.round((goal - face) / (2 * Math.PI)) * 2 * Math.PI; tilt = 0;
      }
      redraw();
    },
    close,
  };
}

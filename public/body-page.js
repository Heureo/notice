/* =====================================================================
 *  Notice — the "Where does it hurt, or feel stuck?" page (#/body) and the saved notes.
 *  Uses helpers from app.js (store, esc, ic, me, ...) at call time.
 * ===================================================================== */
const allBodyNotes = () => { const v = store.get("bodyNotes", []); return Array.isArray(v) ? v : []; };
const myBodyNotes = () => allBodyNotes().filter((n) => n.studentId === me().id && COPY.body.areas[n.area]);
const noteDate = (n) => new Date(n.at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const groupOf = (area) => COPY.body.groups[COPY.body.areas[area].group];
const limbOf = (area) => (COPY.body.areas[area] && groupOf(area).view === "back" ? "back" : "arm"); // hand and arm count as one
const spotName = (area) => { const a = COPY.body.areas[area]; return a.name + (a.muscle ? ` (${a.muscle})` : ""); };
const sideName = (side, view) => `${COPY.body.sides[side]} ${COPY.body.views[view].part}`; // "Left hand", "Right side"
const noteName = (n) => `${sideName(n.hand, groupOf(n.area).view)} · ${spotName(n.area)}`;
const noteFeels = (n) => (n.feels || []).filter((f) => COPY.body.feels[f]).map((f) => COPY.body.feels[f][0]);
const lowerFirst = (s) => s[0].toLowerCase() + s.slice(1);
const noteShareText = (n) => {
  const feels = noteFeels(n).map(lowerFirst), list = feels.length > 1 ? feels.slice(0, -1).join(", ") + " and " + feels.at(-1) : feels[0] || "";
  return COPY.body.shareText(`${lowerFirst(sideName(n.hand, groupOf(n.area).view))}, ${lowerFirst(spotName(n.area))}`, list, lowerFirst(COPY.body.levels[n.level][0]), noteDate(n));
};
const isShared = (n) => Boolean(n.sharedId) && store.get("sharedQuestions", []).some((q) => q.id === n.sharedId);
const bodyButton = () => `<button class="btn ghost body-btn" data-body>${ic("heart")} ${esc(COPY.body.open)}</button>`;

/* Any "Show where it hurts" button, wherever it is drawn */
document.addEventListener("click", (e) => { if (e.target.closest?.("[data-body]")) location.hash = "#/body"; });

/* The notice tied to one saved note. `full` adds the rest step and what to look at. */
function bodyFlagHtml(n, full) {
  const B = COPY.body, f = BodyNotes.flagFor(n, myBodyNotes(), limbOf), g = groupOf(n.area), look = B.areas[n.area].look || g.look, grown = f.kind === "grownup", self = selfMode();
  return `<div class="body-flag ${f.kind}">
    <strong>${ic(grown ? "heart" : "flag")} ${esc(grown ? B.flagGrownup : B.flag)}</strong>
    ${grown ? `<p>${esc(B.grownup)}</p>` : ""}
    ${f.returning ? `<p>${esc(B.returning(n.hand, B.limbs[limbOf(n.area)], f.days))}</p>` : ""}
    <p>${esc(B.check)}</p>
    ${full ? `${self ? "" : `<p>${esc(B.lookWith(TEACHER_NAME, look))}</p>`}
      ${grown ? "" : `<p>${esc(self ? BODY_KINDNESS.tired : BODY_KINDNESS[g.rest])}</p>`}
      <p>${esc(self ? B.persistsSelf : B.persists)}</p>` : ""}
  </div>`;
}
function bodyNoteHtml(n, full = false) {
  const shared = isShared(n);
  return `<div class="body-note" data-note="${esc(n.id)}">
    <div class="entry-meta"><strong>${esc(noteName(n))}</strong>${[...noteFeels(n), COPY.body.levels[n.level][0]].map((t) => `<span class="feel-tag">${esc(t)}</span>`).join("")}<span>${ic("calendar")} ${esc(noteDate(n))}</span></div>
    ${bodyFlagHtml(n, full)}
    ${selfMode() ? "" : shared
      ? `<p class="understood">${ic("check")} ${esc(TEACHER_NAME)} can see this: “${esc(noteShareText(n))}”</p>`
      : `<p class="muted small">${ic("lock")} If you tell ${esc(TEACHER_NAME)}, she'll see: “${esc(noteShareText(n))}”</p>`}
    <div class="body-acts">
      ${selfMode() ? "" : `<button class="btn ${shared ? "text" : "walnut"}" data-note-act="${shared ? "unshare" : "share"}">${shared ? "Take it back" : `${ic("teacher")} Tell ${esc(TEACHER_NAME)}`}</button>`}
      <button class="btn text" data-note-act="remove">Delete note</button>
    </div></div>`;
}
const bodyNotesSection = (exceptId) => { // exceptId: already shown above, just saved
  const notes = myBodyNotes().filter((n) => n.id !== exceptId);
  if (exceptId && !notes.length) return "";
  return `<section id="bodyNotes"><h3>${ic("heart")} ${esc(COPY.body.listHead)}</h3>
    ${notes.length ? notes.map((n) => bodyNoteHtml(n)).join("") : `<p class="side-empty">${esc(COPY.body.empty)}</p>`}</section>`;
};

/* Share, take back, delete. Goes into the same list as the questions the student brings,
   but without bumpDev(): pain never reaches the developer's numbers. */
function changeBodyNote(id, act) {
  const all = allBodyNotes(), n = all.find((x) => x.id === id);
  if (!n) return;
  const questions = store.get("sharedQuestions", []).filter((q) => q.id !== n.sharedId);
  n.sharedId = null;
  if (act === "share") { n.sharedId = "body-" + n.id; questions.push({ id: n.sharedId, from: me().name, text: noteShareText(n) }); }
  store.set("sharedQuestions", questions);
  store.set("bodyNotes", act === "remove" ? all.filter((x) => x !== n) : all);
  refreshQuestionsPanel();
}
function bindBodyNotes(root, after) {
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-note-act]");
    if (!b) return;
    changeBodyNote(b.closest("[data-note]").dataset.note, b.dataset.noteAct);
    after();
  });
}

/* The list of spots for one view. It is the whole picture in words, so it is also the
   way in for keyboards, screen readers and devices without WebGL (where every group is open). */
const spotListHtml = (view, allOpen) => Object.entries(COPY.body.groups).filter(([, g]) => g.view === view).map(([key, g]) => {
  const spots = Object.entries(COPY.body.areas).filter(([, a]) => a.group === key && !a.old);
  return `<details class="spot-group" data-group="${key}"${allOpen ? " open" : ""}><summary><span>${esc(g.name)}</span><small>${spots.length}</small></summary>
    <div class="spot-list" role="group" aria-label="${esc(g.name)}">${spots.map(([id, a]) =>
      `<button class="spot" data-area="${id}"><strong>${esc(a.name)}</strong>${a.muscle ? `<span>${esc(a.muscle)}</span>` : ""}</button>`).join("")}</div></details>`;
}).join("");

function viewBody() {
  setChrome(myName());
  const B = COPY.body, ids = Object.keys(B.areas).filter((id) => !B.areas[id].old);
  let view = "hand", hand = "right", area = null, level = null, feels = [], picture = null, savedId = null, zoom = false, waiting = true, facing = 0;
  const chips = (attr, list) => list.map(([value, label]) => `<button data-${attr}="${esc(value)}">${esc(label)}</button>`).join("");
  renderStudent(`
    <div class="card fade-in body-card">
      <h2>${esc(B.header)}</h2>
      <p class="muted">${esc(B.intro)}</p>
      <div class="body-tabs" role="group" aria-label="Part of the body">${Object.entries(B.views).map(([k, v]) => `<button class="body-tab" data-view="${k}">${esc(v.name)}</button>`).join("")}</div>
      <div class="stage" id="stage">
        <div class="stage-top">
          <div class="seg" id="sides" role="group" aria-label="Which side"></div>
          <button class="seg-one" data-zoom hidden>${esc(B.zoomIn)}</button>
        </div>
        <div class="hand-box" id="handBox"><p class="muted">Getting the picture ready…</p></div>
        <div class="stage-tip" id="stageTip" aria-hidden="true" hidden></div>
        <div class="stage-foot" id="stageFoot" hidden><div class="seg" id="turns" role="group" aria-label="Turn the picture"></div></div>
      </div>
      <div class="body-under"><p class="body-picked" id="picked" aria-live="polite"></p>
        <p class="legend" id="legend" aria-hidden="true" hidden><span class="dot on"></span>${esc(B.legend.on)} <span class="dot noted"></span>${esc(B.legend.noted)}</p></div>
      <div id="askWrap" hidden>
        <h3 id="feelAsk">${esc(B.feelAsk)}</h3>
        <p class="muted small">${esc(B.feelHint)}</p>
        <div class="levels feels" role="group" aria-labelledby="feelAsk">${BodyNotes.FEELS.map((f) => `<button class="level" data-feel="${f}"><strong>${esc(B.feels[f][0])}</strong><span>${esc(B.feels[f][1])}</span></button>`).join("")}</div>
        <h3 id="levelAsk">${esc(B.levelAsk)}</h3>
        <div class="levels" role="group" aria-labelledby="levelAsk">${BodyNotes.LEVELS.map((l) => `<button class="level" data-level="${l}"><strong>${esc(B.levels[l][0])}</strong><span>${esc(B.levels[l][1])}</span></button>`).join("")}</div>
        <button class="btn walnut" id="bodySave" disabled>${ic("check")} ${esc(B.save)}</button>
      </div>
      <div id="bodySaved" role="status"></div>
      <h3>${esc(B.listTitle)}</h3>
      <div id="spots"></div>
      <p class="muted small">${esc(B.deep)}</p>
      <p class="privacy">${ic("lock")} ${esc(selfMode() ? B.privacySelf : B.privacy)}</p>
      <div id="bodyList">${bodyNotesSection()}</div>
      <div class="row"><button class="btn ghost" id="bodyBack">${esc(COPY.backHome)}</button></div>
    </div>`);
  const card = $app.querySelector(".body-card"), $ = (id) => document.getElementById(id);

  const mark = (attr, test) => card.querySelectorAll(`[data-${attr}]`).forEach((b) => { const on = test(b.dataset[attr]); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  const tip = (s, e) => { // the name under the pointer (mouse only)
    const t = $("stageTip"); if (!t) return;
    t.hidden = !s; if (!s) return;
    t.textContent = s.id.startsWith("to-") ? B.goTo[s.id.slice(3)] : B.areas[s.id].name;
    const r = $("stage").getBoundingClientRect(), x = e.clientX - r.left;
    t.style.left = Math.min(r.width - t.offsetWidth - 10, Math.max(10, x - t.offsetWidth / 2)) + "px"; t.style.top = Math.max(8, e.clientY - r.top - 46) + "px";
  };
  const touched = () => { facing = null; mark("turn", () => false); };
  function refresh(face) {
    if (typeof face === "number") facing = face; else if (face === "spot") facing = null;
    mark("turn", (v) => Number(v) === facing);
    mark("view", (v) => v === view); mark("hand", (v) => v === hand); mark("area", (v) => v === area); mark("level", (v) => v === level); mark("feel", (v) => feels.includes(v));
    $("picked").innerHTML = area ? `${ic("heart")} <b>${esc(sideName(hand, view))} · ${esc(spotName(area))}</b>` : `<span class="muted">${esc(B.pickFirst)}</span>`;
    $("askWrap").hidden = !area; $("bodySave").disabled = !area || !level;
    const group = area && card.querySelector(`[data-group="${B.areas[area].group}"]`); if (group) group.open = true;
    picture?.set({ view, hand, area, face, zoom, notedSpots: myBodyNotes().filter((n) => groupOf(n.area).view === view).map((n) => n.hand + ":" + n.area) });
  }
  function showSaved() {
    const n = myBodyNotes().find((x) => x.id === savedId);
    $("bodySaved").innerHTML = n ? `<h3>${ic("check")} Saved</h3>${bodyNoteHtml(n, true)}` : "";
    $("bodyList").innerHTML = bodyNotesSection(n && savedId);
  }
  const clear = () => { area = level = null; feels = []; };
  function show(next) { // hand, arm or back
    view = next; zoom = false; clear(); savedId = null; showSaved();
    $("sides").innerHTML = chips("hand", Object.keys(B.sides).map((k) => [k, sideName(k, view)]));
    $("turns").innerHTML = chips("turn", B.turns[view].map(([label, deg]) => [String(deg), label]));
    $("spots").innerHTML = spotListHtml(view, !picture && !waiting);
    card.querySelector("[data-zoom]").textContent = B.zoomIn; tip(null);
    refresh(0);
  }
  const pick = (id, face) => { if (id !== area) { level = null; feels = []; } area = id; savedId = null; showSaved(); refresh(face); };
  card.addEventListener("click", (e) => {
    const b = e.target.closest("[data-view],[data-hand],[data-turn],[data-zoom],[data-area],[data-level],[data-feel]");
    if (!b) return;
    const d = b.dataset;
    if (d.view) show(d.view);
    else if (d.hand) { hand = d.hand; refresh(area ? "spot" : undefined); }
    else if ("zoom" in d) { zoom = !zoom; b.textContent = zoom ? B.zoomOut : B.zoomIn; b.setAttribute("aria-pressed", zoom); refresh(); }
    else if (d.turn) refresh(Number(d.turn));
    else if (d.area) { pick(d.area, "spot"); $("picked").scrollIntoView({ block: "center", behavior: "smooth" }); }
    else if (d.feel) { feels = feels.includes(d.feel) ? feels.filter((f) => f !== d.feel) : [...feels, d.feel]; refresh(); }
    else { level = d.level; refresh(); }
  });
  $("bodySave").onclick = () => {
    const n = BodyNotes.make({ studentId: me().id, hand, area, level, feels, areas: ids });
    if (!n) return;
    store.set("bodyNotes", [n, ...allBodyNotes()]);
    savedId = n.id; clear();
    refresh(); showSaved();
    $("bodySaved").scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  bindBodyNotes(card, () => { showSaved(); refresh(); });
  $("bodyBack").onclick = () => (location.hash = "#/student");
  show("hand");

  const noPicture = () => { picture = null; waiting = false; const b = $("handBox"); if (!b) return; b.classList.add("none"); b.innerHTML = `<p class="muted">${esc(B.noModel)}</p>`; $("stageFoot").hidden = $("legend").hidden = card.querySelector("[data-zoom]").hidden = true; $("stage").classList.add("none"); card.querySelectorAll(".spot-group").forEach((d) => (d.open = true)); };
  const box = $("handBox");
  bodyView(box, { onPick: (id, side) => { hand = side; pick(id); }, onGo: show, onHover: tip, onMove: touched, onLost: noPicture }).then((v) => {
    if (!box.isConnected) return v.close(); // left before it was ready
    picture = v; waiting = false; $("stageFoot").hidden = $("legend").hidden = card.querySelector("[data-zoom]").hidden = false; refresh(area ? "spot" : undefined);
  }).catch((e) => { console.info("3D picture unavailable, using the list:", e.message); if (box.isConnected) noPicture(); });
}

/* =====================================================================
 *  Notice — the "Where does it hurt?" page (#/body) and the saved notes.
 *  Uses helpers from app.js (store, esc, ic, me, ...) at call time.
 * ===================================================================== */
const allBodyNotes = () => { const v = store.get("bodyNotes", []); return Array.isArray(v) ? v : []; };
const myBodyNotes = () => allBodyNotes().filter((n) => n.studentId === me().id && COPY.body.areas[n.area]);
const noteDate = (n) => new Date(n.at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const noteName = (n) => `${COPY.body.hands[n.hand]} hand · ${COPY.body.areas[n.area].name}`;
const noteShareText = (n) => COPY.body.shareText(COPY.body.hands[n.hand], COPY.body.areas[n.area].name, COPY.body.levels[n.level][0], noteDate(n));
const isShared = (n) => Boolean(n.sharedId) && store.get("sharedQuestions", []).some((q) => q.id === n.sharedId);
const bodyButton = () => `<button class="btn ghost body-btn" data-body>${ic("heart")} ${esc(COPY.body.open)}</button>`;

/* Any "Show where it hurts" button, wherever it is drawn */
document.addEventListener("click", (e) => { if (e.target.closest?.("[data-body]")) location.hash = "#/body"; });

/* The notice tied to one saved note. `full` adds the rest step and what to look at. */
function bodyFlagHtml(n, full) {
  const B = COPY.body, f = BodyNotes.flagFor(n, myBodyNotes()), a = B.areas[n.area], grown = f.kind === "grownup", self = selfMode();
  return `<div class="body-flag ${f.kind}">
    <strong>${ic(grown ? "heart" : "flag")} ${esc(grown ? B.flagGrownup : B.flag)}</strong>
    ${grown ? `<p>${esc(B.grownup)}</p>` : ""}
    ${f.returning ? `<p>${esc(B.returning(f.days))}</p>` : ""}
    <p>${esc(B.check)}</p>
    ${full ? `${self ? "" : `<p>${esc(B.lookWith(TEACHER_NAME, a.look))}</p>`}
      ${grown ? "" : `<p>${esc(self ? BODY_KINDNESS.tired : BODY_KINDNESS[a.rest])}</p>`}
      <p>${esc(self ? B.persistsSelf : B.persists)}</p>` : ""}
  </div>`;
}
function bodyNoteHtml(n, full = false) {
  const shared = isShared(n);
  return `<div class="body-note" data-note="${esc(n.id)}">
    <div class="entry-meta"><strong>${esc(noteName(n))}</strong><span>${esc(COPY.body.levels[n.level][0])}</span><span>${ic("calendar")} ${esc(noteDate(n))}</span></div>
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

function viewBody() {
  setChrome(myName());
  const B = COPY.body, ids = HandMesh.IDS;
  let hand = "right", area = null, level = null, view = null, savedId = null;
  renderStudent(`
    <div class="card fade-in body-card">
      <h2>${esc(B.header)}</h2>
      <p class="muted">${esc(B.intro)}</p>
      <div class="body-tools">
        <div class="chips" role="group" aria-label="Which hand">${Object.entries(B.hands).map(([k, v]) => `<button class="chip" data-hand="${k}">${v} hand</button>`).join("")}</div>
        <div class="chips" id="sides" role="group" aria-label="Turn the hand" hidden><button class="chip" data-side="palm">Show palm</button><button class="chip" data-side="back">Show back</button></div>
      </div>
      <div class="body-grid">
        <div class="hand-box" id="handBox"><p class="muted">Getting the hand ready…</p></div>
        <div class="area-list" role="group" aria-label="Areas">${ids.map((id) => `<button class="chip" data-area="${id}">${esc(B.areas[id].name)}</button>`).join("")}</div>
      </div>
      <p class="body-picked" id="picked" aria-live="polite"></p>
      <div id="levelWrap" hidden>
        <h3 id="levelAsk">${esc(B.levelAsk)}</h3>
        <div class="levels" role="group" aria-labelledby="levelAsk">${BodyNotes.LEVELS.map((l) => `<button class="level" data-level="${l}"><strong>${esc(B.levels[l][0])}</strong><span>${esc(B.levels[l][1])}</span></button>`).join("")}</div>
        <button class="btn walnut" id="bodySave" disabled>${ic("check")} ${esc(B.save)}</button>
      </div>
      <div id="bodySaved" role="status"></div>
      <p class="privacy">${ic("lock")} ${esc(selfMode() ? B.privacySelf : B.privacy)}</p>
      <div id="bodyList">${bodyNotesSection()}</div>
      <div class="row"><button class="btn ghost" id="bodyBack">${esc(COPY.backHome)}</button></div>
    </div>`);
  const card = $app.querySelector(".body-card"), $ = (id) => document.getElementById(id);

  const mark = (attr, value) => card.querySelectorAll(`[data-${attr}]`).forEach((b) => { const on = b.dataset[attr] === value; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  function refresh(side) {
    mark("hand", hand); mark("area", area); mark("level", level);
    $("picked").innerHTML = area ? `${ic("heart")} <b>${esc(B.hands[hand])} hand · ${esc(B.areas[area].name)}</b>` : "";
    $("levelWrap").hidden = !area; $("bodySave").disabled = !area || !level;
    view?.set({ hand, area, side, notedAreas: myBodyNotes().filter((n) => n.hand === hand).map((n) => n.area) });
  }
  function showSaved() {
    const n = myBodyNotes().find((x) => x.id === savedId);
    $("bodySaved").innerHTML = n ? `<h3>${ic("check")} Saved</h3>${bodyNoteHtml(n, true)}` : "";
    $("bodyList").innerHTML = bodyNotesSection(n && savedId);
  }
  const pick = (id, fromList) => { // from the list, turn the hand to show the spot
    area = id; level = null; savedId = null; showSaved();
    refresh(fromList ? (["back", "web"].includes(id) || id.endsWith("-back") ? "back" : "palm") : undefined);
  };
  card.addEventListener("click", (e) => {
    const b = e.target.closest("[data-hand],[data-side],[data-area],[data-level]");
    if (!b) return;
    if (b.dataset.hand) { hand = b.dataset.hand; refresh(); }
    else if (b.dataset.side) refresh(b.dataset.side);
    else if (b.dataset.area) pick(b.dataset.area, true);
    else { level = b.dataset.level; refresh(); }
  });
  $("bodySave").onclick = () => {
    const n = BodyNotes.make({ studentId: me().id, hand, area, level, areas: ids });
    if (!n) return;
    store.set("bodyNotes", [n, ...allBodyNotes()]);
    savedId = n.id; area = level = null;
    refresh(); showSaved();
    $("bodySaved").scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  bindBodyNotes(card, () => { showSaved(); refresh(); });
  $("bodyBack").onclick = () => (location.hash = "#/student");
  refresh();

  const noModel = () => { view = null; const b = $("handBox"); if (!b) return; b.classList.add("none"); b.innerHTML = `<p class="muted">${esc(B.noModel)}</p>`; $("sides").hidden = true; };
  const box = $("handBox");
  handView(box, { onPick: (id) => pick(id, false), onLost: noModel }).then((v) => {
    if (!box.isConnected) return v.close(); // left before it was ready
    view = v; $("sides").hidden = false; refresh();
  }).catch((e) => { console.info("3D hand unavailable, using the list:", e.message); if (box.isConnected) noModel(); });
}

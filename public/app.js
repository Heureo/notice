/* =====================================================================
 *  Notice — piano reflection app (hackathon demo)
 *  Routes: #/login  #/student  #/reflect  #/result  #/journal  #/body  #/teacher  #/dev
 *  The Gemini call happens on the server (server.js) so the API key
 *  never reaches the browser.
 * ===================================================================== */

const $app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- tiny persisted state (localStorage, demo only) ---------- */
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("notice." + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem("notice." + k, JSON.stringify(v)); },
};
const DEMO_KEYS = ["meiTodayScore", "journal", "sharedQuestions", "devEvents", "lessons", "chatToday", "bodyNotes"];
let lastResult = null;
let sessionOpen = false; // one practice session can hold several prompts ("Add another thought")

/* ---------- Who is using the app (first-time onboarding) ----------
   profile: null on first visit, then { mode: "teacher" | "self", id, name, age }.
   "teacher": linked to Ms. Tan's studio with an invite code. "self": learning alone. */
const INVITE_CODE = "DEMO-TEACHER-01"; // sample code for the demo
const getProfile = () => store.get("profile", null);
const selfMode = () => getProfile()?.mode === "self";
function me() {
  const p = getProfile();
  if (!p || p.id === DEMO_STUDENT.id) return { ...DEMO_STUDENT, about: MEI_ABOUT };
  return { id: p.id, name: p.name || "", age: p.age || 10, level: p.mode === "self" ? "Learning on my own" : "New student", piece: "", joined: true, about: p.about || null };
}
const myName = () => me().name || "Me";
/* A student's journal: what was wrapped up on this device, plus Mei's sample week */
function journalFor(id) {
  const mine = me().id === id ? store.get("journal", []) : [];
  return [...mine, ...(id === DEMO_STUDENT.id ? SAMPLE_JOURNAL : [])];
}
const myJournal = () => journalFor(me().id);
const weekMinutes = (id = me().id) => journalFor(id).reduce((t, e) => t + e.minutes, 0);
/* Practice meter target: the lesson minimum with a teacher, a gentle 3 h aim alone */
const myMeter = (minutes = weekMinutes()) => selfMode()
  ? practiceMeter(minutes, PRACTICE.targetLowMinutes, { label: "weekly aim", onText: "Aim reached" })
  : practiceMeter(minutes, PRACTICE.minimumForAge(me().age));

/* =====================================================================
 *  REFLECTION AGENT
 *  callReflectionAgent(reflectionText) → organised result object.
 *  Sends the text to /api/reflect, where server.js calls Gemini with the
 *  prompt from agent-prompt.js. If the server has no GEMINI_API_KEY (or
 *  anything fails), falls back to an offline demo reply.
 * ===================================================================== */
async function callReflectionAgent(reflectionText, student = me()) {
  try {
    const res = await fetch("/api/reflect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: reflectionText, age: student.age, self: selfMode() }),
    });
    if (!res.ok) throw new Error(`Server ${res.status}: ${await res.text()}`);
    return { ...normaliseResult(await res.json()), source: "gemini" };
  } catch (err) {
    console.info("Using offline demo reply:", err.message);
    return { ...normaliseResult(mockReflectionAgent(reflectionText)), source: "offline" };
  }
}

/* Deliverable 1 JSON (+ partial_answers) → what the screens use */
function normaliseResult(r) {
  const score = Math.min(10, Math.max(1, Math.round(Number(r.thinking_score) || 5)));
  const summary = String(r.clean_summary || "").split(/\n+/).map((x) => x.replace(/^\s*[•\-*]\s*/, "").trim()).filter(Boolean);
  const qs = (Array.isArray(r.shareable_questions) ? r.shareable_questions : []).filter(Boolean);
  const partials = Array.isArray(r.partial_answers) ? r.partial_answers : [];
  return {
    summary,
    ownThinking: r.own_thinking_check || "minimal",
    thinkingScore: score,
    scoreReason: r.score_reason || SCORE_RUBRIC.bandFor(score).line,
    warmReply: r.warm_reply || "",
    suggestion: r.temporary_fix || "",
    fixAcknowledged: false,
    hasWhy: Boolean(r.has_why_question) || qs.length > 0,
    questions: qs.map((q, i) => ({ text: q, partialAnswer: partials[i] || "", understood: false, state: "open", sharedId: null })),
  };
}

/* Offline fallback so the demo never breaks (no key / no network).
   Known samples return their written replies; anything else is scored with
   the Deliverable 2 rubric and answered with Deliverable 3/4 text. */
function mockReflectionAgent(text) {
  const t = text.trim();
  const known = [...STUDENT_SAMPLES, ...D6_CASES].find((x) => x.text.trim() === t);
  if (known) return structuredClone(known.offline);

  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const lower = t.toLowerCase();
  const sentences = t.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
  const whyQs = sentences.filter((x) => /\b(why|how come)\b/i.test(x));
  const sensation = /(sore|ache|aching|hurt|pain|tight|tense|stretch|tired|heavy)/i.test(lower);
  const specific = sensation || /\b(bar|bars|left hand|right hand|thumb|finger|wrist|shoulder|clicked|easier|felt)\b/i.test(lower);
  const named = /(scale|piece|minuet|practi[cs]e|played|sonatina|arpeggio|sight)/i.test(lower);
  const score = whyQs.length ? 9 : specific ? 7 : named ? 4 : 2;
  const fix = !sensation ? null
    : /shoulder|neck/i.test(lower) ? BODY_KINDNESS.shoulder
    : /stretch/i.test(lower) ? BODY_KINDNESS.stretch
    : /tired|heavy/i.test(lower) ? BODY_KINDNESS.tired
    : BODY_KINDNESS.handWrist;
  const warm = sensation ? WARM_REPLIES.ache
    : whyQs.length ? WARM_REPLIES.why
    : /click|suddenly|easier|got it/i.test(lower) ? WARM_REPLIES.clicked
    : WARM_REPLIES.quiet;
  return {
    clean_summary: sentences.slice(0, 3).map((x) => "• " + cap(x)).join("\n"),
    own_thinking_check: score <= 3 ? "minimal" : "genuine",
    thinking_score: score,
    score_reason: SCORE_RUBRIC.bandFor(score).line,
    warm_reply: warm,
    temporary_fix: fix,
    has_why_question: whyQs.length > 0,
    shareable_questions: whyQs.map(cap),
    partial_answers: whyQs.map(() => "That's a great thing to wonder about. Try that spot slowly once more and notice what changes—your teacher can help you with the rest."),
  };
}

/* =====================================================================
 *  VIEWS
 * ===================================================================== */
const ICONS = {
  student: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v8M12 5v8M16 5v8M8 13v6M12 13v6M16 13v6"/></svg>`,
  teacher: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>`,
  dev: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`,
  spark: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c.6 5.3 4.7 9.4 10 10-5.3.6-9.4 4.7-10 10-.6-5.3-4.7-9.4-10-10 5.3-.6 9.4-4.7 10-10z"/></svg>`,
};

Object.assign(ICONS, {
  note: ICONS.teacher,
  mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`,
  stop: `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="2.5"/></svg>`,
  send: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>`,
  chart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`,
  book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/></svg>`,
  sprout: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21v-9"/><path d="M12 12C12 7 8 5 4 5c0 4 3 7 8 7z"/><path d="M12 14c0-4 3-6 8-6 0 4-3 6-8 6z"/></svg>`,
  key: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3"/><path d="m17 6 3 3"/><path d="m14.5 8.5 2.5 2.5"/></svg>`,
  info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>`,
  bulb: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/></svg>`,
  question: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/></svg>`,
  pen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4l13 8-13 8z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5v14M16 5v14"/></svg>`,
  flag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>`,
  users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5L15.5 10"/></svg>`,
});

function pianoKeys() {
  const whites = 21; // three octaves
  const blackAfter = [0, 1, 3, 4, 5]; // C# D# F# G# A# within each 7-key octave
  let blacks = "";
  for (let i = 0; i < whites - 1; i++) if (blackAfter.includes(i % 7)) blacks += `<b style="left:calc(${((i + 1) / whites) * 100}% - 1.3%)"></b>`;
  return `<div class="keys" aria-hidden="true">${"<i></i>".repeat(whites)}${blacks}</div>`;
}

/* =====================================================================
 *  PINNED RECORDINGS (student sidebar)
 *  Links only: Google Drive is recognised, any other https link works as
 *  a plain link. No YouTube/Spotify connectors.
 * ===================================================================== */
function getPins() { return store.get("pins", null) ?? SAMPLE_PINS; }
function setPins(p) { store.set("pins", p); }
function isDrive(url) { try { return /^(drive|docs)\.google\.com$/.test(new URL(url).hostname); } catch { return false; } }
function safeUrl(url) {
  try { const u = new URL(url.trim()); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; }
}
const PIN_ICONS = {
  drive: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 3h7.6l6.2 10.7-3.8 6.6H5.8L2 13.7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.2 3l5.9 10.7H22M15.8 3L9.7 13.7 5.8 20.3M2 13.7h12.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  link: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
};

function pinsSidebar() {
  const pins = getPins().filter((p) => !selfMode() || p.by !== "teacher");
  return `
    <aside class="pins" id="pins">
      <div class="pins-head">
        <h3>Pinned recordings</h3>
        <button class="btn text" id="addPin">+ Pin</button>
      </div>
      <form class="pin-form" id="pinForm" novalidate hidden>
        <input id="pinTitle" type="text" placeholder="Name it, e.g. Minuet run-through" maxlength="60" />
        <input id="pinUrl" type="url" placeholder="Paste a Google Drive link" />
        <div class="pin-by" ${selfMode() ? "hidden" : ""}>
          <label><input type="radio" name="pinBy" value="me" checked /> My recording</label>
          <label><input type="radio" name="pinBy" value="teacher" /> From ${esc(TEACHER_NAME)}</label>
        </div>
        <p class="pin-error" id="pinError" hidden></p>
        <div class="q-actions" style="margin-top:8px">
          <button class="btn walnut" type="submit">Pin it</button>
          <button class="btn ghost" type="button" id="pinCancel">Cancel</button>
        </div>
      </form>
      <ul class="pin-list">
        ${pins.length ? pins.map((p) => `
          <li class="pin">
            <span class="pin-icon ${isDrive(p.url) ? "drive" : ""}">${isDrive(p.url) ? PIN_ICONS.drive : PIN_ICONS.link}</span>
            <a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" class="pin-main">
              <span class="pin-title">${esc(p.title)}</span>
              <span class="pin-meta">${p.by === "teacher" ? esc(TEACHER_NAME) : "Me"} · ${isDrive(p.url) ? "Google Drive" : "Link"}${p.added ? ` · ${esc(p.added)}` : ""}</span>
            </a>
            <button class="pin-remove" data-unpin="${esc(p.id)}" title="Unpin" aria-label="Unpin ${esc(p.title)}">×</button>
          </li>`).join("") : `<li class="pin-empty muted">Pin a recording you want to come back to.</li>`}
      </ul>
      <p class="pins-note">Google Drive and other web links. Recordings open in a new tab. Sample links are placeholders.</p>
    </aside>`;
}

function bindPins() {
  const form = document.getElementById("pinForm");
  if (!form) return;
  const err = document.getElementById("pinError");
  document.getElementById("addPin").onclick = () => { form.hidden = !form.hidden; if (!form.hidden) document.getElementById("pinTitle").focus(); };
  document.getElementById("pinCancel").onclick = () => { form.hidden = true; err.hidden = true; };
  form.onsubmit = (e) => {
    e.preventDefault();
    const title = document.getElementById("pinTitle").value.trim();
    const url = safeUrl(document.getElementById("pinUrl").value);
    if (!title) { err.textContent = "Give your recording a name."; err.hidden = false; return; }
    if (!url) { err.textContent = "That doesn't look like a web link. Try copying the share link from Google Drive."; err.hidden = false; return; }
    const by = form.querySelector("input[name=pinBy]:checked").value;
    setPins([{ id: "p" + Date.now(), title, url, by, added: "Today" }, ...getPins()]);
    refreshPins();
  };
  document.querySelectorAll("[data-unpin]").forEach((b) => (b.onclick = () => {
    setPins(getPins().filter((p) => p.id !== b.dataset.unpin));
    refreshPins();
  }));
}
function refreshPins() {
  const old = document.getElementById("pins");
  if (!old) return;
  old.outerHTML = pinsSidebar();
  bindPins();
}

/* "Questions for my teacher" — the questions Mei chose to bring */
function questionsPanel() {
  if (selfMode()) return "";
  const mine = store.get("sharedQuestions", []).filter((q) => q.from === me().name);
  return `
    <section class="side-card" id="myQuestions">
      <h3>Questions for my teacher</h3>
      ${mine.length
        ? `<ul class="myq">${mine.map((q) => `<li>${esc(q.text)}</li>`).join("")}</ul>`
        : `<p class="side-empty">${esc(COPY.empty.studentQuestions)}</p>`}
    </section>`;
}
function refreshQuestionsPanel() {
  const el = document.getElementById("myQuestions");
  if (el) el.outerHTML = questionsPanel();
}

/* Student screens: main card + sidebar (questions for my teacher, pinned recordings) */
function renderStudent(cardHtml) {
  $app.innerHTML = `<div class="student-layout"><div class="main-col" id="mainCol">${cardHtml}</div><div class="side-col">${questionsPanel()}${pinsSidebar()}</div></div>`;
  bindPins();
}
const mainCol = () => document.getElementById("mainCol") || $app;

function setChrome(who) {
  document.getElementById("topbar").hidden = !who;
  document.getElementById("whoami").textContent = who || "";
}

function viewLogin() {
  setChrome(null);
  const p = getProfile();
  const L = COPY.login;
  $app.innerHTML = `
    <div class="card login fade-in">
      <div class="eyebrow">Notice</div>
      <h1>${esc(L.header)}</h1>
      <p class="lead">${esc(L.subline)}</p>
      <div class="roles">
        <button class="role" data-go="#/student">${ICONS.student}<strong>${esc(L.student.label)}</strong><span>${p && p.id !== DEMO_STUDENT.id ? (p.mode === "self" ? "Continue learning on your own." : `Continue as ${esc(p.name)}.`) : esc(L.student.desc)}</span></button>
        <button class="role" data-go="#/teacher">${ICONS.teacher}<strong>${esc(L.teacher.label)}</strong><span>${esc(L.teacher.desc)}</span></button>
        <button class="role" data-go="#/dev">${ICONS.dev}<strong>${esc(L.developer.label)}</strong><span>${esc(L.developer.desc)}</span></button>
      </div>
      <p class="ob-foot"><button class="btn text" id="startOver">${ic("sprout")} New here? Start as a new student</button></p>
      ${pianoKeys()}
    </div>`;
  $app.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => (location.hash = b.dataset.go)));
  document.getElementById("startOver").onclick = () => { localStorage.removeItem("notice.profile"); onboardSkipped = false; location.hash = "#/welcome"; };
}

/* ---------- First-time onboarding: "Do you have a piano teacher?" ---------- */
let onboardSkipped = false;
let justJoined = null; // one-time welcome banner on the student home
const freshStart = () => ["journal", "chatToday", "meiTodayScore", "bodyNotes"].forEach((k) => localStorage.removeItem("notice." + k));

function viewOnboarding() {
  setChrome(null);
  $app.innerHTML = `
    <div class="card login onboard fade-in">
      <div class="eyebrow">Welcome to Notice</div>
      <h1>Do you have a piano teacher?</h1>
      <div class="roles two" id="obChoice">
        <button class="role" id="obYes">${ICONS.teacher}<strong>Yes, I have a teacher</strong><span>Link up with an invite code.</span></button>
        <button class="role" id="obNo">${ICONS.student}<strong>No, I'm learning on my own</strong><span>Reflect and track your own progress.</span></button>
      </div>
      <form class="ob-form" id="obForm" novalidate hidden>
        <label>${ic("student")} Your first name<input id="obName" maxlength="24" autocomplete="off" placeholder="e.g. Lily" /></label>
        <label class="wide">${ic("key")} Enter your teacher's invite code
          <span class="ob-code"><input id="obCode" autocomplete="off" spellcheck="false" placeholder="${INVITE_CODE}" />
          <button type="button" class="sample-btn" id="obSample">Use sample code</button></span></label>
        <p class="ob-hint" id="obHint" role="alert"></p>
        <div class="row between wide"><button type="button" class="btn ghost" id="obBack">Back</button><button class="btn walnut" type="submit">${ic("check")} Join ${esc(TEACHER_NAME)}'s studio</button></div>
      </form>
      <p class="ob-foot"><a href="#/login" id="obSkip">I'm a teacher or developer</a></p>
      ${pianoKeys()}
    </div>`;
  const form = document.getElementById("obForm"), choice = document.getElementById("obChoice"), hint = document.getElementById("obHint");
  document.getElementById("obYes").onclick = () => { choice.hidden = true; form.hidden = false; document.getElementById("obName").focus(); };
  document.getElementById("obBack").onclick = () => { form.hidden = true; choice.hidden = false; hint.textContent = ""; };
  document.getElementById("obSample").onclick = () => { document.getElementById("obCode").value = INVITE_CODE; hint.textContent = ""; };
  document.getElementById("obSkip").onclick = (e) => { e.preventDefault(); onboardSkipped = true; viewLogin(); history.replaceState(null, "", "#/login"); };
  document.getElementById("obNo").onclick = () => {
    freshStart();
    store.set("profile", { mode: "self", id: "self", name: "", age: 10 });
    location.hash = "#/about-me";
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById("obName").value.trim().replace(/\s+/g, " ");
    const age = 9; // asked properly in step 2
    const code = document.getElementById("obCode").value.trim().toUpperCase();
    if (!name) { hint.textContent = "What should we call you?"; return document.getElementById("obName").focus(); }
    if (code !== INVITE_CODE) { hint.textContent = `That code doesn't match. For the demo, use ${INVITE_CODE}.`; return document.getElementById("obCode").focus(); }
    const id = "new-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12) + "-" + Date.now().toString(36);
    store.set("newStudents", [{ id, name, age, joined: "Today", seen: false }, ...store.get("newStudents", [])]);
    freshStart();
    store.set("profile", { mode: "teacher", id, name, age, code });
    bumpDev("joined");
    location.hash = "#/about-me";
  };
}

/* ---------- Onboarding step 2: "Tell us about your playing" → step 3: profile card ---------- */
const LEVELS = ["Beginner", "Intermediate", "Advanced"];
const STYLES = [["explain", "Explain more", "Prefers: explanations"], ["demo", "Demonstrate more", "Prefers: demonstrations"], ["free", "Freestyle", "Prefers: freestyle"], ["compose", "Composition", "Prefers: composition"]];
const ABOUT_SAMPLE = { age: 12, level: "Intermediate", goal: "Grade 5 in 2 years", likes: "Chopin, Joe Hisaishi", weekly: "7 days, 30 minutes each day", styles: ["demo"] };

/* "7 days, 30 minutes each day" → 210. Returns minutes a week, or null when it can't tell. */
function parseWeekly(text) {
  const t = String(text || "").toLowerCase().replace(/[–—]/g, "-");
  if (!t.trim()) return null;
  const per = (seg) => parsePracticeTime(seg.replace(/(\d+|one|two|three|four|five|six|seven)\s*(days?|times?|x)\b/g, " ")).minutes || 0;
  if (/week\s*days?|weekends?/.test(t)) {
    let total = 0;
    for (const seg of t.split(/[,;]|\band\b/)) {
      if (/week\s*days?/.test(seg)) total += 5 * per(seg);
      else if (/weekends?/.test(seg)) total += 2 * per(seg);
    }
    return total || null;
  }
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
  const dm = t.match(/(\d+|one|two|three|four|five|six|seven)\s*(?:days?|times?|x)\b/);
  const days = dm ? Number(dm[1]) || words[dm[1]] : /every\s*day|daily|each day|a day|per day|\/\s*day/.test(t) ? 7 : null;
  const m = per(t);
  if (!m) return null;
  if (days) return Math.min(7, days) * m;
  return /week/.test(t) ? m : null;
}
const fmtWeekly = (m) => (m >= 60 ? `${Math.round((m / 60) * 10) / 10} hrs/week` : `${m} min/week`);

async function callProfileAgent(a) {
  const p = getProfile() || {};
  const payload = { mode: p.mode, name: p.name || "", age: a.age, level: a.level, goal: a.goal, likes: a.likes, weekly: a.weekly, styles: a.styles.map((k) => STYLES.find((s) => s[0] === k)?.[1]).filter(Boolean) };
  try {
    const res = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (res.ok) { const r = await res.json(); if (r?.age_tag && typeof r.summary === "string") return { ...r, source: "gemini" }; }
  } catch { /* offline */ }
  return { ...mockProfileAgent(a, p), source: "offline" };
}
function mockProfileAgent(a, p) {
  const wk = parseWeekly(a.weekly);
  const styles = a.styles.map((k) => STYLES.find((s) => s[0] === k)?.[2]).filter(Boolean);
  return {
    age_tag: `Age ${a.age}`, level_tag: a.level, goal_tag: a.goal ? `Goal: ${a.goal}` : "", likes_tag: a.likes ? `Likes: ${a.likes}` : "",
    weekly_minutes: wk || 0, practice_tag: wk ? fmtWeekly(wk) : "Practice time to be set", style_tags: styles,
    summary: a.goal ? `You're working towards ${a.goal}${a.likes ? `, with ${a.likes} to keep you company` : ""}. Notice what each practice teaches you along the way.` : "Your page is ready. Notice what each practice teaches you along the way.",
    note_for_teacher: p.mode === "self" ? "" : `${p.name || "This student"} hopes to work towards ${a.goal || "their own goals"}${a.likes ? ` and enjoys ${a.likes}` : ""}. A piece they love could be a warm first step.`,
  };
}

/* The card: answers as tags + one warm line. forTeacher shows the teacher's note instead. */
function profileCardHtml(about, { teacher: forTeacher = false, name = "", fresh = false } = {}) {
  const c = about?.card;
  if (!c) return "";
  const tags = [["sprout", c.age_tag], ["chart", c.level_tag], ["flag", c.goal_tag], ["heart", c.likes_tag], ["clock", c.practice_tag], ...(c.style_tags || []).map((x) => ["bulb", x])].filter(([, t]) => t);
  const line = forTeacher ? c.note_for_teacher || c.summary : c.summary;
  return `
    <div class="${forTeacher ? "t-card" : "card"} profile-card ${fresh ? "fade-in" : ""}" id="profileCard">
      <div class="prog-head">${forTeacher ? `<h3>${ic("student")} ${esc(name)}'s profile</h3>` : `<h2>${ic("student")} My profile</h2>`}${sourceTag(c.source)}</div>
      <div class="ptags">${tags.map(([i, t]) => `<span class="ptag">${ic(i)} ${esc(t)}</span>`).join("")}</div>
      ${line ? `<p class="pline">${ic("spark")} ${esc(line)}</p>` : ""}
      ${forTeacher ? `<p class="muted small">${ic("lock")} From ${esc(name)}'s welcome questions. Their practice reflections stay private.</p>` : ""}
    </div>`;
}

function viewAboutMe() {
  const p = getProfile();
  if (!p) return (location.hash = "#/welcome");
  setChrome(myName());
  const a = { ...{ age: p.age || 9, level: "", goal: "", likes: "", weekly: "", styles: [] }, ...(p.about?.answers || {}) };
  const self = p.mode === "self";
  $app.innerHTML = `
    <div class="card about fade-in" id="aboutCard">
      <div class="eyebrow">Step 2 of 3 · ${self ? "Learning on my own" : `Joining ${esc(TEACHER_NAME)}'s studio`}</div>
      <h2>Tell us about your playing</h2>
      <p class="muted">${ic(self ? "lock" : "users")} ${self ? "Just for you. Tap or write one line." : `${esc(TEACHER_NAME)} will see your profile card. Your reflections stay private.`}</p>
      <form id="aboutForm" class="qs" novalidate>
        <div class="qrow"><span class="qn">1</span><label for="qAge">How old are you?</label><input id="qAge" type="number" min="4" max="99" value="${esc(a.age)}" /></div>
        <div class="qrow"><span class="qn">2</span><label>What level are you?</label><div class="seg pick" id="qLevel">${LEVELS.map((l) => `<button type="button" data-level="${l}" class="${a.level === l ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <div class="qrow"><span class="qn">3</span><label for="qGoal">What do you want to learn?</label><input id="qGoal" maxlength="120" value="${esc(a.goal)}" placeholder="e.g. Grade 5 in 2 years, ABRSM, Trinity, 央音" /></div>
        <div class="qrow"><span class="qn">4</span><label for="qLikes">What music or composers do you like?</label><input id="qLikes" maxlength="120" value="${esc(a.likes)}" placeholder="e.g. Chopin, Joe Hisaishi, film music" /></div>
        <div class="qrow"><span class="qn">5</span><label for="qWeek">How much can you practise each week?</label><div class="qweek"><input id="qWeek" maxlength="160" value="${esc(a.weekly)}" placeholder="e.g. 7 days, 30 minutes each day" /><span class="time-chip" id="qWeekOut"></span></div></div>
        <div class="qrow"><span class="qn">6</span><label>What teaching style do you prefer? <small class="muted">Pick any</small></label><div class="chips" id="qStyle">${STYLES.map(([k, l]) => `<button type="button" class="chip ${a.styles.includes(k) ? "on" : ""}" data-style="${k}" aria-pressed="${a.styles.includes(k)}">${l}</button>`).join("")}</div></div>
        <p class="ob-hint" id="aboutHint" role="alert"></p>
        <div class="row between">
          <div class="samples"><span class="muted">Demo sample</span><button type="button" class="sample-btn" id="aboutSample">Fill sample answers</button></div>
          <button class="btn walnut" type="submit">${ic("spark")} Make my profile card</button>
        </div>
      </form>
    </div>`;
  const $ = (id) => document.getElementById(id);
  const weekOut = () => {
    const m = parseWeekly($("qWeek").value);
    $("qWeekOut").innerHTML = m ? `${ic("clock")} = <b>${fmtWeekly(m)}</b>` : $("qWeek").value.trim() ? `${ic("spark")} Gemini will work it out` : "";
    $("qWeekOut").hidden = !$("qWeekOut").innerHTML;
  };
  weekOut();
  $("qWeek").oninput = weekOut;
  $("qLevel").onclick = (e) => { const b = e.target.closest("[data-level]"); if (!b) return; a.level = b.dataset.level; $("qLevel").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); };
  $("qStyle").onclick = (e) => {
    const b = e.target.closest("[data-style]"); if (!b) return;
    const k = b.dataset.style, on = !a.styles.includes(k);
    a.styles = on ? [...a.styles, k] : a.styles.filter((x) => x !== k);
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
  };
  $("aboutSample").onclick = () => {
    Object.assign(a, JSON.parse(JSON.stringify(ABOUT_SAMPLE)));
    $("qAge").value = a.age; $("qGoal").value = a.goal; $("qLikes").value = a.likes; $("qWeek").value = a.weekly;
    $("qLevel").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.level === a.level));
    $("qStyle").querySelectorAll("button").forEach((x) => { const on = a.styles.includes(x.dataset.style); x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
    weekOut();
  };
  $("aboutForm").onsubmit = async (e) => {
    e.preventDefault();
    a.age = Math.min(99, Math.max(4, Number($("qAge").value) || 9));
    a.goal = $("qGoal").value.trim(); a.likes = $("qLikes").value.trim(); a.weekly = $("qWeek").value.trim();
    if (!a.level) { $("aboutHint").textContent = "Tap the level that feels closest. You can change it later."; return; }
    $("aboutCard").innerHTML = `<div class="center"><div class="dots"><span></span><span></span><span></span></div><p class="muted" style="margin-top:16px">${ic("spark")} Gemini is organising your answers…</p></div>`;
    const card = await callProfileAgent(a);
    const local = parseWeekly(a.weekly); // local arithmetic wins when it can read the time, like the chat
    if (local) { card.weekly_minutes = local; card.practice_tag = fmtWeekly(local); }
    const about = { answers: a, card };
    const prof = { ...getProfile(), age: a.age, about };
    store.set("profile", prof);
    if (prof.mode === "teacher") store.set("newStudents", store.get("newStudents", []).map((n) => (n.id === prof.id ? { ...n, age: a.age, level: a.level, about } : n)));
    bumpDev("profiles");
    $app.innerHTML = `
      <div class="about-done">
        <div class="eyebrow center-t">Step 3 of 3 · Your profile card</div>
        ${profileCardHtml(about, { fresh: true })}
        <p class="muted center-t">${ic(prof.mode === "self" ? "lock" : "users")} ${prof.mode === "self" ? "Just for you." : `Also on ${esc(TEACHER_NAME)}'s dashboard.`}</p>
        <div class="row center-row"><button class="btn ghost" id="aboutEdit">${ic("pen")} Change my answers</button><button class="btn walnut" id="aboutGo">Go to my page</button></div>
      </div>`;
    attachTooltips($app);
    $("aboutEdit").onclick = () => viewAboutMe();
    $("aboutGo").onclick = () => { justJoined = prof.mode; location.hash = "#/student"; };
  };
}

/* ---------- Skill growth (preview, sample data): set by the teacher against the student's chosen syllabus.
   Notice never judges pitch or rhythm itself; the thinking score stays separate. ---------- */
function syllabusFrom(text) {
  const t = String(text || "");
  if (/trinity/i.test(t)) return "Trinity";
  if (/abrsm/i.test(t)) return "ABRSM";
  if (/央音|ccom|central conservatory/i.test(t)) return "央音 (CCOM)";
  return null;
}
const SKILL_AREAS = {
  ABRSM: ["Pieces", "Scales & arpeggios", "Sight-reading", "Aural"],
  Trinity: ["Pieces", "Technical work", "Sight-reading", "Musicianship"],
};
const skillWord = (p) => (p >= 80 ? "Nearly ready" : p >= 55 ? "Growing" : p >= 30 ? "On the way" : "Early days");

function skillFor(s) {
  if (s.id === DEMO_STUDENT.id) return SKILL_SAMPLE_MEI;
  if (s.joined) return { empty: true, self: s.level === "Learning on my own", syllabus: syllabusFrom(s.about?.answers?.goal) };
  // other sample students: a steady, believable picture from their level (sample data)
  let seed = [...s.id].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 9973, 11);
  const rnd = () => (seed = (seed * 7919 + 13) % 9973) / 9973;
  const syllabus = seed % 3 === 0 ? "Trinity" : "ABRSM";
  const g = Number((s.level.match(/\d+/) || [0])[0]);
  const current = g ? `Grade ${g}` : syllabus === "ABRSM" ? "Prep Test" : "Initial";
  const target = g >= 8 ? (syllabus === "ABRSM" ? "ARSM diploma" : "ATCL diploma") : g ? `Grade ${g + 1}` : "Grade 1";
  const areas = SKILL_AREAS[syllabus].map((name) => ({ name, pct: Math.round(25 + rnd() * 60) }));
  const now = Math.round(areas.reduce((t, a) => t + a.pct, 0) / areas.length);
  const history = ["Sep", "Oct", "Nov", "Dec"].map((label, i) => ({ label, pct: Math.max(5, Math.round(now - (3 - i) * (6 + rnd() * 6))) }));
  return { syllabus, current, target, areas, history, setOn: "after the last lesson" };
}

function skillCardHtml(s, { teacher: forTeacher = false } = {}) {
  const k = skillFor(s);
  const head = `<div class="prog-head">${forTeacher ? `<h3>${ic("flag")} ${esc(s.name)}'s skill growth</h3>` : `<h2>${ic("flag")} My skill growth</h2>`}<span class="pill soft preview-pill" title="A preview with sample data. Skill growth is coming in a future release.">Preview · sample data</span></div>`;
  const wrap = (inner) => `<div class="${forTeacher ? "t-card" : "card"} skill-card" id="skillCard">${head}${inner}</div>`;
  if (k.empty) {
    const msg = k.self
      ? `Coming soon: choose a syllabus${k.syllabus ? ` (you mentioned ${esc(k.syllabus)})` : ""} and watch your skills grow alongside your thinking.`
      : forTeacher
      ? `Set ${esc(s.name)}'s starting level after the first lesson${k.syllabus ? `, against ${esc(k.syllabus)}, the syllabus they mentioned` : ""}. It will grow here, next to their thinking.`
      : `${esc(TEACHER_NAME)} will set your starting level at your first lesson${k.syllabus ? `, using ${esc(k.syllabus)}` : ""}. Then you'll see it grow here.`;
    return wrap(`<p class="skill-empty">${ic("sprout")} ${msg}</p>`);
  }
  const now = Math.round(k.areas.reduce((t, a) => t + a.pct, 0) / k.areas.length);
  return wrap(`
    <div class="skill-top">
      <div class="skill-path"><span class="syl">${esc(k.syllabus)}</span><strong>${esc(k.current)}</strong>${ic("play")}<strong>${esc(k.target)}</strong></div>
      <div class="skill-overall"><b>${now}%</b> of the way to ${esc(k.target)}</div>
    </div>
    <div class="meter-bar skill-bar"><i style="width:${now}%"></i></div>
    <div class="skill-grid">
      <div class="skill-areas">${k.areas.map((a) => `
        <div class="skill-row"><span class="sk-name">${esc(a.name)}</span><div class="meter-bar"><i style="width:${a.pct}%"></i></div><span class="sk-word">${skillWord(a.pct)}</span></div>`).join("")}
      </div>
      <div class="skill-trend"><h4>${ic("chart")} Towards ${esc(k.target)}</h4>
        ${svgBars(k.history.map((h, i) => ({ label: h.label, value: h.pct, current: i === k.history.length - 1, tip: `${h.label}: ${h.pct}% of the way` })), { values: (v) => `${v}%`, W: 300, H: 140 })}</div>
    </div>
    <p class="muted small">${ic("lock")} ${forTeacher ? `You set these after lessons, against the syllabus. Notice never judges pitch or rhythm, and ${esc(s.name)}'s thinking score stays separate.` : `${esc(TEACHER_NAME)} updates this after lessons, ${esc(k.setOn)}. Your thinking score stays separate.`}</p>`);
}

/* ---------- small visual helpers ---------- */
const ic = (name) => (ICONS[name] || "").replace("<svg", '<svg class="ico" aria-hidden="true"');
const fmtBig = (m) => (m >= 600 ? `${Math.round(m / 60)} h` : fmtMinutes(m));
const avgOf = (a) => (a.length ? a.reduce((t, x) => t + x, 0) / a.length : null);
const round1 = (s) => (s == null ? null : Math.round(s * 10) / 10);
const fmtScore = (s) => (s == null ? "–" : Number.isInteger(s) ? String(s) : s.toFixed(1));

/* Practice this week against the agreement: one bar, lesson minimum marked */
function practiceMeter(minutes, need, { label = "lesson", onText = "Lesson on" } = {}) {
  const max = PRACTICE.targetHighMinutes, at = (m) => Math.min(100, (m / max) * 100);
  const on = minutes >= need;
  return `
    <div class="meter" id="meter">
      <div class="meter-top"><span>${ic("clock")} <strong>${fmtMinutes(minutes)}</strong> this week</span>
        <span class="pill ${on ? "on" : "soft"}">${on ? `${ic("check")} ${onText}` : `${fmtMinutes(need - minutes)} to go`}</span></div>
      <div class="meter-bar"><i style="width:${at(minutes)}%"></i><u style="left:${at(need)}%"></u></div>
      <div class="meter-scale"><span>0</span><span style="left:${at(need)}%">${fmtMinutes(need)} ${label}</span><span>${fmtMinutes(max)}</span></div>
    </div>`;
}

/* Small SVG charts (bars with an optional goal line; 0–10 score line) */
function svgBars(items, { goal, goalLabel, values, W = 320, H = 170 } = {}) {
  const P = { l: 6, r: 6, t: 20, b: 24 };
  const top = Math.max(...items.map((d) => d.value), goal || 0) * 1.15 || 1;
  const slot = (W - P.l - P.r) / items.length, bw = Math.min(30, slot * 0.58);
  const y = (v) => H - P.b - (v / top) * (H - P.t - P.b);
  const bars = items.map((d, i) => {
    const bx = P.l + i * slot + (slot - bw) / 2, ty = y(d.value), h = H - P.b - ty, r = Math.min(5, h / 2);
    const mark = d.value > 0
      ? `<path d="M${bx},${H - P.b} V${ty + r} q0,-${r} ${r},-${r} h${bw - 2 * r} q${r},0 ${r},${r} V${H - P.b} Z" class="bar-mark${d.current ? " current" : ""}"/>`
      : `<rect x="${bx}" y="${H - P.b - 2}" width="${bw}" height="2" rx="1" class="bar-zero"/>`;
    const val = values && d.value > 0 ? `<text x="${bx + bw / 2}" y="${ty - 5}" class="val" text-anchor="middle">${esc(values(d.value))}</text>` : "";
    return `<g class="hit" data-tip="${esc(d.tip)}"><rect x="${P.l + i * slot}" y="${P.t}" width="${slot}" height="${H - P.t - P.b}" fill="transparent"/>${mark}${val}
      <text x="${bx + bw / 2}" y="${H - 7}" class="axis" text-anchor="middle">${esc(d.label)}</text></g>`;
  }).join("");
  const g = goal ? `<line x1="${P.l}" x2="${W - P.r}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/><text x="${W - P.r}" y="${y(goal) - 5}" class="axis goal-t" text-anchor="end">${esc(goalLabel)}</text>` : "";
  return `<svg viewBox="0 0 ${W} ${H}" class="chart"><line x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}" class="grid"/>${bars}${g}</svg>`;
}

function svgScoreLine(items, { W = 320, H = 170 } = {}) {
  const P = { l: 24, r: 12, t: 14, b: 24 }, n = items.length;
  const x = (i) => P.l + (n === 1 ? 0.5 : i / (n - 1)) * (W - P.l - P.r);
  const y = (v) => H - P.b - (v / 10) * (H - P.t - P.b);
  const grid = [0, 5, 10].map((g) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(g)}" y2="${y(g)}" class="grid"/><text x="${P.l - 7}" y="${y(g) + 4}" class="axis" text-anchor="end">${g}</text>`).join("");
  const pts = items.map((d, i) => (d.score == null ? null : [x(i), y(d.score)])).filter(Boolean);
  const path = pts.map((p) => p.join(",")).join(" L");
  const area = pts.length > 1 ? `<path d="M${pts[0][0]},${H - P.b} L${path} L${pts.at(-1)[0]},${H - P.b} Z" class="area"/>` : "";
  const line = pts.length > 1 ? `<path d="M${path}" class="line"/>` : "";
  const xl = items.map((d, i) => `<text x="${x(i)}" y="${H - 7}" class="axis" text-anchor="middle">${esc(d.label)}</text>`).join("");
  const dots = items.map((d, i) => d.score == null ? "" : `<g class="hit" data-tip="${esc(d.tip)}"><rect x="${x(i) - 12}" y="${P.t}" width="24" height="${H - P.t - P.b}" fill="transparent"/><circle cx="${x(i)}" cy="${y(d.score)}" r="4.5" class="pt"/></g>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${grid}${area}${line}${xl}${dots}</svg>`;
}

/* ---------- My progress (student view): this week from the journal, the rest sample data ---------- */
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TODAY_WEEKDAY = "Sat"; // demo date: Sat 5 Dec
let progressView = "week";

function thisWeekByDay(id = me().id) {
  const days = WEEKDAYS.map((label) => ({ label, minutes: 0, scores: [] }));
  journalFor(id).forEach((e) => {
    const d = days.find((x) => x.label === (e.date === "Today" ? TODAY_WEEKDAY : e.date.slice(0, 3)));
    if (d) { d.minutes += e.minutes; d.scores.push(e.score); }
  });
  return days;
}

function progressData(view, id = me().id) {
  const days = thisWeekByDay(id);
  const past = id === DEMO_STUDENT.id ? PROGRESS_SAMPLE : { month: [], year: [] }; // a new student starts from this week
  const weekScores = days.flatMap((d) => d.scores);
  const thisWeek = { minutes: days.reduce((t, d) => t + d.minutes, 0), reflections: weekScores.length, score: avgOf(weekScores) };
  let range, points, goal, since;
  if (view === "week") {
    range = "This week · 30 Nov – 6 Dec";
    points = days.map((d) => ({ label: d.label, tipLabel: d.label, minutes: d.minutes, reflections: d.scores.length, score: avgOf(d.scores), current: d.label === TODAY_WEEKDAY }));
    goal = { value: PRACTICE.minSessionMinutes, label: `${PRACTICE.minSessionMinutes} min session` };
    since = (p) => p.label;
  } else if (view === "month") {
    range = "Past four weeks · 9 Nov – 6 Dec";
    points = [...past.month, { label: "30 Nov", ...thisWeek, current: true }].map((p) => ({ ...p, tipLabel: `Week of ${p.label}` }));
    goal = { value: PRACTICE.targetLowMinutes, label: "3 h a week" };
    since = (p) => `the week of ${p.label}`;
  } else {
    range = "This year · Jan – Dec 2026";
    points = [...past.year, { label: "Dec", ...thisWeek, current: true }].map((p) => ({ ...p, tipLabel: p.current ? "Dec (so far)" : p.label }));
    goal = { value: Math.round(PRACTICE.targetLowMinutes * 4.3), label: "≈ 3 h a week" };
    since = (p) => p.label;
  }
  const reflections = points.reduce((t, p) => t + p.reflections, 0);
  const scoreSum = points.reduce((t, p) => t + (p.score ?? 0) * p.reflections, 0);
  return { range, points, goal, since, minutes: points.reduce((t, p) => t + p.minutes, 0), reflections, score: reflections ? scoreSum / reflections : null };
}

function progressCard() {
  const tabs = [["week", "Weekly"], ["month", "Monthly"], ["year", "Yearly"]];
  return `
    <div class="card progress-card fade-in" id="progress">
      <div class="prog-head">
        <h2>${ic("chart")} My progress</h2>
        <div class="seg" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-view="${k}" class="${progressView === k ? "on" : ""}" aria-selected="${progressView === k}">${l}</button>`).join("")}</div>
      </div>
      <div id="progBody">${progressBody(progressView)}</div>
    </div>`;
}

function progressBody(view, p = progressData(view), { teacher: forTeacher = false, name = "" } = {}) {
  const scored = p.points.filter((d) => d.score != null);
  const grew = scored.length > 1 && scored.at(-1).score > scored[0].score;
  const avg = round1(p.score);
  return `
    <p class="prog-range">${esc(p.range)}</p>
    <div class="prog-tiles">
      <div class="ptile">${ic("clock")}<strong>${fmtBig(p.minutes)}</strong><span>practice</span></div>
      <div class="ptile">${ic("chat")}<strong>${p.reflections}</strong><span>${forTeacher ? "practice sessions" : "reflections"}</span></div>
      <div class="ptile score-tile"><div class="ring mini" style="--p:${(avg ?? 0) * 10}"><div>${fmtScore(avg)}</div></div><span>average thinking score</span></div>
    </div>
    <div class="charts">
      <div class="panel"><h3>${ic("clock")} Practice time</h3>
        ${svgBars(p.points.map((d) => ({ label: d.label, value: d.minutes, current: d.current, tip: `${d.tipLabel}: ${d.minutes ? fmtMinutes(d.minutes) : "a rest day"}` })),
          { goal: p.goal.value, goalLabel: p.goal.label, values: view === "week" ? (v) => `${v}` : null })}</div>
      <div class="panel"><h3>${ic("spark")} Thinking score</h3>
        ${svgScoreLine(p.points.map((d) => ({ label: d.label, score: round1(d.score), tip: `${d.tipLabel}: ${fmtScore(round1(d.score))}/10` })))}</div>
    </div>
    <p class="prog-note">${ic("sprout")} ${grew ? `${forTeacher ? esc(name) + "'s" : "Your"} noticing has grown since ${esc(p.since(scored[0]))}.` : "Every reflection adds to the picture."}</p>`;
}

function bindProgress() {
  const card = document.getElementById("progress");
  if (!card) return;
  card.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => {
    progressView = b.dataset.view;
    card.querySelectorAll("[data-view]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b); });
    document.getElementById("progBody").innerHTML = progressBody(progressView);
    attachTooltips(document.getElementById("progBody"));
  }));
  attachTooltips(card);
}

let mottoTimer = null;
function viewStudentHome() {
  setChrome(myName());
  sessionOpen = false;
  let i = 0; // Deliverable 5 wake lines, starting with "How are you feeling today?"
  const self = selfMode(), who = me();
  const welcome = who.joined && !myJournal().length ? (who.name ? `Welcome, ${who.name}` : "Welcome") : `Welcome back${who.name ? ", " + who.name : ""}`;
  const banner = justJoined === "teacher"
    ? `<div class="ob-banner fade-in">${ic("check")} <div><strong>You're in ${esc(TEACHER_NAME)}'s studio.</strong><span>She sees your practice time, thinking score and the questions you choose to bring. Never your reflections.</span></div></div>`
    : justJoined === "self"
    ? `<div class="ob-banner fade-in">${ic("sprout")} <div><strong>Learning on your own.</strong><span>Your reflections and progress stay just for you.</span></div></div>` : "";
  justJoined = null;
  const today = getChat(), mine = studentLines(today).length;
  const chatSub = today.wrapped ? `${ICONS.check} Today is locked in · add a late thought` : mine ? `Continue today's chat · ${mine} message${mine > 1 ? "s" : ""}` : esc(COPY.startVoice);
  renderStudent(`
    <div class="card home center fade-in">
      ${banner}
      <div class="eyebrow">${esc(welcome)}</div>
      <p class="motto" id="motto">${esc(MOTIVATIONAL_LINES[i])}</p>
      <div class="staff"></div>
      <button class="btn big-btn" id="goReflect"><span class="big-mic">${ICONS.mic}</span><span class="big-txt">${esc(COPY.reflectHeader)}<small>${chatSub}</small></span></button>
      <p class="whisper">${ic("lock")} ${esc(COPY.privacyWhisper)}</p>
      ${myMeter()}
      <div class="home-links">
        <a class="journal-link" href="#/journal">${ic("book")} My journal</a>
        <a class="journal-link" href="#/body">${ic("heart")} ${esc(COPY.body.open)}</a>
        <button class="btn ghost play-demo" id="playDemo">▶ Play demo</button>
      </div>
    </div>
    ${self ? "" : homeworkCard()}
    ${profileCardHtml(who.about)}
    ${skillCardHtml(who)}
    ${progressCard()}`);
  bindProgress();
  const al = document.getElementById("afterLesson");
  if (al) al.onclick = () => (location.hash = "#/after-lesson");
  document.getElementById("goReflect").onclick = () => (location.hash = "#/reflect");
  document.getElementById("playDemo").onclick = runAutoDemo;
  const el = document.getElementById("motto");
  clearInterval(mottoTimer);
  mottoTimer = setInterval(() => {
    if (!document.body.contains(el)) return clearInterval(mottoTimer);
    el.classList.add("fade");
    setTimeout(() => { i = (i + 1) % MOTIVATIONAL_LINES.length; el.textContent = MOTIVATIONAL_LINES[i]; el.classList.remove("fade"); }, 600);
  }, 5000);
}

/* Voice input: a chat-style mic button inside the message box.
   Uses the browser's speech recognition where available; typing always works. */
let recognition = null;
function stopRecognition() { if (recognition) { try { recognition.stop(); } catch {} } recognition = null; }

/* Reads practice time from plain words, so nobody has to convert hours to minutes.
   "45 min", "2 hours", "1.5 h", "an hour and a half", "half an hour", "1h30",
   "3 to 5pm", "3:30-4:15", several sessions in one message (added up).
   Returns { kind: "add" | "total" | "none", minutes }. Used offline, and to
   double-check the AI's arithmetic for clock ranges. */
function parsePracticeTime(text) {
  const t = ` ${String(text).toLowerCase().replace(/[–—]/g, "-")} `;
  const total = /\b(in total|altogether|all together|whole day|the whole day|total)\b/.test(t);
  let minutes = 0;
  let rest = t;
  // clock ranges: 3-5pm, 3pm to 5pm, 3:30 - 4:15, 15:00-17:00
  rest = rest.replace(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to|till|until)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?!\s*(?:min|h|hour|bar|time|tries|x))/g, (m, h1, m1, ap1, h2, m2, ap2) => {
    if (!ap1 && !ap2 && !m1 && !m2) return m; // "bars 12-16" style, no clock hint
    let a = (Number(h1) % 12) * 60 + Number(m1 || 0), b = (Number(h2) % 12) * 60 + Number(m2 || 0);
    if ((ap1 || ap2) === "pm" || ap2 === "pm") { if (ap1 !== "am") a += 12 * 60; b += 12 * 60; }
    if (Number(h1) > 12) a = Number(h1) * 60 + Number(m1 || 0);
    if (Number(h2) > 12) b = Number(h2) * 60 + Number(m2 || 0);
    if (b <= a) b += 12 * 60;
    const span = b - a;
    if (span > 0 && span <= 8 * 60) { minutes += span; return " "; }
    return m;
  });
  const word = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  rest = rest.replace(/\b(an?|one)\s+hour\s+and\s+a\s+half\b/g, () => { minutes += 90; return " "; });
  rest = rest.replace(/\bhalf\s+an?\s+hour\b/g, () => { minutes += 30; return " "; });
  rest = rest.replace(/\b(\d+)\s*h\s*(\d{1,2})\b(?!\s*(am|pm))/g, (m, h, mm) => { minutes += Number(h) * 60 + Number(mm); return " "; });
  rest = rest.replace(/\b(\d+(?:\.\d+)?|an?|one|two|three|four|five|six)\s*(?:hours?|hrs?|h)\b(\s+and\s+(?:a\s+)?half)?/g, (m, n, half) => {
    const v = word[n] ?? Number(n);
    minutes += Math.round(v * 60) + (half ? 30 : 0); return " ";
  });
  rest = rest.replace(/\b(\d+)\s*(?:minutes?|mins?|m)\b/g, (m, n) => { minutes += Number(n); return " "; });
  if (!minutes || minutes > 10 * 60) return { kind: "none", minutes: 0 };
  return { kind: total ? "total" : "add", minutes };
}

/* =====================================================================
 *  TODAY'S PRACTICE CHAT (student)
 *  A conversation through the day: each message gets a short reply from
 *  the chat companion (no scores). "Wrap up today" — or saying "I'm done
 *  with today's reflection" — sends the whole day's messages to the
 *  reflection agent, which scores and organises it and locks it in for
 *  the journal, the teacher's dashboard and the developer counts.
 *  A late thought reopens today; wrapping up again updates the same day.
 * ===================================================================== */
const DONE_RE = /\b(i'?m|i am|im)\s+(all\s+)?done\b|\bthat'?s all\b|\bwrap (it |things |today )?up\b|\bfinished (for )?today\b/i;
const WHY_RE = /\b(why|how come)\b/i;
const getChat = () => store.get("chatToday", null) || { msgs: [], minutes: null, wrapped: false, wraps: 0, result: null, counted: false, askedTime: false, awaitingTime: false };
const saveChat = (c) => store.set("chatToday", c);
const studentLines = (c) => c.msgs.filter((m) => m.role === "me" && !DONE_RE.test(m.text)).map((m) => m.text);

async function callChatAgent(chat) {
  const last = chat.msgs.at(-1);
  const history = chat.msgs.slice(0, -1).slice(-12).map((m) => ({ from: m.role === "me" ? "student" : "companion", text: m.text }));
  try {
    const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ age: me().age, history, message: last.text, minutesSoFar: chat.minutes, self: selfMode() }) });
    if (res.ok) { const r = await res.json(); if (typeof r?.reply === "string") return { ...r, source: "gemini" }; }
  } catch { /* offline */ }
  return { ...mockChatAgent(last.text, chat), source: "offline" };
}

function mockChatAgent(text, chat) {
  const practice_time = parsePracticeTime(text);
  const r = mockChatReply(text, chat);
  return { ...r, practice_time };
}
function mockChatReply(text, chat) {
  if (DONE_RE.test(text)) return { reply: "I'll put today's thoughts together now.", body_kindness: null, wants_to_wrap_up: true };
  const t = text.toLowerCase();
  const pain = /(sore|ache|aching|hurt|pain|tight|tense|stretch|tired)/.test(t);
  if (pain) {
    const body = /shoulder|neck/.test(t) ? BODY_KINDNESS.shoulder : /stretch/.test(t) ? BODY_KINDNESS.stretch : /tired/.test(t) ? BODY_KINDNESS.tired : BODY_KINDNESS.handWrist;
    return { reply: "Thank you for noticing that, and for telling me.", body_kindness: body, wants_to_wrap_up: false };
  }
  if (WHY_RE.test(text)) return { reply: "That's a great one to keep. I'll save it for your wrap-up.", body_kindness: null, wants_to_wrap_up: false };
  if (/annoy|frustrat|angry|upset|hate/.test(t)) return { reply: "That sounds really frustrating. What was happening right before it got stuck?", body_kindness: null, wants_to_wrap_up: false };
  if (/!|noticed|same|clicked|easier|helped|fixed|fun/.test(t)) return { reply: "You spotted that yourself. What did it feel like in your hands?", body_kindness: null, wants_to_wrap_up: false };
  const generic = ["Got it. What happened next?", "Thanks. Anything your hands or ears noticed?", "Noted. Keep going whenever you're ready."];
  return { reply: generic[chat.msgs.filter((m) => m.role === "ai").length % generic.length], body_kindness: null, wants_to_wrap_up: false };
}

function chatBubble(m) {
  if (m.role === "me") return `<div class="msg me"><div class="bubble me">${esc(m.text)}</div></div>`;
  if (m.role === "time") return `<div class="chat-time">${ic("clock")} ${esc(m.text)}</div>`;
  if (m.role === "note") return `<div class="chat-note">${ic("check")} ${esc(m.text)} <a href="#/result">See today's summary</a></div>`;
  return `<div class="msg ai"><span class="avatar-ai">${ICONS.spark}</span><div>
      <div class="bubble ai">${esc(m.text)}</div>
      ${m.body ? `<div class="bubble body">${ic("heart")} ${esc(m.body)}</div>${bodyButton()}` : ""}
    </div></div>`;
}

function timeChip(c, flash = false) {
  const known = c.minutes != null;
  return `<button class="time-chip ${known ? "" : "missing"} ${flash ? "flash" : ""}" id="timeChip" title="Change how long you practised today">
    ${ic("clock")} Practised today: <b>${known ? esc(fmtMinutes(c.minutes)) : "not mentioned yet"}</b> ${ic("pen")}</button>`;
}

function viewReflect() {
  setChrome(myName());
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const chat = getChat();
  const intro = `Hi${me().name ? " " + me().name : ""}! Tell me about today's practice, a bit at a time, and how long you played (“2 hours” or “3 to 5pm” is fine). When you're finished, say “I'm done with today's reflection” or tap Wrap up today.`;
  renderStudent(`
    <div class="card fade-in chat-card">
      <div class="chat-head">
        <div><h2>${esc(COPY.reflectHeader)}</h2><span class="muted">${ic("calendar")} Today · Sat 5 Dec · ${ic("lock")} just for you</span>
          <div id="timeWrap">${timeChip(chat)}</div></div>
        <button class="btn walnut wrap-btn" id="wrapUp">${ic("check")} Wrap up today</button>
      </div>
      <div class="thread student-thread" id="thread">
        <div class="msg ai"><span class="avatar-ai">${ICONS.spark}</span><div><div class="bubble ai">${esc(intro)}</div></div></div>
        ${chat.msgs.map(chatBubble).join("")}
        <div id="threadEnd"></div>
      </div>
      <div class="chips">${PROMPT_CHIPS.map((c) => `<button class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <div class="composer" id="composer">
        <label class="sr-only" for="refText">Your message</label>
        <textarea id="refText" rows="2" placeholder="${SR ? "Talk or type… messy is perfect" : "Type… messy is perfect"}"></textarea>
        <div class="wave" id="wave" hidden>${Array.from({ length: 22 }, (_, k) => `<i style="animation-delay:${((k * 0.13) % 1).toFixed(2)}s"></i>`).join("")}<span>Listening… <b id="micTime">0:00</b></span></div>
        <div class="composer-bar">
          <span class="mic-status" id="micStatus"></span>
          <button class="icon-btn mic" id="mic" title="${esc(COPY.startVoice)}" aria-label="${esc(COPY.startVoice)}">${ICONS.mic}</button>
          <button class="icon-btn send" id="send" title="Send" aria-label="Send">${ICONS.send}</button>
        </div>
      </div>
      <div class="samples"><span class="muted">Try</span>
        ${STUDENT_SAMPLES.map((x) => `<button class="sample-btn" data-sample="${x.id}">${esc(x.label)}</button>`).join("")}
      </div>
      <div class="row between"><button class="btn ghost" id="back">${esc(COPY.backHome)}</button></div>
    </div>`);

  const ta = document.getElementById("refText"), thread = document.getElementById("thread"), end = document.getElementById("threadEnd");
  const micBtn = document.getElementById("mic"), micStatus = document.getElementById("micStatus");
  const wave = document.getElementById("wave"), micTime = document.getElementById("micTime");
  const wrapBtn = document.getElementById("wrapUp"), sendBtn = document.getElementById("send");
  const scrollDown = () => { thread.scrollTop = thread.scrollHeight; };
  const refreshWrap = () => { wrapBtn.disabled = !studentLines(getChat()).length || busy; };
  let busy = false, timer = null;
  scrollDown(); refreshWrap();

  // voice: the mic fills the box; send when ready
  const setMic = (on) => {
    micBtn.classList.toggle("on", on); micBtn.innerHTML = on ? ICONS.stop : ICONS.mic;
    const label = on ? COPY.stopVoice : COPY.startVoice;
    micBtn.title = label; micBtn.setAttribute("aria-label", label);
    document.getElementById("composer").classList.toggle("listening", on); wave.hidden = !on;
  };
  const resetMic = (msg = "") => { stopRecognition(); clearInterval(timer); setMic(false); micStatus.textContent = msg; };
  micBtn.onclick = () => {
    if (!SR) { micStatus.textContent = "Voice isn't available here—type instead."; ta.focus(); return; }
    if (recognition) { resetMic(); return; }
    const base = ta.value ? ta.value.trimEnd() + " " : "";
    recognition = new SR();
    recognition.lang = "en-US"; recognition.continuous = true; recognition.interimResults = true;
    recognition.onresult = (e) => { let said = ""; for (let k = 0; k < e.results.length; k++) said += e.results[k][0].transcript; ta.value = base + said; };
    recognition.onerror = (e) => resetMic(e.error === "not-allowed" ? "Microphone not allowed—you can type instead." : "Voice stopped—you can type instead.");
    recognition.onend = () => { if (recognition) resetMic(); };
    try { recognition.start(); } catch { return resetMic("Voice couldn't start—type instead."); }
    setMic(true); micStatus.textContent = "";
    const t0 = Date.now(); micTime.textContent = "0:00";
    timer = setInterval(() => {
      if (!document.body.contains(micTime)) return clearInterval(timer);
      const sec = Math.floor((Date.now() - t0) / 1000);
      micTime.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
    }, 500);
  };

  const add = (m) => { end.insertAdjacentHTML("beforebegin", chatBubble(m)); scrollDown(); };
  const typing = (on) => {
    document.getElementById("typing")?.remove();
    if (on) { end.insertAdjacentHTML("beforebegin", `<div class="msg ai" id="typing"><span class="avatar-ai">${ICONS.spark}</span><div class="bubble ai"><div class="dots"><span></span><span></span><span></span></div></div></div>`); scrollDown(); }
  };

  async function send(text) {
    text = text.trim();
    if (!text || busy) return;
    busy = true; sendBtn.disabled = true; refreshWrap();
    const c = getChat();
    if (c.wrapped) { c.wrapped = false; c.askedTime = false; } // a late thought reopens today
    c.msgs.push({ role: "me", text });
    const done = DONE_RE.test(text);
    const local = parsePracticeTime(text);
    if (!done) {
      if (!c.counted) { bumpDev("sessions"); c.counted = true; }
      bumpDev("prompts");
      if (WHY_RE.test(text)) bumpDev("whyPrompts");
    }
    saveChat(c);
    add({ role: "me", text });
    if (done) { applyTime(local); busy = false; return wrapUp(); }

    // answering "how long did you practise?" before wrap-up: take the time, then lock the day in
    if (c.awaitingTime) {
      let pt = local;
      if (!pt.minutes) { typing(true); pt = (await callChatAgent(c)).practice_time || pt; typing(false); }
      const c2 = getChat(); c2.awaitingTime = false; saveChat(c2);
      const got = applyTime(pt);
      const reply = { role: "ai", text: got ? `Got it, thank you. Putting today together now.` : "No problem. You can add it on the time chip any time." };
      const c3 = getChat(); c3.msgs.push(reply); saveChat(c3); add(reply);
      busy = false;
      return wrapUp(true);
    }

    typing(true);
    const r = await callChatAgent(c);
    typing(false);
    const reply = { role: "ai", text: r.reply, body: r.body_kindness || null };
    const c2 = getChat(); c2.msgs.push(reply); saveChat(c2);
    add(reply);
    // practice time: the local reader's arithmetic wins when it finds a time; otherwise the AI's
    applyTime(local.minutes ? local : r.practice_time);
    if (r.body_kindness) bumpDev("suggestions");
    busy = false; sendBtn.disabled = false; refreshWrap();
    if (r.wants_to_wrap_up) return wrapUp();
  }

  /* Adds (or sets) today's practice time and shows it back: chip + a small line in the chat */
  function applyTime(pt) {
    if (!pt || !(pt.minutes > 0) || !["add", "total"].includes(pt.kind)) return false;
    const c = getChat();
    c.minutes = pt.kind === "total" ? pt.minutes : (c.minutes || 0) + pt.minutes;
    const line = { role: "time", text: pt.kind === "total" || c.minutes === pt.minutes ? `Practised today: ${fmtMinutes(c.minutes)}` : `+${fmtMinutes(pt.minutes)} · practised today: ${fmtMinutes(c.minutes)}` };
    c.msgs.push(line); saveChat(c); add(line);
    renderTimeChip(true);
    return true;
  }
  function renderTimeChip(flash = false) {
    const wrap = document.getElementById("timeWrap");
    if (!wrap) return; // left the chat while a reply was on its way
    wrap.innerHTML = timeChip(getChat(), flash);
    bindTimeChip();
  }
  function bindTimeChip() {
    const chip = document.getElementById("timeChip");
    if (!chip) return;
    chip.onclick = () => {
      const c = getChat();
      document.getElementById("timeWrap").innerHTML = `
        <form class="time-edit" id="timeEdit" novalidate>
          ${ic("clock")}<input id="timeInput" type="text" placeholder="e.g. 2 hours, or 3 to 5pm" value="${c.minutes ? esc(fmtMinutes(c.minutes)) : ""}" aria-label="How long did you practise today?" />
          <button class="btn walnut" type="submit">Save</button><button class="btn text" type="button" id="timeCancel">Cancel</button>
          <span class="time-hint" id="timeHint"></span>
        </form>`;
      const input = document.getElementById("timeInput");
      input.focus(); input.select();
      document.getElementById("timeCancel").onclick = () => renderTimeChip();
      document.getElementById("timeEdit").onsubmit = (e) => {
        e.preventDefault();
        const v = input.value.trim();
        const pt = v ? parsePracticeTime(v) : { kind: "total", minutes: 0 };
        if (v && !pt.minutes) { document.getElementById("timeHint").textContent = "Try “2 hours”, “45 min” or “3 to 5pm”."; return; }
        const c2 = getChat(); c2.minutes = v ? pt.minutes : null; c2.timeEdited = true; saveChat(c2);
        renderTimeChip(true);
      };
    };
  }
  bindTimeChip();

  async function wrapUp(skipTimeCheck = false) {
    resetMic();
    const c = getChat();
    const lines = studentLines(c);
    if (!lines.length || busy) return;
    if (c.minutes == null && !c.askedTime && !skipTimeCheck) {
      // ask once, never nag
      c.askedTime = true; c.awaitingTime = true;
      const ask = { role: "ai", text: "Before I put today together: how long did you practise today? You can say “2 hours” or “3 to 5pm”." };
      c.msgs.push(ask); saveChat(c); add(ask);
      sendBtn.disabled = false; ta.focus();
      return;
    }
    busy = true; refreshWrap(); sendBtn.disabled = true;
    end.insertAdjacentHTML("beforebegin", `<div class="msg ai" id="typing"><span class="avatar-ai">${ICONS.spark}</span><div class="bubble ai">${ic("spark")} Putting today together…<div class="dots"><span></span><span></span><span></span></div></div></div>`);
    scrollDown();
    lastResult = await callReflectionAgent(lines.join(" "));
    recordSession(getChat().minutes || 0, lastResult, { first: !c.wraps });
    const c2 = getChat();
    c2.wrapped = true; c2.wraps = (c2.wraps || 0) + 1; c2.result = lastResult;
    c2.msgs.push({ role: "note", text: c2.wraps > 1 ? "Today's reflection updated" : "Today's reflection is locked in" });
    saveChat(c2);
    busy = false;
    location.hash = "#/result";
  }
  document.getElementById("wrapUp").onclick = () => wrapUp(getChat().askedTime);

  sendBtn.onclick = () => { resetMic(); const t = ta.value; ta.value = ""; send(t); };
  ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendBtn.click(); } };
  $app.querySelectorAll("[data-chip]").forEach((b) => (b.onclick = () => { ta.value += (ta.value && !ta.value.endsWith(" ") ? " " : "") + b.dataset.chip.replace("…", " "); ta.focus(); }));
  // demo samples: send their short messages one by one, like a real conversation
  $app.querySelectorAll("[data-sample]").forEach((b) => (b.onclick = async () => {
    if (busy) return;
    const x = STUDENT_SAMPLES.find((y) => y.id === b.dataset.sample);
    $app.querySelectorAll("[data-sample]").forEach((y) => (y.disabled = true));
    for (const m of x.messages) { if (!document.body.contains(thread)) break; await send(m); }
    $app.querySelectorAll("[data-sample]").forEach((y) => (y.disabled = false));
  }));
  document.getElementById("back").onclick = () => { resetMic(); location.hash = "#/student"; };
  window.__chatSend = send; // used by the auto demo
}

/* Words a reply to a student must never contain (Deliverable 1 guardrails). */
const GUARDRAIL_WORDS = {
  judgement: ["wrong note", "right note", "out of tune", "off-beat", "off beat", "incorrect", "bad rhythm", "wrong rhythm"],
  banned: ["failed", "overdue", "non-compliant", "lazy", "should have", "streak", "badge", "logged", "tracked", "session recorded", "unsuccessful", "incomplete"],
};
function checkGuardrails(r) {
  const all = [r.warmReply, r.scoreReason, r.suggestion, ...r.summary, ...r.questions.map((q) => q.partialAnswer)].join(" ").toLowerCase();
  return {
    judgement: GUARDRAIL_WORDS.judgement.filter((w) => all.includes(w)).length,
    banned: GUARDRAIL_WORDS.banned.filter((w) => all.includes(w)).length,
  };
}

/* Demo-session counters for the developer dashboard: counts only, never text. */
function bumpDev(key, by = 1) {
  const ev = store.get("devEvents", {});
  ev[key] = (ev[key] || 0) + by;
  store.set("devEvents", ev);
}

/* Journal (with summary) stays on the student's side. Teacher gets minutes + score. Developer gets counts. */
function recordSession(minutes, r, { first = true } = {}) {
  store.set("meiTodayScore", r.thinkingScore);
  // one entry per day: wrapping up again updates today's entry
  const journal = store.get("journal", []).filter((e) => e.date !== "Today");
  journal.unshift({ date: "Today", minutes, score: r.thinkingScore, summary: r.summary.join(" "), why: r.questions[0]?.text });
  store.set("journal", journal);

  const g = checkGuardrails(r);
  if (first) bumpDev("reflections");
  bumpDev("judgementWords", g.judgement);
  bumpDev("bannedWords", g.banned);
}

/* Share / unshare one question with the teacher */
function shareQuestion(q) {
  if (q.sharedId) return;
  q.sharedId = "q" + Date.now() + Math.random().toString(36).slice(2, 6);
  store.set("sharedQuestions", [...store.get("sharedQuestions", []), { id: q.sharedId, from: me().name, text: q.text }]);
  bumpDev("confirmed");
}
function unshareQuestion(q) {
  if (!q.sharedId) return;
  store.set("sharedQuestions", store.get("sharedQuestions", []).filter((x) => x.id !== q.sharedId));
  q.sharedId = null;
  bumpDev("confirmed", -1);
}

/* Deliverable 2: score as a filled ring, the band on a four-step scale, the one line under it */
function scoreBlock(r) {
  const band = SCORE_RUBRIC.bandFor(r.thinkingScore);
  return `
    <div class="score-wrap">
      <div class="ring big" style="--p:${r.thinkingScore * 10}"><div><span>${r.thinkingScore}<small>/10</small></span></div></div>
      <div class="score-side">
        <div class="band">${band.min}–${band.max} · ${esc(band.name)}</div>
        <div class="band-scale" aria-hidden="true">${SCORE_RUBRIC.bands.map((b) => `<div class="${b === band ? "on" : b.max < band.min ? "past" : ""}" style="flex:${b.max - b.min + 1}"><b></b><span>${esc(b.name)}</span></div>`).join("")}</div>
        <div class="score-reason">${esc(r.scoreReason)}</div>
      </div>
    </div>
    <details class="rubric">
      <summary>${ic("info")} <span class="score-static">${esc(SCORE_RUBRIC.staticLine)}</span></summary>
      <ul>${SCORE_RUBRIC.bands.map((b) => `<li class="${b === band ? "on" : ""}"><strong>${b.min}–${b.max} · ${esc(b.name)}</strong>${esc(b.what)}</li>`).join("")}</ul>
    </details>`;
}

/* Deliverable 4: body-kindness card with "OK, I understand" */
function fixCard(r) {
  if (!r.suggestion) return "";
  return `
    <div class="suggestion" id="fixCard">
      <span class="sug-icon">${ICONS.heart}</span>
      <div class="sug-body">
        <strong>Body kindness · just for today</strong>
        <p>${esc(r.suggestion)}</p>
        ${r.fixAcknowledged ? `<span class="understood">${ic("check")} Got it—rest well.</span>` : `<button class="btn sage" id="fixOk">${esc(COPY.ok)}</button>`}
        ${bodyButton()}
      </div>
    </div>`;
}

/* One question: a starting point (partial answer) → "bring it to my lesson?" */
function questionCard(q, i) {
  const partial = q.partialAnswer ? `
      <div class="q-partial"><span>${ic("bulb")} ${selfMode() ? "Gemini's answer" : "A starting point"}</span>${esc(q.partialAnswer)}
        <div class="q-ok">${q.understood ? `<span class="understood">${ic("check")} ${esc(COPY.ok)}</span>` : `<button class="btn sage" data-act="ok" data-i="${i}">${esc(COPY.ok)}</button>`}</div>
      </div>` : "";
  let decision;
  if (selfMode()) {
    return `
    <div class="qcard kept" id="qcard-${i}">
      <div class="q-words">${ic("question")}<span>“${esc(q.text)}”</span></div>
      ${partial}
      <div class="q-final"><span class="muted">${ic("book")} Saved in your journal to keep wondering about.</span></div>
    </div>`;
  }
  if (q.state === "brought") {
    decision = `<div class="q-final"><span class="understood">${ic("check")} Saved for your next lesson with ${esc(TEACHER_NAME)}</span><button class="btn text" data-act="reset" data-i="${i}">Change</button></div>`;
  } else if (q.state === "kept") {
    decision = `<div class="q-final"><span class="muted">${ic("lock")} Kept just for you.</span><button class="btn text" data-act="reset" data-i="${i}">Change</button></div>`;
  } else if (q.state === "editing") {
    decision = `
      <textarea class="q-edit" id="qedit-${i}" rows="2">${esc(q.text)}</textarea>
      <div class="q-actions">
        <button class="btn walnut" data-act="save" data-i="${i}">${esc(COPY.bringQuestion)}</button>
        <button class="btn ghost" data-act="cancel" data-i="${i}">Cancel</button>
      </div>`;
  } else {
    decision = `
      <div class="q-actions">
        <button class="btn walnut" data-act="bring" data-i="${i}">${ic("teacher")} ${esc(COPY.bringQuestion)}</button>
        <button class="btn ghost" data-act="keep" data-i="${i}">${ic("lock")} ${esc(COPY.keepPrivate)}</button>
        <button class="btn text" data-act="edit" data-i="${i}">${ic("pen")} Say it my way</button>
      </div>`;
  }
  const asking = q.state === "open" || q.state === "editing";
  return `
    <div class="qcard ${q.state}" id="qcard-${i}">
      <div class="q-words">${ic("question")}<span>“${esc(q.text)}”</span></div>
      ${partial}
      ${asking ? `<div class="q-ask"><div class="q-label">Is this the question you want to bring to ${esc(TEACHER_NAME)}?</div></div>` : ""}
      ${decision}
    </div>`;
}

function viewResult() {
  setChrome(myName());
  if (!lastResult) lastResult = getChat().result;
  const r = lastResult;
  if (!r) return (location.hash = "#/student");
  const keep = () => { const c = getChat(); if (c.result) { c.result = r; saveChat(c); } };
  const tag = r.source === "gemini"
    ? `<span class="gemini-tag" title="Summary, score, reply, body-kindness card and starting points below are written by Gemini">${ICONS.spark} Organised by Gemini</span>`
    : `<span class="gemini-tag offline" title="Gemini isn't connected, so this is a built-in sample reply">Offline demo reply · Gemini not connected</span>`;

  renderStudent(`
    <div class="card fade-in">
      <div class="result-head"><h2>Today's reflection</h2>${tag}</div>
      <div class="result-grid">
        <div class="section">
          <h3>${ic("note")} Your thoughts, tidied up</h3>
          <ul class="summary">${r.summary.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        </div>

        ${scoreBlock(r)}

        <div class="reply-wrap"><span class="avatar-ai">${ICONS.spark}</span><p class="reply">${esc(r.warmReply)}</p></div>

        ${fixCard(r)}

        ${r.questions.length ? `
        <div class="section" id="questions">
          <h3>${ic("question")} Your questions</h3>
          <div id="qlist">${r.questions.map(questionCard).join("")}</div>
        </div>` : ""}

        <p class="privacy">${ic("lock")} ${esc(selfMode() ? "Only for your eyes." : COPY.privacyWhisper)}</p>
      </div>
      <div class="row">
        <button class="btn ghost" id="again">${ic("chat")} Add a late thought</button>
        <button class="btn walnut" id="done">${esc(COPY.backHome)}</button>
      </div>
    </div>`);

  const bindFix = () => {
    const b = document.getElementById("fixOk");
    if (b) b.onclick = () => { r.fixAcknowledged = true; bumpDev("understood"); keep(); document.getElementById("fixCard").outerHTML = fixCard(r); };
  };
  bindFix();

  const rerender = (i) => { document.getElementById("qcard-" + i).outerHTML = questionCard(r.questions[i], i); };
  document.getElementById("qlist")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const i = Number(b.dataset.i), q = r.questions[i];
    switch (b.dataset.act) {
      case "ok": q.understood = true; bumpDev("understood"); break;
      case "bring": shareQuestion(q); q.state = "brought"; break;
      case "keep": unshareQuestion(q); q.state = "kept"; break;
      case "edit": q.state = "editing"; break;
      case "cancel": q.state = "open"; break;
      case "reset": unshareQuestion(q); q.state = "open"; break;
      case "save": {
        const v = document.getElementById("qedit-" + i).value.trim();
        if (v) { q.text = v; shareQuestion(q); q.state = "brought"; }
        break;
      }
    }
    rerender(i);
    keep();
    refreshQuestionsPanel();
    if (q.state === "editing") document.getElementById("qedit-" + i)?.focus();
  });

  document.getElementById("again").onclick = () => (location.hash = "#/reflect");
  document.getElementById("done").onclick = () => { sessionOpen = false; location.hash = "#/student"; };
}

/* ---------- Teacher ---------- */
function sparkline(values) {
  if (values.length < 2) return `<span class="muted small">Starting out</span>`;
  const w = 120, h = 34, max = 10, n = values.length;
  const pts = values.map((v, i) => `${((i / (n - 1)) * w).toFixed(1)},${(h - (v / max) * h).toFixed(1)}`).join(" ");
  const [lx, ly] = pts.split(" ").pop().split(",");
  return `<svg width="${w + 8}" height="${h + 6}" viewBox="-4 -3 ${w + 8} ${h + 6}" aria-label="Thinking score trend">
    <polygon points="0,${h} ${pts} ${w},${h}" fill="rgba(138,90,59,.10)"/>
    <polyline points="${pts}" fill="none" stroke="#8a5a3b" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${lx}" cy="${ly}" r="3.5" fill="#8a5a3b"/></svg>`;
}

/* =====================================================================
 *  LESSONS: teacher notes → lesson agent suggests aims + small steps →
 *  teacher reviews and assigns them as homework → student sees homework
 *  and sends feedback after the lesson → agent updates its suggestion.
 * ===================================================================== */
function allLessons() {
  const saved = store.get("lessons", []);
  const ids = new Set(saved.map((l) => l.id));
  return [...saved, ...SAMPLE_LESSONS.filter((l) => !ids.has(l.id))].sort((a, b) => (b.ts || 0) - (a.ts || 0));
}
const lessonsFor = (id) => allLessons().filter((l) => l.studentId === id);
const latestLesson = (id) => lessonsFor(id)[0] || null;
const latestHomework = (id) => lessonsFor(id).find((l) => l.homework) || null;
function saveLesson(lesson) {
  store.set("lessons", [lesson, ...store.get("lessons", []).filter((l) => l.id !== lesson.id)]);
}
const cloneLesson = (l) => JSON.parse(JSON.stringify(l));

function studioStudents() {
  const today = store.get("meiTodayScore", null), cur = me().id;
  const joined = store.get("newStudents", []).map((n) => ({
    id: n.id, name: n.name, age: n.age, level: n.level || "New student", piece: "Piece not set yet", lesson: "To be scheduled",
    trend: [], joined: true, isNew: !n.seen, about: n.about || null,
  }));
  return [...joined, ...SAMPLE_STUDENTS].map((s) => {
    if (s.id !== DEMO_STUDENT.id && !s.joined) return s;
    if (s.id === DEMO_STUDENT.id) s = { ...s, about: MEI_ABOUT };
    const base = s.id === DEMO_STUDENT.id ? s.trend.slice(0, -1) : s.trend;
    return { ...s, minutesThisWeek: weekMinutes(s.id), trend: s.id === cur && today ? [...base, today] : s.trend };
  });
}
const markSeen = (id) => store.set("newStudents", store.get("newStudents", []).map((n) => (n.id === id ? { ...n, seen: true } : n)));
const liveData = (s) => (v) => (s.id === DEMO_STUDENT.id || s.joined ? progressData(v, s.id) : sampleProgressData(s, v));
const questionsFrom = (s) => [...store.get("sharedQuestions", []), ...(s.joined ? [] : SAMPLE_QUESTIONS)].filter((q) => q.from === s.name);
const isToday = (s) => s.lesson.startsWith("Sat");

/* Lesson agent: Gemini on the server, built-in fallback offline */
async function callLessonAgent(s, lesson) {
  const prev = lessonsFor(s.id).find((l) => l.homework && l.id !== lesson.id);
  const payload = {
    name: s.name, age: s.age, level: s.level, piece: s.piece,
    teacherNotes: lesson.teacherNotes.join("\n"), studentFeedback: lesson.studentFeedback || "",
    questions: questionsFrom(s).map((q) => q.text), minutes: s.minutesThisWeek, minimum: PRACTICE.minimumForAge(s.age),
    previousAims: prev ? prev.homework.aims : [],
  };
  try {
    const res = await fetch("/api/collate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (res.ok) {
      const r = await res.json();
      if (r?.lesson && Array.isArray(r.aims) && Array.isArray(r.small_steps)) return { ...r, source: "gemini" };
    }
  } catch { /* offline */ }
  return { ...mockLessonAgent(payload), source: "offline" };
}

function mockLessonAgent(p) {
  if (p.teacherNotes.trim() === DEMO_TEACHER_NOTE) {
    const fb = p.studentFeedback.trim() === DEMO_STUDENT_FEEDBACK;
    return {
      ...DEMO_LESSON_REPLY,
      student_voice: p.studentFeedback ? (fb ? "Mei liked singing the tune; bar 12 still feels a bit odd, and hands together felt fast." : `${p.name} said: “${p.studentFeedback.slice(0, 140)}”`) : "",
      small_steps: fb ? [{ step: "Bar 12 slowly five times with finger 3, then once with eyes closed", minutes: 5 }, ...DEMO_LESSON_REPLY.small_steps.slice(1)] : DEMO_LESSON_REPLY.small_steps,
      note_for_teacher: fb ? "Hands together felt fast to Mei, so the plan starts slower (72) and builds to 80." : DEMO_LESSON_REPLY.note_for_teacher,
    };
  }
  const soften = (t) => t.replace(/\bsloppy\b/gi, "not quite settled").replace(/\bmessy\b/gi, "a little unclear").replace(/\bwrong\b/gi, "not yet settled").replace(/\bbad\b/gi, "tricky").replace(/\blazy\b/gi, "rushed");
  const sentences = p.teacherNotes.split(/(?<=[.!?])\s+|\n+/).map((x) => soften(x.trim())).filter(Boolean);
  const pick = (re) => sentences.filter((x) => re.test(x));
  const next = pick(/next (week|lesson|time)|by next|i want|i'd like|expect|hope/i);
  const feel = pick(/happy|pleased|proud|enjoy|lovely|great|well done|impressed|focused|good/i).filter((x) => !next.includes(x));
  const work = pick(/rush|unclear|settled|careful|still|need|keep|forgot|uneven|tense|loud|blurry|fix|work on|tricky/i).filter((x) => !next.includes(x) && !feel.includes(x));
  const taught = sentences.filter((x) => !next.includes(x) && !feel.includes(x) && !work.includes(x));
  const short = (x) => x.replace(/[.!?]+$/, "").split(/\s+/).slice(0, 11).join(" ");
  return {
    lesson: {
      taught: taught.join(" ") || `We worked on ${p.piece}.`,
      working_on: work.join(" ") || "Keep listening closely to the spots we looked at today.",
      next_lesson: next.join(" ") || `I'm looking forward to hearing ${p.piece} again.`,
      teacher_feeling: feel.join(" ") || "Thank you for a good lesson.",
    },
    student_voice: p.studentFeedback ? `${p.name} said: “${p.studentFeedback.slice(0, 140)}”` : "",
    aims: [...next, ...work].slice(0, 3).map(short).concat(next.length + work.length ? [] : [`Play ${p.piece} slowly and evenly`]),
    small_steps: [
      { step: "Play today's tricky spot slowly, hands separately", minutes: 10 },
      { step: "Hands together at a slower speed than feels needed", minutes: 10 },
      { step: `Play ${p.piece} through once, just for the sound`, minutes: 5 },
    ],
    note_for_teacher: p.questions.length ? `${p.name} is bringing: “${p.questions[0].slice(0, 120)}”` : "",
  };
}

/* ---------- shared pieces ---------- */
const LESSON_FIELDS = [
  ["taught", "note", "What we worked on"],
  ["working_on", "pen", "What to work on"],
  ["next_lesson", "flag", "For next lesson"],
  ["teacher_feeling", "heart", `How ${TEACHER_NAME} felt`],
];
function lessonNotes(lesson) {
  return `<div class="lnotes">${LESSON_FIELDS.map(([k, icon, label]) => lesson[k] ? `
    <div class="lnote ${k}"><span class="lnote-ic">${ICONS[icon]}</span><div><span>${esc(label)}</span>${esc(lesson[k])}</div></div>` : "").join("")}</div>`;
}
function stepsList(steps) {
  const total = steps.reduce((t, x) => t + (Number(x.minutes) || 0), 0);
  return `<ul class="steps">${steps.map((x) => `<li><b>${Number(x.minutes) || 0}′</b><span>${esc(x.step)}</span></li>`).join("")}</ul>
    <div class="steps-total">${ic("clock")} About ${total} minutes, inside one practice session</div>`;
}
function sourceTag(source) {
  if (!source) return ""; // sample lessons
  return source === "gemini"
    ? `<span class="gemini-tag">${ICONS.spark} Organised by Gemini</span>`
    : `<span class="gemini-tag offline">Offline demo · Gemini not connected</span>`;
}

/* Chat-style composer with a mic button (used by lesson mode and after-lesson feedback) */
function composerHtml(px, { placeholder, sendLabel, extra = "" }) {
  return `
    <div class="composer" id="${px}Box">
      <textarea id="${px}Text" placeholder="${esc(placeholder)}"></textarea>
      <div class="wave" id="${px}Wave" hidden>${Array.from({ length: 22 }, (_, k) => `<i style="animation-delay:${((k * 0.13) % 1).toFixed(2)}s"></i>`).join("")}<span>Listening… <b id="${px}Time">0:00</b></span></div>
      <div class="composer-bar">
        ${extra}
        <span class="mic-status" id="${px}Status"></span>
        <button class="icon-btn mic" id="${px}Mic" title="Talk" aria-label="Talk">${ICONS.mic}</button>
        <button class="btn walnut send-btn" id="${px}Send">${esc(sendLabel)}${ICONS.send}</button>
      </div>
    </div>`;
}
function bindVoice(px) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const ta = document.getElementById(px + "Text"), mic = document.getElementById(px + "Mic"), status = document.getElementById(px + "Status");
  const wave = document.getElementById(px + "Wave"), time = document.getElementById(px + "Time"), box = document.getElementById(px + "Box");
  let timer = null;
  const setOn = (on) => {
    mic.classList.toggle("on", on); mic.innerHTML = on ? ICONS.stop : ICONS.mic;
    mic.title = on ? "Stop listening" : "Talk"; mic.setAttribute("aria-label", mic.title);
    box.classList.toggle("listening", on); wave.hidden = !on;
  };
  const reset = (msg = "") => { stopRecognition(); clearInterval(timer); setOn(false); status.textContent = msg; };
  mic.onclick = () => {
    if (!SR) { status.textContent = "Voice isn't available here—type instead."; ta.focus(); return; }
    if (recognition) return reset();
    const base = ta.value ? ta.value.trimEnd() + " " : "";
    recognition = new SR();
    recognition.lang = "en-US"; recognition.continuous = true; recognition.interimResults = true;
    recognition.onresult = (e) => { let said = ""; for (let k = 0; k < e.results.length; k++) said += e.results[k][0].transcript; ta.value = base + said; };
    recognition.onerror = (e) => reset(e.error === "not-allowed" ? "Microphone not allowed—you can type instead." : "Voice stopped—you can type instead.");
    recognition.onend = () => { if (recognition) reset(); };
    try { recognition.start(); } catch { return reset("Voice couldn't start—type instead."); }
    setOn(true); status.textContent = "";
    const t0 = Date.now(); time.textContent = "0:00";
    timer = setInterval(() => {
      if (!document.body.contains(time)) return clearInterval(timer);
      const sec = Math.floor((Date.now() - t0) / 1000);
      time.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
    }, 500);
  };
  return { ta, reset };
}

/* ---------- Student: homework card (home) and after-lesson feedback ---------- */
function homeworkCard() {
  // a lesson whose homework isn't assigned yet: the student's feedback comes first
  const latest = latestLesson(me().id);
  if (latest && !latest.homework) return `
    <div class="card hw-card fade-in" id="homework">
      <div class="prog-head"><h2>${ic("flag")} Today's lesson with ${esc(TEACHER_NAME)}</h2><span class="muted">${ic("calendar")} ${esc(latest.date)}</span></div>
      <p class="hw-wait">${ic("spark")} ${esc(TEACHER_NAME)} is getting your homework ready. Tell her how the lesson felt, so it fits you.</p>
      <div class="hw-foot">
        ${latest.studentFeedback ? `<div class="fb-mine">${ic("chat")} You told ${esc(TEACHER_NAME)}: “${esc(latest.studentFeedback)}”</div>` : `<div class="muted">${ic("lock")} Only this message goes to ${esc(TEACHER_NAME)}. Your reflections stay private.</div>`}
        <button class="btn ${latest.studentFeedback ? "ghost" : "walnut"}" id="afterLesson">${ic("mic")} ${latest.studentFeedback ? "Update my lesson feedback" : "How did the lesson feel?"}</button>
      </div>
    </div>`;
  const l = latestHomework(me().id);
  if (!l) return "";
  const hw = l.homework;
  return `
    <div class="card hw-card fade-in" id="homework">
      <div class="prog-head"><h2>${ic("flag")} My homework from ${esc(TEACHER_NAME)}</h2><span class="muted">${ic("calendar")} Lesson ${esc(l.date)}</span></div>
      ${lessonNotes(hw.lesson)}
      <div class="hw-cols">
        <div><h4>${ic("flag")} This week's aims</h4><ul class="aims">${hw.aims.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>
        <div><h4>${ic("clock")} Small steps</h4>${stepsList(hw.small_steps)}</div>
      </div>
      <div class="hw-foot">
        ${l.studentFeedback ? `<div class="fb-mine">${ic("chat")} You told ${esc(TEACHER_NAME)}: “${esc(l.studentFeedback)}”</div>` : `<div class="muted">${ic("chat")} ${esc(TEACHER_NAME)} would love to hear how the lesson felt.</div>`}
        <button class="btn ghost" id="afterLesson">${ic("mic")} ${l.studentFeedback ? "Update my lesson feedback" : "How did the lesson feel?"}</button>
      </div>
    </div>`;
}

function viewAfterLesson() {
  setChrome(myName());
  const base = selfMode() ? null : latestLesson(me().id);
  if (!base) return (location.hash = "#/student");
  renderStudent(`
    <div class="card fade-in reflect-card" id="afterCard">
      <h2>How did your lesson feel?</h2>
      <p class="whisper left">${ic("users")} ${esc(TEACHER_NAME)} will see this, so she can plan your next lesson. Your practice reflections stay private.</p>
      <div class="chips">${["I understood…", "I'm still confused about…", "I enjoyed…", "Next time I'd like…"].map((c) => `<button class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      ${composerHtml("fb", { placeholder: "Tap the mic and talk, or type. A few words is plenty.", sendLabel: `Send to ${TEACHER_NAME}` })}
      <div class="samples"><span class="muted">Demo sample</span><button class="sample-btn" id="fbSample">After today's lesson</button></div>
      <div class="row between"><button class="btn ghost" id="fbBack">${esc(COPY.backHome)}</button></div>
    </div>`);
  const { ta, reset } = bindVoice("fb");
  if (base.studentFeedback) ta.value = base.studentFeedback;
  $app.querySelectorAll("[data-chip]").forEach((b) => (b.onclick = () => { ta.value += (ta.value && !ta.value.endsWith(" ") ? " " : "") + b.dataset.chip.replace("…", " "); ta.focus(); }));
  document.getElementById("fbSample").onclick = () => (ta.value = DEMO_STUDENT_FEEDBACK);
  document.getElementById("fbBack").onclick = () => { reset(); location.hash = "#/student"; };
  document.getElementById("fbSend").onclick = async () => {
    reset();
    const text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    const l = cloneLesson(base);
    l.studentFeedback = text;
    mainCol().innerHTML = `<div class="card loading fade-in"><div class="dots"><span></span><span></span><span></span></div><p class="muted" style="margin-top:16px">Sending to ${esc(TEACHER_NAME)}…</p></div>`;
    if (l.teacherNotes?.length) {
      const s = studioStudents().find((x) => x.id === l.studentId);
      const r = await callLessonAgent(s, l);
      l.suggestion = { ...r, ver: (l.suggestion?.ver || 1) + 1 };
    }
    saveLesson(l);
    bumpDev("lessonFeedback");
    mainCol().innerHTML = `<div class="card center fade-in sent-card"><div class="sent-ic">${ICONS.check}</div><h2>Sent to ${esc(TEACHER_NAME)}</h2><p class="muted">She'll use it to plan your next lesson.</p><button class="btn walnut" id="sentHome">${esc(COPY.backHome)}</button></div>`;
    document.getElementById("sentHome").onclick = () => (location.hash = "#/student");
  };
}

/* =====================================================================
 *  TEACHER: sidebar of students · studio overview · per-student
 *  dashboard · lesson mode (chat, voice or typing)
 * ===================================================================== */
const teacher = { sel: null, mode: "dash", sidebar: true, query: "", progressView: "week", drafts: {} };

function sampleProgressData(s, view) {
  let seed = [...s.id].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 9973, 7);
  const rnd = () => (seed = (seed * 7919 + 13) % 9973) / 9973;
  const wk = s.minutesThisWeek, tr = s.trend, last = tr.at(-1);
  const r5 = (m) => Math.max(0, Math.round(m / 5) * 5);
  let points, range, goal, since;
  if (view === "week") {
    const n = Math.max(1, Math.min(6, Math.round(wk / 45)));
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].filter((_, i) => i < n || false).slice(0, n);
    const each = r5(wk / n);
    points = WEEKDAYS.map((d) => {
      const i = days.indexOf(d);
      if (i < 0) return { label: d, tipLabel: d, minutes: 0, reflections: 0, score: null };
      const m = i === n - 1 ? wk - each * (n - 1) : each;
      return { label: d, tipLabel: d, minutes: m, reflections: 1, score: Math.max(1, Math.min(10, Math.round(last - 1 + rnd() * 2))) };
    });
    range = "This week · 30 Nov – 6 Dec"; goal = { value: PRACTICE.minSessionMinutes, label: "30 min session" }; since = (p) => p.label;
  } else if (view === "month") {
    points = ["9 Nov", "16 Nov", "23 Nov", "30 Nov"].map((label, i) => ({
      label, tipLabel: `Week of ${label}`, minutes: i === 3 ? wk : r5(wk * (0.85 + rnd() * 0.3)),
      reflections: Math.max(1, Math.round((i === 3 ? wk : wk) / 45)), score: tr[8 + i], current: i === 3,
    }));
    range = "Past four weeks · 9 Nov – 6 Dec"; goal = { value: PRACTICE.minimumForAge(s.age), label: `${fmtMinutes(PRACTICE.minimumForAge(s.age))} a week` }; since = (p) => `the week of ${p.label}`;
  } else {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    points = months.map((label, i) => ({
      label, tipLabel: i === 11 ? "Dec (so far)" : label,
      minutes: i === 11 ? wk : r5(wk * 4.3 * (label === "Aug" ? 0.65 : 0.85 + rnd() * 0.25)),
      reflections: i === 11 ? Math.round(wk / 45) : Math.round(14 + rnd() * 5),
      score: Math.round((tr[0] - 0.5 + (last - tr[0] + 0.5) * (i / 11) + (rnd() - 0.5) * 0.6) * 10) / 10, current: i === 11,
    }));
    range = "This year · Jan – Dec 2026"; goal = { value: Math.round(PRACTICE.minimumForAge(s.age) * 4.3), label: "≈ minimum" }; since = (p) => p.label;
  }
  const reflections = points.reduce((t, p) => t + p.reflections, 0);
  const scoreSum = points.reduce((t, p) => t + (p.score ?? 0) * p.reflections, 0);
  return { range, points, goal, since, minutes: points.reduce((t, p) => t + p.minutes, 0), reflections, score: reflections ? scoreSum / reflections : null };
}

function teacherSidebar(students) {
  const q = teacher.query.trim().toLowerCase();
  const match = students.filter((s) => !q || s.name.toLowerCase().includes(q));
  const dayOrder = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
  const sortKey = (s) => dayOrder.indexOf(s.lesson.slice(0, 3)) * 10000 + Number(s.lesson.slice(4).replace(":", ""));
  const item = (s) => {
    const low = s.minutesThisWeek < PRACTICE.minimumForAge(s.age);
    const nq = questionsFrom(s).length;
    return `<button class="t-item ${teacher.sel === s.id ? "on" : ""}" data-student="${s.id}">
      <span class="avatar">${esc(s.name[0])}</span>
      <span class="t-item-main"><strong>${esc(s.name)}${s.isNew ? ` <span class="t-new" title="Just joined with your invite code">New</span>` : ""}</strong><span>${esc(s.joined ? "Joined today · lesson to schedule" : isToday(s) ? s.lesson.slice(4) + " today" : s.lesson)} · ${s.age}</span></span>
      ${nq ? `<span class="t-badge" title="${nq} question${nq > 1 ? "s" : ""} for the lesson">${ICONS.question}${nq}</span>` : ""}
      <span class="t-dot ${low ? "low" : ""}" title="${low ? "Under the practice minimum" : "Practice minimum reached"}"></span>
    </button>`;
  };
  const fresh = match.filter((s) => s.joined);
  const today = match.filter((s) => !s.joined && isToday(s)).sort((a, b) => sortKey(a) - sortKey(b));
  const rest = match.filter((s) => !s.joined && !isToday(s)).sort((a, b) => sortKey(a) - sortKey(b));
  const unseen = students.filter((s) => s.isNew).length;
  return `
    <button class="t-item overview ${teacher.sel ? "" : "on"}" data-student="">${ic("chart")}<span class="t-item-main"><strong>Studio overview</strong><span>${students.length} students</span></span>${unseen ? `<span class="t-new count" title="${unseen} new student${unseen > 1 ? "s" : ""}">${unseen}</span>` : ""}</button>
    <div class="t-search">${ic("users")}<input id="tSearch" type="search" placeholder="Find a student" value="${esc(teacher.query)}" /></div>
    <div class="t-list" id="tList">
      ${fresh.length ? `<div class="t-group">${ic("sprout")} New to your studio</div>${fresh.map(item).join("")}` : ""}
      ${today.length ? `<div class="t-group">${ic("calendar")} Today · Sat 5 Dec</div>${today.map(item).join("")}` : ""}
      ${rest.length ? `<div class="t-group">This week</div>${rest.map(item).join("")}` : ""}
      ${match.length ? "" : `<p class="side-empty" style="padding:8px 12px">No student called “${esc(teacher.query)}”.</p>`}
    </div>`;
}

function viewTeacher() {
  setChrome(`${TEACHER_NAME}'s studio`);
  stopRecognition();
  const students = studioStudents();
  const s = students.find((x) => x.id === teacher.sel) || null;
  if (!s) teacher.sel = null;
  $app.innerHTML = `
    <div class="teacher-layout ${teacher.sidebar ? "" : "collapsed"} fade-in">
      <aside class="t-side" id="tSide">${teacherSidebar(students)}</aside>
      <section class="t-main" id="tMain">${!s ? studioOverview(students) : teacher.mode === "lesson" ? lessonMode(s) : studentDash(s)}</section>
    </div>`;
  bindTeacher(students, s);
  attachTooltips($app);
}

function teacherHead(s) {
  const toggle = `<button class="icon-btn ghost-ic" id="toggleSide" title="${teacher.sidebar ? "Hide" : "Show"} students" aria-label="Show or hide the student list">${ICONS.users}</button>`;
  if (!s) return `<div class="t-head">${toggle}<div class="t-title"><h2>This week in your studio</h2><span class="muted">${ic("calendar")} 30 Nov – 6 Dec</span></div></div>`;
  return `
    <div class="t-head">
      ${toggle}
      <span class="avatar lg">${esc(s.name[0])}</span>
      <div class="t-title"><h2>${esc(s.name)}${s.joined ? ` <span class="pill new-pill">${ic("sprout")} New · joined today</span>` : ""}</h2><span class="muted">${s.age} · ${esc(s.level)} · ${esc(s.piece)} · ${ic("calendar")} ${esc(isToday(s) ? "Today " + s.lesson.slice(4) : s.lesson)}</span></div>
      <div class="seg mode" role="tablist">
        <button data-mode="dash" class="${teacher.mode === "dash" ? "on" : ""}">${ic("chart")} Dashboard</button>
        <button data-mode="lesson" class="${teacher.mode === "lesson" ? "on" : ""}">${ic("mic")} Lesson mode</button>
      </div>
    </div>`;
}

function studioOverview(students) {
  const scaleMax = 420; // 7 h
  const at = (m) => Math.min(100, (m / scaleMax) * 100);
  const going = students.filter((s) => s.minutesThisWeek >= PRACTICE.minimumForAge(s.age)).length;
  const avgMin = Math.round(students.reduce((t, s) => t + s.minutesThisWeek, 0) / students.length);
  const questions = [...store.get("sharedQuestions", []), ...SAMPLE_QUESTIONS];
  return `
    <div class="card wide">
      ${teacherHead(null)}
      <div class="contract agree" title="Practice agreement, made with families at enrolment: a practical arrangement, not a punishment.">
        <div>${ic("clock")} ${fmtMinutes(PRACTICE.targetLowMinutes)}–${fmtMinutes(PRACTICE.targetHighMinutes)} a week</div>
        <div>${ic("play")} ${PRACTICE.minSessionMinutes}+ min a session</div>
        <div>${ic("pause")} Under ${fmtMinutes(PRACTICE.minimumForAge(9))} (${fmtMinutes(PRACTICE.minimumForAge(5))} for ages 4–5): lesson skipped, no charge</div>
      </div>
      <p class="agree-note">Practice agreement, made with families at enrolment.</p>
      ${students.filter((s) => s.isNew).map((s) => `<button class="ob-banner join" data-student="${s.id}">${ic("sprout")} <div><strong>${esc(s.name)} joined your studio</strong><span>Signed up today with your invite code · age ${s.age}. Open to set up their first lesson.</span></div><span class="t-new">New</span></button>`).join("")}
      <div class="tiles">
        <div class="tile"><span>${ic("calendar")} Lessons today</span><strong>${students.filter(isToday).length}</strong></div>
        <div class="tile"><span>${ic("check")} Going ahead this week</span><strong>${going}<small> / ${students.length}</small></strong><div class="minibar"><i style="width:${(going / students.length) * 100}%"></i></div></div>
        <div class="tile"><span>${ic("clock")} Average practice</span><strong>${fmtMinutes(avgMin)}</strong><div class="minibar"><i style="width:${at(avgMin)}%"></i></div></div>
        <div class="tile highlight"><span>${ic("question")} Questions to bring</span><strong>${questions.length}</strong></div>
      </div>
      ${students.every((x) => !x.minutesThisWeek) ? `<p class="side-empty">${esc(COPY.empty.teacherQuietWeek)}</p>` : ""}
      <div class="studio">
        <div class="srow head"><span>Student</span><span>Practice this week</span><span>Lesson</span><span>Thinking trend</span><span>Now</span></div>
        ${students.map((s) => {
          const need = PRACTICE.minimumForAge(s.age);
          const low = s.minutesThisWeek < need;
          const now = s.trend.at(-1);
          return `<div class="srow click" data-student="${s.id}" title="Open ${esc(s.name)}'s dashboard">
            <div class="sname"><span class="avatar">${esc(s.name[0])}</span><div><strong>${esc(s.name)}${s.isNew ? ` <span class="t-new">New</span>` : ""}</strong><span>${s.age} · ${esc(s.level)}</span></div></div>
            <div class="sbar hit" data-tip="${esc(s.name)}: ${fmtMinutes(s.minutesThisWeek)} · lesson minimum ${fmtMinutes(need)}">
              <div class="track"><b class="tband" style="left:${at(PRACTICE.targetLowMinutes)}%;width:${at(PRACTICE.targetHighMinutes) - at(PRACTICE.targetLowMinutes)}%"></b><i class="${low ? "low" : ""}" style="width:${at(s.minutesThisWeek)}%"></i><u style="left:${at(need)}%"></u></div>
              <span class="sval">${fmtMinutes(s.minutesThisWeek)}</span></div>
            <div>${s.joined ? `<span class="pill new-pill">${ic("sprout")} First week</span>` : low ? '<span class="pill skip">Skipped, as agreed</span>' : `<span class="pill on">${ic("check")} Going ahead</span>`}</div>
            <div class="hit" data-tip="${esc(s.name)}: ${s.trend.length > 1 ? `thinking score this semester, ${s.trend[0]} → ${now}` : "just getting started"}">${sparkline(s.trend)}</div>
            <div class="ring mini" style="--p:${(now ?? 0) * 10}"><div>${now ?? "–"}</div></div>
          </div>`;
        }).join("")}
      </div>
      <div class="legend"><span><i class="lg-band"></i>Target 3–6 h</span><span><i class="lg-min"></i>Lesson minimum</span><span><i class="lg-low"></i>Under minimum</span></div>
      <div class="questions">
        <h3>${ic("question")} Questions for next lessons</h3>
        ${questions.length
          ? questions.map((q) => `<div class="qitem"><span class="avatar">${esc(q.from[0])}</span><div><div>${esc(q.text)}</div><div class="from">${esc(q.from)}</div></div></div>`).join("")
          : `<p class="side-empty">${esc(COPY.empty.teacherQuestions)}</p>`}
      </div>
      <p class="privacy" style="margin-top:36px">${ic("lock")} Reflections stay private. You see practice time, an age-calibrated thinking score, the questions students chose to bring, and the lesson feedback they chose to send.</p>
    </div>`;
}

/* Suggested homework: the teacher reviews (edit or remove lines) and assigns */
function suggestionCard(s, l, { notes = true } = {}) {
  const sg = l?.suggestion;
  if (!sg) return "";
  const assigned = l.homework && l.homework.ver === sg.ver;
  const edit = assigned ? "false" : "true";
  return `
    <div class="t-card suggest" id="suggest" data-lesson="${esc(l.id)}">
      <div class="t-card-head"><h3>${ic("spark")} ${assigned ? "Homework assigned" : "Suggested homework"} <span class="muted">${assigned ? `· ${esc(s.name)} can see this` : "· review, edit, then assign"}</span></h3>${sourceTag(sg.source)}</div>
      ${l.homework && !assigned ? `<p class="t-note update">${ic("info")} Updated with ${esc(s.name)}'s feedback. The earlier version is still what ${esc(s.name)} sees until you assign this one.</p>` : ""}
      ${!l.homework && l.studentFeedback ? `<p class="t-note update">${ic("chat")} Includes ${esc(s.name)}'s feedback on the lesson. Nothing reaches ${esc(s.name)} until you assign it.</p>` : ""}
      ${sg.note_for_teacher ? `<p class="t-note">${ic("info")} ${esc(sg.note_for_teacher)}</p>` : ""}
      ${notes ? lessonNotes(sg.lesson) : ""}
      <div class="hw-cols">
        <div><h4>${ic("flag")} Aims</h4><ul class="hw-edit" data-kind="aim">${sg.aims.map((a) => `<li><span contenteditable="${edit}">${esc(a)}</span>${assigned ? "" : `<button class="hw-x" title="Remove">×</button>`}</li>`).join("")}</ul></div>
        <div><h4>${ic("clock")} Small steps</h4><ul class="hw-edit steps" data-kind="step">${sg.small_steps.map((x) => `<li data-min="${Number(x.minutes) || 0}"><b>${Number(x.minutes) || 0}′</b><span contenteditable="${edit}">${esc(x.step)}</span>${assigned ? "" : `<button class="hw-x" title="Remove">×</button>`}</li>`).join("")}</ul></div>
      </div>
      <div class="row">${assigned
        ? `<span class="understood">${ic("check")} Assigned · on ${esc(s.name)}'s page</span>`
        : `<button class="btn walnut" id="assign">${ic("send")} Assign as homework to ${esc(s.name)}</button>`}</div>
    </div>`;
}

function studentDash(s) {
  const need = PRACTICE.minimumForAge(s.age);
  const qs = questionsFrom(s);
  const l = latestLesson(s.id);
  const data = liveData(s);
  return `
    <div class="card wide">
      ${teacherHead(s)}
      <div class="t-grid">
        <div class="t-card"><h3>${ic("clock")} Practice this week</h3>${practiceMeter(s.minutesThisWeek, need)}
          <p class="muted small" style="margin-top:12px">${s.joined ? `${ic("sprout")} First week: no lesson minimum yet` : s.minutesThisWeek >= need ? `${ic("check")} This week's lesson goes ahead` : `${ic("pause")} Under ${fmtMinutes(need)}: lesson skipped, as agreed`}</p></div>
        <div class="t-card" id="tQuestions"><h3>${ic("question")} Bringing to ${isToday(s) ? "today's" : "the next"} lesson</h3>
          ${qs.length ? `<ul class="myq">${qs.map((q) => `<li>${esc(q.text)}</li>`).join("")}</ul>` : `<p class="side-empty">${esc(COPY.empty.teacherQuestions)}</p>`}</div>
      </div>
      ${profileCardHtml(s.about, { teacher: true, name: s.name })}
      ${skillCardHtml(s, { teacher: true })}

      <div class="t-card" id="tProgress">
        <div class="prog-head"><h3>${ic("chart")} ${esc(s.name)}'s progress</h3>
          <div class="seg" role="tablist">${[["week", "Weekly"], ["month", "Monthly"], ["year", "Yearly"]].map(([k, lb]) => `<button data-view="${k}" class="${teacher.progressView === k ? "on" : ""}">${lb}</button>`).join("")}</div></div>
        <div id="tProgBody">${progressBody(teacher.progressView, data(teacher.progressView), { teacher: true, name: s.name })}</div>
      </div>

      ${l ? `
      <div class="t-grid">
        <div class="t-card"><h3>${ic("note")} Last lesson · ${esc(l.date)}</h3>
          ${(l.suggestion || l.homework) ? lessonNotes((l.suggestion || l.homework).lesson) : `<p class="side-empty">Notes not organised yet.</p>`}</div>
        <div class="t-card" id="tFeedback"><h3>${ic("chat")} ${esc(s.name)}'s feedback on the lesson</h3>
          ${l.studentFeedback
            ? `<div class="bubble student">${esc(l.studentFeedback)}</div>${l.suggestion?.student_voice ? `<p class="muted small" style="margin-top:10px">${ic("spark")} ${esc(l.suggestion.student_voice)}</p>` : ""}`
            : `<p class="side-empty">No feedback from ${esc(s.name)} yet. It appears here when they send it after the lesson.</p>`}</div>
      </div>
      ${suggestionCard(s, l, { notes: false })}` : `<div class="t-card"><p class="side-empty">No lesson notes yet. Switch to <strong>Lesson mode</strong> during or after the lesson to talk or type your notes.</p></div>`}

      <div class="row"><button class="btn walnut" id="toLesson">${ic("mic")} Start lesson mode</button></div>
      <p class="privacy">${ic("lock")} ${esc(s.name)}'s practice reflections stay private. You see practice time, the thinking score, questions they chose to bring and lesson feedback they chose to send.</p>
    </div>`;
}

function lessonMode(s) {
  const d = (teacher.drafts[s.id] ||= { notes: [], lessonId: null });
  const lesson = d.lessonId ? allLessons().find((l) => l.id === d.lessonId) : null;
  const qs = questionsFrom(s);
  const prev = latestHomework(s.id);
  const pending = d.notes.length && (!lesson || lesson.teacherNotes.length !== d.notes.length);
  return `
    <div class="card wide lesson-card">
      ${teacherHead(s)}
      <div class="context">
        ${qs.map((q) => `<span class="ctx q">${ic("question")} ${esc(q.text)}</span>`).join("")}
        ${prev && prev.id !== d.lessonId ? `<span class="ctx">${ic("flag")} Last aims: ${esc(prev.homework.aims.join(" · "))}</span>` : ""}
      </div>
      <div class="thread" id="thread">
        <div class="msg ai"><span class="avatar-ai">${ICONS.spark}</span><div class="bubble ai">Lesson with ${esc(s.name)} · ${esc(isToday(s) ? "today" : s.lesson)}. Talk or type as you go: what you taught, what to work on, what you hope to hear next time, and how it went. I'll organise it and suggest homework for you to review.</div></div>
        ${d.notes.map((n) => `<div class="msg me"><div class="bubble me">${esc(n)}</div></div>`).join("")}
        ${lesson?.studentFeedback ? `<div class="msg student"><span class="avatar">${esc(s.name[0])}</span><div class="bubble student"><span class="who">${esc(s.name)}'s feedback</span>${esc(lesson.studentFeedback)}</div></div>` : ""}
        ${lesson?.suggestion ? `<div class="msg ai wide"><span class="avatar-ai">${ICONS.spark}</span><div class="bubble ai full">${suggestionCard(s, lesson)}</div></div>` : ""}
        <div id="threadEnd"></div>
      </div>
      ${composerHtml("t", { placeholder: "Tap the mic and talk, or type a note…", sendLabel: "Add note" })}
      <div class="row between">
        <span class="muted small">${ic("lock")} Your raw notes stay with you. ${esc(s.name)} only sees homework you assign.</span>
        <button class="btn ${pending ? "walnut" : "ghost"}" id="organise" ${d.notes.length ? "" : "disabled"}>${ic("spark")} ${lesson ? "Update suggestions" : "Organise & suggest homework"}</button>
      </div>
    </div>`;
}

function bindTeacher(students, s) {
  const rerender = () => viewTeacher();
  $app.querySelectorAll("[data-student]").forEach((b) => (b.onclick = () => {
    teacher.sel = b.dataset.student || null;
    teacher.mode = "dash";
    if (teacher.sel) markSeen(teacher.sel);
    history.replaceState(null, "", teacher.sel ? `#/teacher/${teacher.sel}` : "#/teacher");
    rerender();
    window.scrollTo(0, 0);
  }));
  const search = document.getElementById("tSearch");
  if (search) search.oninput = () => {
    teacher.query = search.value;
    const tmp = document.createElement("div");
    tmp.innerHTML = teacherSidebar(students);
    document.getElementById("tList").innerHTML = tmp.querySelector("#tList").innerHTML;
    document.querySelectorAll("#tList [data-student]").forEach((b) => (b.onclick = () => { teacher.sel = b.dataset.student; teacher.mode = "dash"; markSeen(teacher.sel); rerender(); }));
  };
  const tog = document.getElementById("toggleSide");
  if (tog) tog.onclick = () => { teacher.sidebar = !teacher.sidebar; rerender(); };
  $app.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => { teacher.mode = b.dataset.mode; rerender(); }));
  if (!s) return;

  const toLesson = document.getElementById("toLesson");
  if (toLesson) toLesson.onclick = () => { teacher.mode = "lesson"; rerender(); };

  // progress toggle
  const data = liveData(s);
  document.querySelectorAll("#tProgress [data-view]").forEach((b) => (b.onclick = () => {
    teacher.progressView = b.dataset.view;
    document.querySelectorAll("#tProgress [data-view]").forEach((x) => x.classList.toggle("on", x === b));
    document.getElementById("tProgBody").innerHTML = progressBody(teacher.progressView, data(teacher.progressView), { teacher: true, name: s.name });
    attachTooltips(document.getElementById("tProgBody"));
  }));

  // suggested homework: remove lines, assign
  document.querySelectorAll("#suggest .hw-x").forEach((x) => (x.onclick = () => x.closest("li").classList.toggle("off")));
  const assign = document.getElementById("assign");
  if (assign) assign.onclick = () => {
    const card = document.getElementById("suggest");
    const l = cloneLesson(allLessons().find((x) => x.id === card.dataset.lesson));
    const aims = [...card.querySelectorAll('[data-kind="aim"] li:not(.off) span')].map((x) => x.textContent.trim()).filter(Boolean);
    const steps = [...card.querySelectorAll('[data-kind="step"] li:not(.off)')].map((li) => ({ step: li.querySelector("span").textContent.trim(), minutes: Number(li.dataset.min) || 0 })).filter((x) => x.step);
    l.homework = { lesson: l.suggestion.lesson, aims, small_steps: steps, ver: l.suggestion.ver, assignedAt: "Today" };
    l.suggestion.aims = aims; l.suggestion.small_steps = steps;
    saveLesson(l);
    bumpDev("homeworkAssigned");
    rerender();
  };

  // lesson mode: notes + organise
  if (teacher.mode !== "lesson") return;
  const d = teacher.drafts[s.id];
  const { ta, reset } = bindVoice("t");
  const end = document.getElementById("threadEnd");
  if (d.notes.length) end?.scrollIntoView({ block: "nearest" });
  document.getElementById("tSend").onclick = () => {
    reset();
    const text = ta.value.trim();
    if (!text) return ta.focus();
    d.notes.push(text);
    rerender();
    document.getElementById("tText")?.focus();
  };
  ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); document.getElementById("tSend").click(); } };
  document.getElementById("organise").onclick = async () => {
    reset();
    if (ta.value.trim()) { d.notes.push(ta.value.trim()); ta.value = ""; }
    if (!d.notes.length) return;
    const btn = document.getElementById("organise");
    btn.disabled = true; btn.innerHTML = `${ic("spark")} Organising…`;
    end.insertAdjacentHTML("beforebegin", `<div class="msg ai" id="thinking"><span class="avatar-ai">${ICONS.spark}</span><div class="bubble ai"><div class="dots"><span></span><span></span><span></span></div></div></div>`);
    document.getElementById("thinking").scrollIntoView({ block: "nearest", behavior: "smooth" });
    let l = d.lessonId ? cloneLesson(allLessons().find((x) => x.id === d.lessonId)) : null;
    if (!l) {
      l = { id: `L-${s.id}-${Date.now()}`, studentId: s.id, date: isToday(s) ? "Sat 5 Dec" : "This week", ts: Date.now(), teacherNotes: [], studentFeedback: null, suggestion: null, homework: null };
      bumpDev("teacherLogs");
    }
    l.teacherNotes = [...d.notes];
    const r = await callLessonAgent(s, l);
    l.suggestion = { ...r, ver: (l.suggestion?.ver || 0) + 1 };
    saveLesson(l);
    d.lessonId = l.id;
    rerender();
    document.getElementById("suggest")?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
}

/* ---------- Student journal (private) ---------- */
function viewJournal() {
  setChrome(myName());
  const entries = myJournal();
  renderStudent(`
    <div class="card fade-in">
      <h2>${ic("book")} Your practice journal</h2>
      <p class="muted">${ic("lock")} Just for you.${selfMode() ? "" : ` ${esc(TEACHER_NAME)} doesn't see these notes.`}</p>
      ${myMeter()}
      <div class="journal">
        ${entries.length ? "" : `<p class="side-empty">${esc(COPY.empty.studentReflections)}</p>`}
        ${entries.map((e) => `
          <div class="entry">
            <div class="ring mini" style="--p:${e.score * 10}" title="Thinking score ${e.score}/10"><div>${e.score}</div></div>
            <div class="entry-body">
              <div class="entry-meta"><strong>${esc(e.date)}</strong><span>${ic("clock")} ${fmtMinutes(e.minutes)}</span></div>
              <p>${esc(e.summary)}</p>
              ${e.why ? `<div class="entry-why">${ic("question")} ${esc(e.why)}</div>` : ""}
            </div>
          </div>`).join("")}
      </div>
      ${myBodyNotes().length ? `<div id="journalBody">${bodyNotesSection()}</div>` : ""}
      <div class="row"><button class="btn walnut" onclick="location.hash='#/student'">${esc(COPY.backHome)}</button></div>
    </div>`);
  const body = document.getElementById("journalBody");
  if (body) bindBodyNotes(body, () => (body.innerHTML = bodyNotesSection()));
}

/* ---------- Developer dashboard (aggregated only) ---------- */
function lineChart(values, labels, fmt) {
  const W = 460, H = 180, P = { l: 34, r: 24, t: 12, b: 26 };
  const max = Math.ceil(Math.max(...values) / 10) * 10 || 10;
  const x = (i) => P.l + (i / (values.length - 1)) * (W - P.l - P.r);
  const y = (v) => H - P.b - (v / max) * (H - P.t - P.b);
  const grid = [0, max / 2, max].map((g) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(g)}" y2="${y(g)}" class="grid"/><text x="${P.l - 8}" y="${y(g) + 4}" class="axis" text-anchor="end">${g}%</text>`).join("");
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const xl = labels.map((l, i) => (i % 2 === 0 || i === labels.length - 1) ? `<text x="${x(i)}" y="${H - 6}" class="axis" text-anchor="middle">${l}</text>` : "").join("");
  const hits = values.map((v, i) => `<g class="hit" data-tip="${esc(labels[i])}: ${fmt(v)}"><rect x="${x(i) - 14}" y="${P.t}" width="28" height="${H - P.t - P.b}" fill="transparent"/><line x1="${x(i)}" x2="${x(i)}" y1="${P.t}" y2="${H - P.b}" class="cross"/><circle cx="${x(i)}" cy="${y(v)}" r="5" class="dot"/></g>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${grid}${xl}<polyline points="${pts}" class="line"/><circle cx="${x(values.length - 1)}" cy="${y(values[values.length - 1])}" r="4.5" fill="#8a5a3b"/>${hits}</svg>`;
}

function barChart(items, unit = "reflections") {
  const W = 460, H = 180, P = { l: 30, r: 8, t: 12, b: 26 };
  const max = Math.ceil(Math.max(...items.map((d) => d.n)) / 10) * 10;
  const slot = (W - P.l - P.r) / items.length, bw = slot * 0.5;
  const y = (v) => H - P.b - (v / max) * (H - P.t - P.b);
  const grid = [0, max / 2, max].map((g) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(g)}" y2="${y(g)}" class="grid"/><text x="${P.l - 8}" y="${y(g) + 4}" class="axis" text-anchor="end">${g}</text>`).join("");
  const bars = items.map((d, i) => {
    const bx = P.l + i * slot + (slot - bw) / 2, top = y(d.n);
    return `<g class="hit" data-tip="${d.d}: ${d.n} ${unit}"><rect x="${P.l + i * slot}" y="${P.t}" width="${slot}" height="${H - P.t - P.b}" fill="transparent"/>
      <path d="M${bx},${H - P.b} V${top + 4} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${H - P.b} Z" class="bar-mark"/>
      <text x="${bx + bw / 2}" y="${H - 6}" class="axis" text-anchor="middle">${d.d}</text></g>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${grid}${bars}</svg>`;
}

function attachTooltips(root) {
  let tip = document.getElementById("tip");
  if (!tip) { tip = document.createElement("div"); tip.id = "tip"; tip.className = "tip"; tip.hidden = true; document.body.appendChild(tip); }
  root.querySelectorAll(".hit").forEach((g) => {
    g.addEventListener("mousemove", (e) => { tip.textContent = g.dataset.tip; tip.style.left = e.clientX + 14 + "px"; tip.style.top = e.clientY - 10 + "px"; tip.hidden = false; });
    g.addEventListener("mouseleave", () => (tip.hidden = true));
  });
}

async function viewDev() {
  setChrome("Developer");
  const D = DEV_SAMPLE, S = D.student, T = D.teacher, ev = store.get("devEvents", {});

  // Student usage: sample week + anything done in this demo session (counts only)
  const sessions = S.thisWeek.sessions + (ev.sessions || 0);
  const prompts = S.thisWeek.prompts + (ev.prompts || 0);
  const whyPrompts = S.thisWeek.whyPrompts + (ev.whyPrompts || 0);
  const understood = S.thisWeek.understood + (ev.understood || 0);
  const whyRatio = Math.round((whyPrompts / prompts) * 100);
  const perSession = (prompts / sessions).toFixed(1);
  const whySeries = [...S.whyRatioByWeek.slice(0, -1), whyRatio];
  const sessionSeries = D.weeks.map((w, i) => ({ d: w, n: i === D.weeks.length - 1 ? sessions : S.sessionsByWeek[i] }));
  const live = (ev.sessions || ev.prompts) ? `<span class="live-note">includes ${ev.prompts || 0} prompt${ev.prompts === 1 ? "" : "s"} from this demo</span>` : "";

  // Teacher usage
  const reminders = T.remindersByWeek.at(-1);
  const logs = T.logsByWeek.at(-1) + (ev.teacherLogs || 0);
  const logPct = Math.round((logs / T.lessonsThisWeek) * 100);
  const complaintsTotal = T.complaints.reduce((t, c) => t + c.count, 0);

  const g = {
    checked: D.guardrails.checked + (ev.prompts || 0),
    judgement: D.guardrails.judgementWords + (ev.judgementWords || 0),
    banned: D.guardrails.bannedWords + (ev.bannedWords || 0),
    suggestions: D.guardrails.suggestions + (ev.suggestions || 0),
  };
  const ok = (n) => n === 0;
  const delta = (now, prev) => now === prev ? `<span class="muted">=</span>` : now < prev ? `<span class="down" title="down from ${prev}">↓${prev - now}</span>` : `<span class="up" title="up from ${prev}">↑${now - prev}</span>`;

  $app.innerHTML = `
    <div class="card wide fade-in">
      <div class="result-head">
        <h2>Developer dashboard</h2>
        <span class="gemini-tag offline" id="geminiStatus">Checking Gemini…</span>
      </div>
      <div class="principle">We look at usage patterns, not children's words.</div>
      <div class="dev-meta"><span>${ic("users")} ${D.studios} studios · ${D.teachers} teachers · ${D.students} students</span><span>${ic("chart")} Counts, ratios and trends only</span><span>${ic("lock")} No student words or raw prompts</span><span class="muted">Sample data</span></div>

      <h3 class="dev-section">Student usage <span class="muted">· this week</span> ${live}</h3>
      <div class="tiles">
        <div class="tile"><span>${esc(COPY.dev.activeReflections.label)}</span><strong>${S.thisWeek.activeStudents}<small> / ${D.students}</small></strong><em>${esc(COPY.dev.activeReflections.desc)}</em></div>
        <div class="tile"><span>Prompts per session</span><strong>${perSession}</strong><em>${prompts} prompts across ${sessions} sessions</em></div>
        <div class="tile highlight"><span>${esc(COPY.dev.whyRatio.label)}</span><strong>${whyRatio}%</strong><em>${esc(COPY.dev.whyRatio.desc)} · ${whyPrompts} ÷ ${prompts}</em></div>
        <div class="tile"><span>${esc(COPY.dev.okCount.label)}</span><strong>${understood}</strong><em>${esc(COPY.dev.okCount.desc)}</em></div>
      </div>
      <div class="charts">
        <div class="panel">
          <h3>${esc(COPY.dev.whyRatio.label)}, this semester</h3>
          <p class="muted small">Why prompts ÷ total prompts</p>
          ${lineChart(whySeries, D.weeks, (v) => v + "%")}
        </div>
        <div class="panel">
          <h3>Sessions per week</h3>
          
          ${barChart(sessionSeries, "sessions")}
        </div>
      </div>

      <h3 class="dev-section">Teacher usage <span class="muted">· this week</span></h3>
      <div class="tiles three">
        <div class="tile"><span>Lesson reminders sent</span><strong>${reminders}</strong><em>${T.remindersOpenedPct}% opened</em></div>
        <div class="tile"><span>Post-lesson teaching logs</span><strong>${logs}</strong><em>written for ${logPct}% of ${T.lessonsThisWeek} lessons</em></div>
        <div class="tile"><span>UX complaints flagged</span><strong>${complaintsTotal}</strong><em>next developer review ${esc(T.nextReview)}</em></div>
      </div>
      <div class="charts">
        <div class="panel">
          <h3>Post-lesson teaching logs per week</h3>
          
          ${barChart(D.weeks.map((w, i) => ({ d: w, n: T.logsByWeek[i] })), "logs")}
        </div>
        <div class="panel">
          <h3>UX complaints for review</h3>
          <p class="muted small">${ic("flag")} All flagged for review ${esc(T.reviewCadence)} · next ${esc(T.nextReview)}</p>
          <div class="hbars">${T.complaints.map((c) => `<div class="hrow hit" data-tip="${esc(c.category)}: ${c.count} (previous period ${c.prev})"><span class="hlabel">${esc(c.category)}</span><div class="htrack"><i style="width:${(c.count / Math.max(...T.complaints.map((x) => Math.max(x.count, x.prev)))) * 100}%"></i></div><strong>${c.count}</strong>${delta(c.count, c.prev)}</div>`).join("")}</div>
        </div>
      </div>

      <h3 class="dev-section">Safety and calibration</h3>
      <div class="charts">
        <div class="panel">
          <h3>Guardrail checks</h3>
          <p class="muted small">${ic("shield")} Every AI reply is scanned</p>
          <ul class="checks">
            <li><span class="ok">✓</span>Replies checked<strong>${g.checked}</strong></li>
            <li><span class="${ok(g.judgement) ? "ok" : "warn"}">${ok(g.judgement) ? "✓" : "!"}</span>Pitch / rhythm judgements<strong>${g.judgement}</strong></li>
            <li><span class="${ok(g.banned) ? "ok" : "warn"}">${ok(g.banned) ? "✓" : "!"}</span>Banned words (failed, overdue, streak…)<strong>${g.banned}</strong></li>
            <li><span class="ok">✓</span>Rest &amp; wellbeing suggestions given<strong>${g.suggestions}</strong></li>
          </ul>
        </div>
        <div class="panel">
          <h3>Thinking score by age group</h3>
          <p class="muted small">Similar bars = age calibration working</p>
          ${svgBars(D.byAge.map((a) => ({ label: a.group, value: a.avgScore, tip: `Ages ${a.group}: average ${a.avgScore} · ${a.students} students` })), { values: (v) => v.toFixed(1), W: 460, H: 180 })}
        </div>
      </div>
    </div>`;
  attachTooltips($app);

  const setStatus = (s) => {
    const el = document.getElementById("geminiStatus");
    if (!el) return;
    if (s?.gemini) { el.className = "gemini-tag"; el.innerHTML = `${ICONS.spark} Gemini connected · ${esc(s.model)}`; }
    else el.textContent = "Gemini not connected · offline demo replies";
  };
  try { setStatus(await (await fetch("/api/status")).json()); } catch { setStatus(null); }
}

/* =====================================================================
 *  AUTO DEMO
 *  Drives the real UI: types into the real text box, clicks the real
 *  "I'm done talking" button (→ callReflectionAgent), works through
 *  the question cards with the real buttons, then opens the teacher
 *  dashboard. Stop at any time with the Stop button or Esc.
 * ===================================================================== */
const demo = { running: false, stop: false };
class DemoStopped extends Error {}
const DEMO_STEPS = 11;
const READ_MS = 3500; // how long each screen stays for viewers (before DEMO_PACE)
// Slows every pause in the auto demo. 1 = quick run-through; 2 ≈ 2½ minutes, good for a recorded video.
const DEMO_PACE = Math.min(3, Math.max(0.4, Number(new URLSearchParams(location.search).get("pace")) || 1.3)); // add ?pace=0.5 to the URL for a shorter live-pitch run

function demoSleep(ms, paced = true) {
  if (paced) ms *= DEMO_PACE;
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const tick = () => {
      if (demo.stop) return reject(new DemoStopped());
      const left = ms - (Date.now() - t0);
      if (left <= 0) return resolve();
      setTimeout(tick, Math.min(100, left));
    };
    tick();
  });
}

/* Types text into a box at a steady rate (time-based, so it keeps pace even if timers are slowed) */
async function demoType(box, text, charsPerSecond) {
  const t0 = Date.now();
  let n = 0;
  while (n < text.length) {
    n = Math.min(text.length, Math.floor(((Date.now() - t0) / 1000) * charsPerSecond) + 1);
    box.value = text.slice(0, n);
    box.scrollTop = box.scrollHeight;
    await demoSleep(30, false);
  }
}

async function demoWaitFor(selector, timeout = 45000) {
  const t0 = Date.now();
  while (!document.querySelector(selector)) {
    if (demo.stop) throw new DemoStopped();
    if (Date.now() - t0 > timeout) throw new Error("the page took too long to respond");
    await new Promise((r) => setTimeout(r, 100));
  }
  return document.querySelector(selector);
}

function demoFocus(target) {
  document.querySelectorAll(".demo-focus").forEach((e) => e.classList.remove("demo-focus"));
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (!el) return null;
  el.classList.add("demo-focus");
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  return el;
}

function demoBar(step, text, finished = false) {
  let bar = document.getElementById("demoBar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "demoBar";
    bar.className = "demo-bar";
    document.body.appendChild(bar);
  }
  bar.hidden = false;
  bar.innerHTML = `
    <span class="demo-dot ${finished ? "done" : ""}"></span>
    <span class="demo-step">${step ? `Step ${step} of ${DEMO_STEPS}` : "Auto demo"}</span>
    <span class="demo-text">${esc(text)}</span>
    <button class="demo-stop" id="demoStop">${finished ? "Close" : "Stop demo"}</button>`;
  document.getElementById("demoStop").onclick = stopAutoDemo;
}

function stopAutoDemo() {
  demo.stop = true;
  const bar = document.getElementById("demoBar");
  if (bar) bar.hidden = true;
  demoFocus(null);
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.getElementById("demoBar") && !document.getElementById("demoBar").hidden) stopAutoDemo(); });

async function demoClickCard(i, act) {
  const btn = document.querySelector(`#qcard-${i} [data-act="${act}"]`);
  if (!btn) return;
  demoFocus(btn);
  await demoSleep(900);
  btn.click();
  await demoSleep(200);
  demoFocus(`#qcard-${i}`);
}

async function runAutoDemo() {
  if (demo.running) return;
  demo.running = true;
  demo.stop = false;
  const sample = STUDENT_SAMPLES[0]; // sore wrist + two questions: shows every part of the result
  try {
    // Start from a clean demo state so every recording looks the same
    DEMO_KEYS.forEach((k) => localStorage.removeItem("notice." + k));
    store.set("profile", { mode: "teacher", id: DEMO_STUDENT.id, name: DEMO_STUDENT.name, age: DEMO_STUDENT.age });
    progressView = "week";
    Object.assign(teacher, { sel: null, mode: "dash", sidebar: true, query: "", progressView: "week", drafts: {} });

    // 1 — open today's practice chat
    demoBar(1, `Mei, 9 · just finished ${sample.minutes} minutes of practice`);
    location.hash = "#/reflect";
    const ta = await demoWaitFor("#refText");
    demoFocus("#thread");
    await demoSleep(1500);

    // 2 — a conversation, a bit at a time (each message gets a short reply, no score)
    demoBar(2, "She chats about it, a bit at a time");
    demoFocus("#composer");
    for (const [k, m] of sample.messages.entries()) {
      if (k === 1) demoBar(2, "“45 min” became her practice time, no maths needed");
      if (k === 2) demoBar(2, "A “why” is saved for later, not answered for her");
      if (k === 3) demoBar(2, "Sore wrist: a body-kindness reply right away");
      await demoType(ta, m, 45);
      await demoSleep(400);
      const replies = document.querySelectorAll("#thread .msg.ai").length;
      document.getElementById("send").click();
      for (let w = 0; w < 300 && (document.getElementById("typing") || document.querySelectorAll("#thread .msg.ai").length <= replies); w++) await demoSleep(100, false);
      await demoSleep(k === 3 ? 2600 : 1300);
    }

    // 3 — "I'm done" → the whole day is organised and scored (callReflectionAgent)
    demoBar(3, "“I'm done with today's reflection” locks the day in");
    await demoType(ta, "I'm done with today's reflection", 40);
    await demoSleep(700);
    document.getElementById("send").click();
    await demoWaitFor(".result-grid .ring");
    demoBar(3, "Gemini organises the whole day and scores it, once");
    await demoSleep(600);
    demoFocus(document.querySelector(".summary")?.closest(".section"));
    await demoSleep(READ_MS);
    demoFocus(".score-wrap");
    await demoSleep(READ_MS);

    // 4 — warm reply + body-kindness card
    demoBar(4, "A warm reply + a body-kindness card");
    demoFocus(".reply-wrap");
    await demoSleep(READ_MS);
    if (demoFocus("#fixCard")) {
      await demoSleep(READ_MS);
      const ok = document.getElementById("fixOk");
      if (ok) {
        demoBar(4, `She taps “${COPY.ok}”`);
        demoFocus(ok); await demoSleep(900); ok.click(); await demoSleep(200);
        demoFocus("#fixCard"); await demoSleep(2000);
      }
    }

    // 5 — questions: a starting point, then "bring it to my lesson?"
    const cards = document.querySelectorAll(".qcard");
    if (cards.length) {
      demoBar(5, "A starting point only. The rest is for her teacher");
      demoFocus("#qcard-0");
      await demoSleep(READ_MS + 500);
      if (document.querySelector('#qcard-0 [data-act="ok"]')) {
        demoBar(5, `She taps “${COPY.ok}”`);
        await demoClickCard(0, "ok");
        await demoSleep(1800);
      }
      demoBar(5, `“${COPY.bringQuestion}”`);
      await demoClickCard(0, "bring");
      await demoSleep(2500);
    }
    if (cards.length > 1) {
      demoBar(5, `Her other question: “${COPY.keepPrivate}”`);
      demoFocus("#qcard-1");
      await demoSleep(READ_MS);
      await demoClickCard(1, "keep");
      await demoSleep(2200);
    }
    if (cards.length) {
      demoBar(5, "Her chosen question waits in the sidebar");
      demoFocus("#myQuestions");
      await demoSleep(READ_MS);
    }
    demoFocus("#done");
    await demoSleep(800);
    document.getElementById("done").click();
    await demoSleep(1500);

    // 6 — My progress: weekly, monthly, yearly
    demoBar(6, "My progress: this week");
    await demoWaitFor("#progress");
    demoFocus("#progress");
    await demoSleep(READ_MS);
    for (const [view, text] of [["month", "Monthly: the past four weeks"], ["year", "Yearly: how her noticing has grown"]]) {
      demoBar(6, text);
      document.querySelector(`#progress [data-view="${view}"]`)?.click();
      demoFocus("#progress");
      await demoSleep(READ_MS * 0.7);
    }

    // 7 — teacher: studio overview, then Mei's dashboard from the sidebar
    demoBar(7, `${TEACHER_NAME}'s studio: every student at a glance`);
    location.hash = "#/teacher";
    await demoWaitFor(".studio");
    demoFocus(".studio");
    await demoSleep(READ_MS);
    demoBar(7, "She picks Mei from the sidebar");
    demoFocus('#tSide [data-student="mei"]');
    await demoSleep(1200);
    document.querySelector('#tSide [data-student="mei"]').click();
    await demoWaitFor("#tQuestions");
    demoBar(7, "45 min today: Mei is past 3 h, and here's the question she's bringing");
    demoFocus("#tQuestions");
    await demoSleep(READ_MS);
    // 8 — lesson mode: she talks through her notes → Gemini drafts homework (not sent yet)
    demoBar(8, "After the lesson, Ms. Tan talks through her notes and homework ideas");
    document.querySelector('[data-mode="lesson"]').click();
    const tta = await demoWaitFor("#tText");
    demoFocus("#tBox");
    await demoType(tta, DEMO_TEACHER_NOTE, 110);
    tta.value = DEMO_TEACHER_NOTE;
    await demoSleep(600);
    document.getElementById("tSend").click();
    await demoSleep(900);
    demoBar(8, "Gemini drafts aims + small steps. Nothing is sent to Mei yet");
    demoFocus("#organise");
    await demoSleep(700);
    document.getElementById("organise").click();
    await demoWaitFor("#suggest");
    await demoSleep(600);
    demoFocus("#suggest .hw-cols");
    await demoSleep(READ_MS);

    // 9 — Mei says how the lesson felt
    demoBar(9, "Mei tells Ms. Tan how the lesson felt");
    location.hash = "#/student";
    await demoWaitFor("#afterLesson");
    demoFocus("#homework");
    await demoSleep(2000);
    document.getElementById("afterLesson").click();
    const fta = await demoWaitFor("#fbText");
    demoFocus("#afterCard");
    await demoType(fta, DEMO_STUDENT_FEEDBACK, 60);
    fta.value = DEMO_STUDENT_FEEDBACK;
    await demoSleep(700);
    document.getElementById("fbSend").click();
    await demoWaitFor("#sentHome", 60000);
    demoFocus(".sent-card");
    await demoSleep(1800);

    // 10 — Gemini merges both sides; Ms. Tan checks and assigns
    demoBar(10, "Gemini merges both sides. Ms. Tan sees how Mei feels, then assigns");
    Object.assign(teacher, { sel: "mei", mode: "dash" });
    location.hash = "#/teacher/mei";
    await demoWaitFor("#tFeedback");
    demoFocus("#tFeedback");
    await demoSleep(READ_MS);
    demoFocus("#suggest .hw-cols");
    await demoSleep(READ_MS);
    demoBar(10, "She makes a small change, then assigns it");
    const lastStep = [...document.querySelectorAll('#suggest [data-kind="step"] li .hw-x')].at(-1);
    if (lastStep) { demoFocus(lastStep.closest("li")); await demoSleep(1200); lastStep.click(); await demoSleep(1400); }
    demoFocus("#assign");
    await demoSleep(900);
    document.getElementById("assign").click();
    await demoSleep(1200);

    // 11 — Mei sees her homework
    demoBar(11, "Mei sees her homework, shaped by both of them");
    location.hash = "#/student";
    await demoWaitFor("#homework .aims");
    demoFocus("#homework");
    await demoSleep(READ_MS + 1000);

    demoFocus(null);
    demoBar(null, "Demo finished. You're back in control.", true);
  } catch (err) {
    demoFocus(null);
    if (!(err instanceof DemoStopped)) {
      console.error("Auto demo stopped:", err);
      demoBar(null, `Demo stopped: ${err.message}`, true);
    }
  } finally {
    demo.running = false;
  }
}

/* ---------- Router ---------- */
const routes = {
  "#/login": viewLogin, "#/student": viewStudentHome, "#/reflect": viewReflect, "#/journal": viewJournal,
  "#/result": viewResult, "#/body": viewBody, "#/teacher": viewTeacher, "#/dev": viewDev, "#/after-lesson": viewAfterLesson,
  "#/welcome": viewOnboarding, "#/about-me": viewAboutMe,
};
function route() {
  stopRecognition();
  // first visit: ask "Do you have a piano teacher?" before the role screen
  if (!getProfile() && !onboardSkipped && ["", "#", "#/", "#/login", "#/student"].includes(location.hash)) {
    if (location.hash !== "#/welcome") history.replaceState(null, "", "#/welcome");
    return viewOnboarding();
  }
  const m = location.hash.match(/^#\/teacher\/([\w-]+)$/); // direct link to one student's dashboard
  if (m) { teacher.sel = m[1]; teacher.mode = "dash"; return viewTeacher(); }
  (routes[location.hash] || viewLogin)();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();

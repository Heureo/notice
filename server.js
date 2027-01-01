/* =====================================================================
 *  Notice — tiny server (no dependencies, Node 18+)
 *  - Serves the static app from ./public
 *  - POST /api/reflect → calls Gemini with the key from GEMINI_API_KEY
 *    (never hardcoded, never sent to the browser)
 *  - With no key, /api/reflect returns 503 and the app shows its
 *    offline demo reply instead.
 * ===================================================================== */
const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

/* Load .env for local runs (no dependency). Real environment variables win,
   so Cloud Run's secret is used in production; .env is never uploaded. */
(function loadDotEnv() {
  const file = path.join(__dirname, ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, "$2");
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
})();

const { RAG_ADDENDUM, SELF_STUDY_REFLECT_ADDENDUM, SELF_STUDY_CHAT_ADDENDUM, REFLECTION_AGENT_PROMPT, APP_ADDENDUM, CHAT_COMPANION_PROMPT, LESSON_AGENT_PROMPT, PROFILE_AGENT_PROMPT, GEMINI_MODEL } = require("./agent-prompt");
const rag = require("./rag");

const PORT = process.env.PORT || 8080;
const PUBLIC_DIR = path.join(__dirname, "public");
const MAX_TEXT = 4000; // characters of reflection accepted per request

/* Deliverable 1 output schema (+ partial_answers from the app addendum) */
const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    clean_summary:       { type: "STRING" },
    own_thinking_check:  { type: "STRING", enum: ["genuine", "echoed", "minimal"] },
    thinking_score:      { type: "INTEGER" },
    score_reason:        { type: "STRING" },
    warm_reply:          { type: "STRING" },
    temporary_fix:       { type: "STRING", nullable: true },
    has_why_question:    { type: "BOOLEAN" },
    shareable_questions: { type: "ARRAY", items: { type: "STRING" } },
    partial_answers:     { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["clean_summary", "own_thinking_check", "thinking_score", "score_reason", "warm_reply", "temporary_fix", "has_why_question", "shareable_questions"],
  propertyOrdering: ["clean_summary", "own_thinking_check", "thinking_score", "score_reason", "warm_reply", "temporary_fix", "has_why_question", "shareable_questions", "partial_answers"],
};

/* Lesson agent output: lesson notes + suggested homework (teacher reviews before assigning) */
const LESSON_SCHEMA = {
  type: "OBJECT",
  properties: {
    lesson: {
      type: "OBJECT",
      properties: { taught: { type: "STRING" }, working_on: { type: "STRING" }, next_lesson: { type: "STRING" }, teacher_feeling: { type: "STRING" } },
      required: ["taught", "working_on", "next_lesson", "teacher_feeling"],
      propertyOrdering: ["taught", "working_on", "next_lesson", "teacher_feeling"],
    },
    student_voice: { type: "STRING" },
    aims: { type: "ARRAY", items: { type: "STRING" } },
    small_steps: { type: "ARRAY", items: { type: "OBJECT", properties: { step: { type: "STRING" }, minutes: { type: "INTEGER" } }, required: ["step", "minutes"] } },
    note_for_teacher: { type: "STRING" },
  },
  required: ["lesson", "student_voice", "aims", "small_steps", "note_for_teacher"],
  propertyOrdering: ["lesson", "student_voice", "aims", "small_steps", "note_for_teacher"],
};

async function callGemini(systemText, userMessage, schema) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY.trim() },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemText }] },
      contents: [{ role: "user", parts: [{ text: userMessage }] }],
      generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseSchema: schema },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return JSON.parse(data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "");
}

/* Chat companion: one short reply per message (no scoring) */
const CHAT_SCHEMA = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING" },
    body_kindness: { type: "STRING", nullable: true },
    practice_time: { type: "OBJECT", properties: { kind: { type: "STRING", enum: ["none", "add", "total", "unclear"] }, minutes: { type: "INTEGER" } }, required: ["kind", "minutes"] },
    wants_to_wrap_up: { type: "BOOLEAN" },
  },
  required: ["reply", "body_kindness", "practice_time", "wants_to_wrap_up"],
  propertyOrdering: ["reply", "body_kindness", "practice_time", "wants_to_wrap_up"],
};
async function chatReply(b) {
  const history = (Array.isArray(b.history) ? b.history : []).slice(-12)
    .map((m) => ({ from: m?.from === "companion" ? "companion" : "student", text: clip(m?.text, 600) }));
  const soFar = Number.isFinite(Number(b.minutesSoFar)) && b.minutesSoFar !== null ? Number(b.minutesSoFar) : null;
  const msg = JSON.stringify({ student_age: Number(b.age) || 10, earlier_messages: history, new_message: clip(b.message, 1500), practice_minutes_so_far: soFar });
  return callGemini(CHAT_COMPANION_PROMPT + (b.self === true ? SELF_STUDY_CHAT_ADDENDUM : ""), msg, CHAT_SCHEMA);
}

const clip = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
async function collateLesson(b) {
  const msg = JSON.stringify({
    student_name: clip(b.name, 40), student_age: Number(b.age) || 10, level: clip(b.level, 40), piece: clip(b.piece, 80),
    teacher_notes: clip(b.teacherNotes, MAX_TEXT), student_feedback: clip(b.studentFeedback, 2000),
    questions_brought: (Array.isArray(b.questions) ? b.questions : []).slice(0, 5).map((q) => clip(q, 300)),
    practice_minutes_this_week: Number(b.minutes) || 0, practice_minimum_minutes: Number(b.minimum) || 180,
    previous_aims: (Array.isArray(b.previousAims) ? b.previousAims : []).slice(0, 3).map((a) => clip(a, 120)),
  });
  return callGemini(LESSON_AGENT_PROMPT, msg, LESSON_SCHEMA);
}

const PROFILE_SCHEMA = {
  type: "object",
  properties: {
    age_tag: { type: "string" }, level_tag: { type: "string" }, goal_tag: { type: "string" }, likes_tag: { type: "string" },
    weekly_minutes: { type: "integer" }, practice_tag: { type: "string" },
    style_tags: { type: "array", items: { type: "string" } },
    summary: { type: "string" }, note_for_teacher: { type: "string" },
  },
  required: ["age_tag", "level_tag", "goal_tag", "likes_tag", "weekly_minutes", "practice_tag", "style_tags", "summary", "note_for_teacher"],
  propertyOrdering: ["age_tag", "level_tag", "goal_tag", "likes_tag", "weekly_minutes", "practice_tag", "style_tags", "summary", "note_for_teacher"],
};
async function buildProfile(b) {
  const msg = JSON.stringify({
    mode: b.mode === "self" ? "self" : "teacher", name: clip(b.name, 40), age: Number(b.age) || 10, level: clip(b.level, 20),
    goal: clip(b.goal, 120), likes: clip(b.likes, 120), weekly_practice_text: clip(b.weekly, 160),
    teaching_styles: (Array.isArray(b.styles) ? b.styles : []).slice(0, 4).map((x) => clip(x, 30)),
  });
  return callGemini(PROFILE_AGENT_PROMPT, msg, PROFILE_SCHEMA);
}

async function reflectWithGemini({ text, age, self = false }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
  // RAG: find related piano-practice notes; [] means "carry on exactly as before"
  const notes = await rag.retrieve(text);
  const userMessage = JSON.stringify({
    student_age: Number(age) || 10, voice_transcript: text,
    ...(notes.length ? { reference_notes: notes.map((n) => ({ title: n.title, text: n.text })) } : {}),
  });
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY.trim() },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: REFLECTION_AGENT_PROMPT + APP_ADDENDUM + (self ? SELF_STUDY_REFLECT_ADDENDUM : "") + (notes.length ? RAG_ADDENDUM : "") }] },
      contents: [{ role: "user", parts: [{ text: userMessage }] }],
      generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseSchema: RESPONSE_SCHEMA },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const out = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
  // grounded_on: passage ids only (never student text), so the app and tests can see what was used
  return { ...JSON.parse(out), grounded_on: notes.map((n) => n.id) };
}

const zipped = new Map();
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (c) => { body += c; if (body.length > 20000) { reject(new Error("too large")); req.destroy(); } });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/api/status") {
    return sendJson(res, 200, { gemini: Boolean(process.env.GEMINI_API_KEY?.trim()), model: GEMINI_MODEL, rag: rag.enabled() ? { passages: rag.passages.length, top_k: rag.TOP_K, min_score: rag.MIN_SCORE } : false });
  }

  if (url.pathname === "/api/reflect" && req.method === "POST") {
    if (!process.env.GEMINI_API_KEY?.trim()) return sendJson(res, 503, { error: "GEMINI_API_KEY not set" });
    try {
      const { text, name, age, self } = JSON.parse(await readBody(req));
      if (!text || typeof text !== "string") return sendJson(res, 400, { error: "text required" });
      return sendJson(res, 200, await reflectWithGemini({ text: text.slice(0, MAX_TEXT), name, age, self: self === true }));
    } catch (err) {
      console.error("reflect failed:", err.message);
      return sendJson(res, 502, { error: "reflection failed" });
    }
  }

  if (url.pathname === "/api/chat" && req.method === "POST") {
    if (!process.env.GEMINI_API_KEY?.trim()) return sendJson(res, 503, { error: "GEMINI_API_KEY not set" });
    try {
      const body = JSON.parse(await readBody(req));
      if (!body.message || typeof body.message !== "string") return sendJson(res, 400, { error: "message required" });
      return sendJson(res, 200, await chatReply(body));
    } catch (err) {
      console.error("chat failed:", err.message);
      return sendJson(res, 502, { error: "chat failed" });
    }
  }

  if (url.pathname === "/api/collate" && req.method === "POST") {
    if (!process.env.GEMINI_API_KEY?.trim()) return sendJson(res, 503, { error: "GEMINI_API_KEY not set" });
    try {
      const body = JSON.parse(await readBody(req));
      if (!body.teacherNotes || typeof body.teacherNotes !== "string") return sendJson(res, 400, { error: "teacherNotes required" });
      return sendJson(res, 200, await collateLesson(body));
    } catch (err) {
      console.error("collate failed:", err.message);
      return sendJson(res, 502, { error: "collate failed" });
    }
  }

  if (url.pathname === "/api/profile" && req.method === "POST") {
    if (!process.env.GEMINI_API_KEY?.trim()) return sendJson(res, 503, { error: "GEMINI_API_KEY not set" });
    try {
      return sendJson(res, 200, await buildProfile(JSON.parse(await readBody(req))));
    } catch (err) {
      console.error("profile failed:", err.message);
      return sendJson(res, 502, { error: "profile failed" });
    }
  }

  if (req.method !== "GET" && req.method !== "HEAD") return sendJson(res, 405, { error: "method not allowed" });

  // Static files from ./public only
  const rel = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return sendJson(res, 403, { error: "forbidden" });
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    const ext = path.extname(file), type = TYPES[ext] || "application/octet-stream";
    // the 3D models and Three.js are large: send them compressed, and keep the result for next time
    if ([".js", ".css", ".bin"].includes(ext) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
      const old = zipped.get(file);
      const send = (z) => { res.writeHead(200, { "Content-Type": type, "Content-Encoding": "gzip", Vary: "Accept-Encoding" }); res.end(z); };
      if (old?.from.equals(buf)) return send(old.z);
      return zlib.gzip(buf, (bad, z) => {
        if (bad) { res.writeHead(200, { "Content-Type": type }); return res.end(buf); }
        zipped.set(file, { from: buf, z }); send(z);
      });
    }
    res.writeHead(200, { "Content-Type": type });
    res.end(buf);
  });
});

if (require.main === module) server.listen(PORT, () => {
  console.log(`Notice running on http://localhost:${PORT}`);
  console.log(process.env.GEMINI_API_KEY ? `Gemini: on (${GEMINI_MODEL})` : "Gemini: off — no GEMINI_API_KEY, using offline demo replies");
});

module.exports = { reflectWithGemini, chatReply, collateLesson, buildProfile, RESPONSE_SCHEMA, LESSON_SCHEMA, PROFILE_SCHEMA };

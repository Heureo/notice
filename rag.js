/**
 * Notice — mini RAG over a small piano-pedagogy knowledge base.
 *
 *   kb/pedagogy.json             curated passages (id, title, text) — no student data
 *   kb/pedagogy.embeddings.json  cached Gemini embeddings of those passages
 *
 * retrieve(text) embeds the student's reflection, compares it with every
 * passage (cosine similarity, plain JS, no dependencies) and returns the
 * closest few above a threshold. Anything that goes wrong — no key, embedding
 * error, timeout, nothing similar enough — returns [] so the caller keeps the
 * original direct-call behaviour.
 *
 * Privacy: student text is only sent to the Gemini embedding endpoint for the
 * query; it is never stored or logged. Logs show passage ids and scores only.
 *
 * Settings (env): RAG=off to disable · GEMINI_EMBED_MODEL · RAG_TOP_K · RAG_MIN_SCORE
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const KB_FILE = path.join(__dirname, "kb", "pedagogy.json");
const CACHE_FILE = path.join(__dirname, "kb", "pedagogy.embeddings.json");
const EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";
const DIM = 768;
const TOP_K = Number(process.env.RAG_TOP_K) || 3;
const MIN_SCORE = Number(process.env.RAG_MIN_SCORE) || 0.62;
const QUERY_TIMEOUT_MS = 4000;
const API = "https://generativelanguage.googleapis.com/v1beta/models";

const enabled = () => process.env.RAG !== "off" && Boolean(process.env.GEMINI_API_KEY?.trim());

const passages = JSON.parse(fs.readFileSync(KB_FILE, "utf8"));
const kbHash = crypto.createHash("sha256").update(EMBED_MODEL + DIM + JSON.stringify(passages)).digest("hex").slice(0, 16);

function normalise(v) {
  const n = Math.sqrt(v.reduce((t, x) => t + x * x, 0)) || 1;
  return v.map((x) => x / n);
}
const dot = (a, b) => a.reduce((t, x, i) => t + x * b[i], 0);

async function geminiPost(method, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API}/${EMBED_MODEL}:${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY.trim() },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`embed ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- the passage index: from cache, or embedded once and cached ---------- */
let index = null; // [{ id, title, text, vec }]
let building = null;
let lastFailure = 0;

function loadCache() {
  try {
    const c = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8"));
    if (c.hash !== kbHash) return null;
    return passages.map((p) => ({ ...p, vec: c.vectors[p.id] })).filter((p) => Array.isArray(p.vec));
  } catch {
    return null;
  }
}

async function buildIndex() {
  const data = await geminiPost("batchEmbedContents", {
    requests: passages.map((p) => ({
      model: `models/${EMBED_MODEL}`,
      content: { parts: [{ text: p.text }] },
      taskType: "RETRIEVAL_DOCUMENT",
      title: p.title,
      outputDimensionality: DIM,
    })),
  }, 30000);
  const built = passages.map((p, i) => ({ ...p, vec: normalise(data.embeddings[i].values) }));
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify({ model: EMBED_MODEL, dim: DIM, hash: kbHash, vectors: Object.fromEntries(built.map((p) => [p.id, p.vec.map((x) => +x.toFixed(6))])) }));
  } catch { /* read-only filesystem (e.g. Cloud Run): keep it in memory */ }
  return built;
}

async function ensureIndex() {
  if (index) return index;
  const cached = loadCache();
  if (cached && cached.length === passages.length) return (index = cached);
  if (Date.now() - lastFailure < 60000) return null; // don't hammer the API after a failure
  building ??= buildIndex()
    .then((built) => (index = built))
    .catch((err) => { lastFailure = Date.now(); console.error("RAG index failed:", err.message); return null; })
    .finally(() => { building = null; });
  return building;
}

/* ---------- retrieval ---------- */
async function retrieve(text, { k = TOP_K, minScore = MIN_SCORE } = {}) {
  if (!enabled() || typeof text !== "string" || !text.trim()) return [];
  try {
    const idx = await ensureIndex();
    if (!idx) return [];
    const data = await geminiPost("embedContent", {
      model: `models/${EMBED_MODEL}`,
      content: { parts: [{ text: text.slice(0, 2000) }] },
      taskType: "RETRIEVAL_QUERY",
      outputDimensionality: DIM,
    }, QUERY_TIMEOUT_MS);
    const q = normalise(data.embedding.values);
    const hits = idx
      .map((p) => ({ id: p.id, title: p.title, text: p.text, score: dot(q, p.vec) }))
      .filter((h) => h.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
    console.log("RAG:", hits.length ? hits.map((h) => `${h.id} ${h.score.toFixed(2)}`).join(", ") : "no passage above threshold");
    return hits;
  } catch (err) {
    console.error("RAG retrieve skipped:", err.name === "AbortError" ? "timeout" : err.message);
    return [];
  }
}

module.exports = { retrieve, ensureIndex, passages, enabled, MIN_SCORE, TOP_K };

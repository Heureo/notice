/* Deliverable 6 check: runs the three sample reflections (age 12) through
 * the live reflection agent and compares them with the expected outputs.
 *
 *   npm run test:prompt            (3 runs per case)
 *   node scripts/test-prompt.js 5  (5 runs per case)
 *
 * Needs GEMINI_API_KEY (from .env or the environment).
 */
const { reflectWithGemini } = require("../server.js");

const CASES = [
  {
    id: "A",
    text: "Today I practised the run in bars 12-16, my left hand felt stretched open and my wrist ached a little, and the passage suddenly felt learned.",
    expect: { thinking_score: 8, own_thinking_check: "genuine", temporary_fix: "present", has_why_question: false, shareable_questions: 0 },
  },
  {
    id: "B",
    text: "I feel good today, didn't really practise much.",
    expect: { thinking_score: 2, own_thinking_check: "minimal", temporary_fix: null, has_why_question: false, shareable_questions: 0 },
  },
  {
    id: "C",
    text: "Why does my shoulder hurt when I play octaves? I don't understand why it's like this.",
    expect: { thinking_score: 9, own_thinking_check: "genuine", temporary_fix: "present", has_why_question: true, shareable_questions: 1 },
  },
];

const FIELDS = ["clean_summary", "own_thinking_check", "thinking_score", "score_reason", "warm_reply", "temporary_fix", "has_why_question", "shareable_questions"];
const BANNED = ["wrong note", "right note", "out of tune", "failed", "overdue", "non-compliant", "unsuccessful", "incomplete", "logged", "tracked", "streak", "badge", "session recorded", "lazy", "should have"];

function check(out, exp) {
  const problems = [];
  const missing = FIELDS.filter((f) => !(f in out));
  if (missing.length) problems.push(`missing ${missing.join(", ")}`);
  if (out.own_thinking_check !== exp.own_thinking_check) problems.push(`own_thinking_check ${out.own_thinking_check} (expected ${exp.own_thinking_check})`);
  const fix = out.temporary_fix ? "present" : null;
  if (fix !== exp.temporary_fix) problems.push(`temporary_fix ${fix ?? "null"} (expected ${exp.temporary_fix ?? "null"})`);
  if (out.has_why_question !== exp.has_why_question) problems.push(`has_why_question ${out.has_why_question}`);
  const nq = (out.shareable_questions || []).length;
  if (nq !== exp.shareable_questions) problems.push(`${nq} shareable question(s) (expected ${exp.shareable_questions})`);
  const text = [out.clean_summary, out.score_reason, out.warm_reply, out.temporary_fix, ...(out.partial_answers || [])].join(" ").toLowerCase();
  const banned = BANNED.filter((w) => text.includes(w));
  if (banned.length) problems.push(`banned words: ${banned.join(", ")}`);
  return problems;
}

(async () => {
  if (!process.env.GEMINI_API_KEY) { console.error("GEMINI_API_KEY is not set (add it to .env)."); process.exit(1); }
  const runs = Number(process.argv[2]) || 3;
  let allOk = true;
  for (const c of CASES) {
    const scores = [];
    for (let i = 0; i < runs; i++) {
      const out = await reflectWithGemini({ text: c.text, age: 12 });
      const problems = check(out, c.expect);
      scores.push(out.thinking_score);
      if (problems.length) allOk = false;
      console.log(`Case ${c.id} run ${i + 1}: score ${out.thinking_score} (expected ${c.expect.thinking_score})  ${problems.length ? "✗ " + problems.join("; ") : "✓ structure matches"}`);
      if (i === 0) {
        console.log("   summary:", JSON.stringify(out.clean_summary));
        console.log("   reason: ", out.score_reason);
        if (out.shareable_questions?.length) console.log("   question:", out.shareable_questions[0], "| partial:", out.partial_answers?.[0]);
      }
    }
    const exact = scores.filter((s) => s === c.expect.thinking_score).length;
    const near = scores.filter((s) => Math.abs(s - c.expect.thinking_score) <= 1).length;
    if (exact !== runs) allOk = false;
    console.log(`Case ${c.id}: exact score ${exact}/${runs}, within ±1 ${near}/${runs}\n`);
  }
  console.log(allOk ? "All runs match Deliverable 6." : "Some runs differ from Deliverable 6 (see ✗ above).");
})().catch((e) => { console.error(e.message); process.exit(1); });

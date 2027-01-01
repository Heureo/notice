# Notice — a piano practice reflection app

Built for JustBuildLah (Prompt Builders track). Sample data only — no real student data.

**🎬 Demo video (3 min):** [video/notice-demo.mp4](video/notice-demo.mp4) (click **View raw** to download and play)

**▶ Live app:** https://notice-304569091864.asia-southeast1.run.app (runs on Google Cloud Run)
Teacher invite code for the sample studio: `DEMO-TEACHER-01` · Watch it all in about 2½ minutes: open the app, choose **I'm a teacher or developer → I'm a Student → ▶ Play demo**.

**What it does:** after practising, a student says what they noticed in their own messy words. The reflection agent — powered by the **Gemini API** — organises that thinking into a short summary, a 1–10 thinking-engagement score (calibrated to age) with one line on why, a warm reply, and a temporary practical suggestion (e.g. sore hand → rest and stretch). For each question or confusion the student raises, Gemini gives only a **partial answer** (a starting point), sums the confusion up as one clear question, and asks: *"Is this the question you want to bring to your teacher?"* The student brings it to the lesson, rewords it, or keeps it just for themselves. The AI organises the student's thinking; it never replaces it, and it never judges pitch, rhythm or right/wrong notes.

**Practice agreement (built into the teacher view):** students practise 3–6 hours a week, at least 30 minutes per session. If a student practises less than 3 hours in a week (2 hours for ages 4–5), that week's lesson is skipped and the family isn't charged. This is agreed with families at enrolment — a practical arrangement, not a punishment.

Three roles from one login screen:
- **First visit** — before the role screen, Notice asks *“Do you have a piano teacher?”* **Yes** → first name + the teacher's invite code (sample: `DEMO-TEACHER-01`), which links the student to Ms. Tan's studio: they appear in her sidebar under *New to your studio* with a red **New** bubble (cleared when she opens them) and a *joined your studio* banner on the overview. **No** → self-learning mode: reflections, journal and progress only, with no teacher, questions-to-bring or homework. With no teacher to hand questions to, the student has full autonomy: Gemini gives the **full answer** to their questions, about music or their body (explaining likely everyday causes of aches without diagnosing, and pointing to a parent or doctor for sharp or lasting pain). Then six quick questions (age, level, goal, music they like, weekly practice in plain words — “7 days, 30 minutes each day” = 3.5 hrs/week — and preferred teaching style), which Gemini organises into a **profile card** of tags plus one warm line, shown on the student's page and, if linked, on the teacher's dashboard with a first-lesson idea. *New here? Start as a new student* on the role screen runs it again; the auto demo always plays as Mei.
- **Student** — a private **practice chat** through the day: talk (mic button) or type a bit at a time, and the companion replies briefly (no scores; a body-kindness step straight away if something hurts; a “why” is saved for later). **Wrap up today** — or saying “I'm done with today's reflection” — sends the whole day to the reflection agent, which scores and organises it once and locks it in for the journal and the teacher. **Add a late thought** reopens today; wrapping up again updates the same day. Then see the organised result (score ring, band scale, warm reply, body-kindness card), confirm (or reword) the questions to bring to the next lesson, and look back at a private journal. **My progress** shows practice time, reflections and the average thinking score with a Weekly / Monthly / Yearly toggle (bar chart for practice, line chart for the score). **My homework** shows what the teacher assigned after the lesson, and the student can tell the teacher how the lesson felt (voice or typing). A **Pinned recordings** sidebar keeps favourite recordings to hand: Google Drive links (the student's own or the teacher's) and any other web link. Links only, with no YouTube or Spotify connectors.
- **Teacher** — a sidebar of all students (24 in the sample studio; today's lessons first, with search) and a **Studio overview** of everyone's practice against the agreement. Pick a student for their dashboard: practice this week, the questions they're bringing, Weekly / Monthly / Yearly progress, the last lesson's notes and the student's own feedback on it. **Lesson mode** is a chat: talk or type notes during or after the lesson; Gemini organises them (what we worked on, what to work on, for next lesson, how the teacher felt) and suggests aims and small practice steps. Nothing goes to the student yet: any time after the lesson (within two days) the student sends how it felt (voice or typing), Gemini merges both sides, and the teacher reads the feedback, edits or removes lines, then **assigns them as homework**. Only then does the student see it. Feedback sent later updates the suggestion for the teacher to review again. Never the reflection itself.
- **Developer** — *"We look at usage patterns, not children's words."* Counts, ratios and trends only, never a student's original words or raw prompt text. **Student usage:** sessions per week, prompts per session, why-question ratio (why prompts ÷ total prompts) and "OK, I understand" count. **Teacher usage:** lesson reminders, post-lesson teaching logs, and UX complaints by category (e.g. "AI tone felt scolding"), flagged for the developer review every two weeks. Earlier summary: why-question ratio over the semester, reflections per day, "OK, I understand" rate, thinking score by age group, and guardrail checks (each AI reply is scanned for pitch/rhythm judgements and banned words). Never reflection text.

## Project layout
| File | Purpose |
|---|---|
| `public/` | The app (HTML, CSS, JS) — served as static files |
| `agent-prompt.js` | **The agent prompts** — the one place to edit them: the reflection agent (Deliverable 1 + a small app addendum) and the lesson agent (teacher notes + student feedback → lesson notes, aims and small steps) |
| `public/copy.js` | All UI wording (Deliverable 5), the thinking-score rubric (Deliverable 2), warm replies (Deliverable 3) and body-kindness fixes (Deliverable 4) |
| `public/body-page.js`, `public/body-notes.js` | “Where does it hurt, or feel stuck?” page (`#/body`), and the rules for its notices |
| `models/` | The 3D hand, arm and back as code: `shapes.js` describes them, `npm run build:body` bakes them into `public/models/` |
| `public/body-mesh.js`, `public/body-view.js` | Reads the baked models and draws them with Three.js: light, colours, turning, tapping |
| `public/vendor/` | Three.js r188 (MIT), bundled. Sources and licences: [CREDITS.md](CREDITS.md) |
| `test/body.test.js` | `npm test` — no key, browser or packages needed |
| `scripts/test-prompt.js` | `npm run test:prompt` — runs Deliverable 6's three test cases against live Gemini |
| `server.js` | Serves `public/` and calls Gemini at `POST /api/reflect` (no dependencies) |
| `rag.js` | Mini RAG: embeds `kb/pedagogy.json` with Gemini embeddings and finds the passages closest to a reflection (no dependencies) |
| `kb/pedagogy.json` | 38 short, curated piano-practice notes (technique, practice methods, body care) — no student data |
| `kb/pedagogy.embeddings.json` | Cached embeddings of those notes, rebuilt automatically when the notes change |
| `Dockerfile` | Container for Cloud Run |

## Run locally (Node 18+)
```bash
# offline demo replies (no key needed)
npm start

# with Gemini: copy .env.example to .env and put your key in it
cp .env.example .env
npm start
```
The server reads `.env` on start (no extra packages). `.env` is listed in `.gitignore`, `.dockerignore` and `.gcloudignore`, so the key is never committed or uploaded. A real `GEMINI_API_KEY` environment variable, such as the Cloud Run secret, takes priority over `.env`.
Open http://localhost:8080.

The key is read from the `GEMINI_API_KEY` environment variable on the server. It is never hardcoded and never sent to the browser. Without a key the app still works: the result screen shows a built-in sample reply, labelled "Offline demo reply". With a key it is labelled "Organised by Gemini".

## Deploy to Cloud Run
Requires the [gcloud CLI](https://cloud.google.com/sdk/docs/install) and a Google Cloud project with billing enabled.

```bash
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com

# Store the key in Secret Manager (paste the key, then press Ctrl+D; on Windows Ctrl+Z then Enter)
gcloud secrets create gemini-api-key --data-file=-

# Let Cloud Run read it (uses the default compute service account)
PROJECT_NUMBER=$(gcloud projects describe $(gcloud config get-value project) --format='value(projectNumber)')
gcloud secrets add-iam-policy-binding gemini-api-key \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"

# Build from the Dockerfile and deploy
gcloud run deploy notice --source . --region asia-southeast1 \
  --allow-unauthenticated --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```
On **Windows PowerShell**, the same steps:
```powershell
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
gcloud secrets create gemini-api-key --replication-policy=automatic --data-file=-   # paste key, Enter, Ctrl+Z, Enter
$num = gcloud projects describe (gcloud config get-value project) --format="value(projectNumber)"
gcloud secrets add-iam-policy-binding gemini-api-key --member="serviceAccount:$num-compute@developer.gserviceaccount.com" --role="roles/secretmanager.secretAccessor"
gcloud run deploy notice --source . --region asia-southeast1 --allow-unauthenticated --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```
The server trims whitespace from the key, so a line break saved with the pasted secret is harmless.

The command prints the service URL when it finishes. To deploy without Gemini (offline demo replies only), leave out `--set-secrets`.

## The chat companion
`POST /api/chat` answers each message in the student's practice chat with `CHAT_COMPANION_PROMPT` (in `agent-prompt.js`): one or two warm sentences, never a score, never a full answer to a “why”. The daily wrap-up still goes through `POST /api/reflect` with the Deliverable 1 prompt, using the day's messages joined together, so the Deliverable 6 checks are unchanged.

## The profile agent

`PROFILE_AGENT_PROMPT` in `agent-prompt.js`, served at `POST /api/profile`: turns the six welcome answers into short tags, a weekly practice total and one warm sentence (plus a first-lesson idea for the teacher). Uses only the student's own words, never judges, never guesses gender. The app's own reader of the practice time wins when it can work it out; offline there is a built-in fallback.

## The lesson agent
`POST /api/collate` sends the teacher's notes, the student's post-lesson feedback, the questions the student chose to bring and this week's practice time to Gemini with `LESSON_AGENT_PROMPT` (in `agent-prompt.js`). The output is enforced by `LESSON_SCHEMA` in `server.js`. The student's private reflections are never sent. Harsh wording is turned into kind, specific language without losing the teacher's musical point, and steps are sized to fit inside a 30-minute session. Without a key, the app uses a built-in fallback.

## Where does it hurt, or feel stuck? (3D hand, arm and back)
A student switches between **Hand**, **Arm** and **Back, shoulders and neck**, turns the 3D picture, and taps the spot (or picks it from the list below). There are 57 spots, named for the place and the muscle there, on the left and right. Then they choose what it feels like (sore, tight, locked, numb, sharp: any, or none) and how strong it is (mild, moderate, severe).

- **The notice:** each saved note is marked *Worth a practice check*, with one thing to look at with the teacher. It never names a cause or a condition. It becomes *Please stop and tell a grown-up* if the note is severe, feels numb or sharp, or if the same arm (with its hand) or the same side of the back has notes on 3 different days within 14. Whole parts are counted because soreness often moves between neighbouring spots.
- **Privacy:** notes stay in this browser (`localStorage`, key `notice.bodyNotes`), like the journal. They are never sent to Gemini or the server, and never added to the developer counts, not even as a number. The teacher sees a note only if the student presses **Tell Ms. Tan**, which shows the exact words first and can be taken back.
- **Self-study:** no teacher is mentioned; the student is pointed to a parent or another grown-up.
- **Without WebGL:** the list offers the same spots, sides, feelings and strengths. Three.js loads only when this page opens.
- **Wording:** all in `COPY.body` in `public/copy.js`. Each spot belongs to a group, which sets its heading and its "look at" line.
- **The models:** smooth curved forms, with each muscle drawn as a tapering stroke that sets its border, its swelling and its fibre lines. Cropped ends fade out, and the back has no head. To change one, edit `models/shapes.js`, then `npm run build:body`; `npm test` checks that the back's file still matches its description.
- **Limits of the model:** it is simplified and is not a medical model. Muscles that lie under others share the nearest spot, and its label says so: opponens pollicis, opponens digiti minimi and the palmar interossei. Supinator, flexor digitorum profundus, levator scapulae, rhomboids and quadratus lumborum are also deep; they have their own spot where they are easiest to point to.

## Grounding with a mini RAG

Before the reflection agent answers (`POST /api/reflect`), `rag.js` looks up related piano-practice knowledge, so starting points and body-kindness tips are grounded in curated notes instead of only Gemini's general knowledge.

1. **Knowledge base:** `kb/pedagogy.json`, 38 short passages written for this app (forte and arm weight, rushing, thumb-under, voicing a melody, tired forearms, rest, and so on). It holds no student data.
2. **Embeddings:** each passage is embedded once with `gemini-embedding-001` (768 dimensions) and cached in `kb/pedagogy.embeddings.json`. The cache carries a hash of the passages and model, so editing the notes rebuilds it automatically. No vector database: cosine similarity in plain JavaScript over 38 vectors is instant.
3. **Retrieval:** the student's reflection is embedded as a query, and the top 3 passages scoring at least **0.62** are added to the prompt as `reference_notes`, with `RAG_ADDENDUM` (in `agent-prompt.js`). Related reflections score about 0.65–0.8; vague check-ins (about 0.58) and off-topic chat (about 0.52) get no notes.
4. **Guardrails:** the notes are background knowledge only. They never change the thinking score, the summary or the student's questions, and a teacher-mode answer still stays a starting point. Self-study mode can use them for a full answer.
5. **Fallback:** if there's no API key, the embedding call fails or times out (4 s), or nothing scores high enough, retrieval returns nothing and the call is exactly the same as before. The offline demo reply is unchanged.
6. **Privacy:** the student's text is sent only to the Gemini embedding endpoint for the lookup. It is never stored, and logs show only passage ids and scores. The response includes `grounded_on` (passage ids only). The teacher and developer views are unchanged.

Settings (environment variables): `RAG=off` to switch it off, `RAG_TOP_K` (default 3), `RAG_MIN_SCORE` (default 0.62), `GEMINI_EMBED_MODEL` (default `gemini-embedding-001`). `GET /api/status` shows whether RAG is on.

Next steps: use the same store for the student's own past reflections (kept on their device), so Gemini can point out how their noticing has grown; and syllabus notes (ABRSM, Trinity) for skill growth.

## Swapping the agent prompt
Replace the text of `REFLECTION_AGENT_PROMPT` in `agent-prompt.js` (currently Deliverable 1, verbatim). `APP_ADDENDUM` in the same file adds one field, `partial_answers`, the Deliverable 2 scoring rubric and the Deliverable 3/4 tone anchors; set it to `""` to run the prompt on its own. The user message is JSON: `{ student_age, voice_transcript }`. The JSON output shape is enforced separately (`RESPONSE_SCHEMA` in `server.js`), so a new prompt can't break the screens. The model is `GEMINI_MODEL` in the same file (or the `GEMINI_MODEL` env var). The default is `gemini-3.5-flash-lite`: it replies in about 2–3 seconds, which suits a live demo. `gemini-3.5-flash` gave similar quality but took about 10 seconds.

## Checking the prompt (Deliverable 6)
```bash
npm run test:prompt        # 3 runs per case, age 12; needs GEMINI_API_KEY
```
It checks every field, `own_thinking_check`, fix present/null, `has_why_question`, the number of shareable questions and banned words. With `gemini-3.5-flash-lite` at temperature 0.2 the structure matches on every run. Scores: A 8/8/8, B 2/2/2, C 10/9/9 (expected 8, 2, 9). Scores can move by one between runs, because the model is not fully deterministic.

## Auto demo (for recording)
On the student home screen, press **▶ Play demo**. It runs the real flow by itself in about 2 min 30 s at video pace (11 steps: chat, wrap-up, result, progress, studio, lesson notes, Mei's feedback, Ms. Tan's small edit and assign, homework). For a live pitch, add `?pace=0.5` to the URL (about 70 s). The default pace is `DEMO_PACE` in `public/app.js`:
1. Opens the reflection page and types the "Sore wrist + questions" sample (45 minutes) into the real text box.
2. Clicks the real **I'm done talking** button, which calls `callReflectionAgent()` exactly like manual input. With a key it's Gemini; without one it's the offline reply.
3. Highlights the summary, the score, the warm reply and the temporary fix.
4. Shows the two question cards. On the first, it presses **OK, I understand**, then **Bring this question to my lesson**. On the second, it presses **Keep just for me**. The saved question appears in the "Questions for my teacher" panel. Then **Back to my space**.
5. Opens the teacher dashboard: the practice agreement, Mei now past 3 hours so her lesson goes ahead, then her confirmed question at the top.

A bar at the bottom says which step is running. Press **Stop demo** (or Esc) at any time to stop and take back control on the current screen. Each run starts by clearing earlier demo data, so every recording looks the same.

## Demo script (about 3 minutes)
The demo student is Mei, 9, Grade 2, working on the Minuet in G. Her journal already has 2 h 50 min this week, just under her 3-hour minimum, so the teacher view starts with her lesson marked as skipped. Four demo samples sit under the text box on the reflect page. Each is a real-length session (30–60 minutes) and shows a different part of the agent:

| Sample | What it shows |
|---|---|
| Sore wrist + questions (45 min) | Rest suggestion; two questions — one brought to the lesson, one kept private |
| A frustrating scale day (40 min) | Warm, never scolding; a calm-down suggestion; partial answer on why repeating while tense backfires |
| A curious discovery (60 min) | High thinking score for connecting two pieces and making a musical choice |
| A quiet, short one (30 min) | Low score explained kindly, with one small thing to notice next time |

1. **Student** → "What did you notice today?" → pick **Sore wrist + questions** (or press **Talk through my thoughts** to speak) → **I'm done talking**.
2. Point out the "Organised by Gemini" label, the score with its band, reason and rubric line, and the "Body kindness · just for today" card (press **OK, I understand**). On a question card, press **Say it my way** to show the student can reword it, then **Bring this question to my lesson**; press **Keep just for me** on the other → **Back to my space**.
3. Optional: run **A quiet, short one** to show a low score delivered warmly. Then **Look back at your journal** on the home screen: private to the student.
4. **Switch role → Teacher**: Mei is now at 3 h 35 min, so her lesson goes ahead; Sofia (7) is under 3 hours and skipped; Leo (5) is above his 2-hour minimum. Mei's question is at the top. Her reflection text is not shown.
5. **Switch role → Developer**: the reflections you just ran are added to the counts ("plus N reflections from this demo session"), and the guardrail panel shows 0 judgements and 0 banned words.
6. Reset the demo: run `localStorage.clear()` in the browser console.

## Licence
MIT — see [LICENSE](LICENSE).

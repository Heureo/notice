/* =====================================================================
 *  APP TEXT — Deliverables 2, 3, 4 and 5
 *  All student-, teacher- and developer-facing wording lives here so it
 *  can be swapped in one place.
 * ===================================================================== */

/* ---------- Deliverable 5: UI copy ---------- */
const COPY = {
  login: {
    header: "Welcome back to your practice space.",
    subline: "A quiet place to notice, wonder, and grow at the piano.",
    student: { label: "I'm a Student", desc: "Reflect on your practice in your own private space." },
    teacher: { label: "I'm a Teacher", desc: "See student curiosity and questions brought to lessons." },
    developer: { label: "Developer", desc: "View reflection health and product insights." },
  },
  wakeLines: [
    "How are you feeling today?",
    "Let's spend some unhurried time at the piano.",
    "What music for the piano are you in the mood to hear today?",
    "Even five curious minutes at the keys is worth noticing.",
    "Sit comfortably, take a breath, and see what catches your ear today.",
  ],
  reflectHeader: "What did you notice today?",
  privacyWhisper: "Only for your eyes. Your teacher never sees your words unless you choose a question to share.",
  startVoice: "Talk through my thoughts",
  stopVoice: "I'm done talking",
  ok: "OK, I understand",
  bringQuestion: "Bring this question to my lesson",
  keepPrivate: "Keep just for me",
  backHome: "Back to my space",
  empty: {
    studentReflections: "Nothing here yet—and no rush. Whenever you finish playing, tap below and tell yourself one thing you noticed or wondered.",
    studentQuestions: "When a 'why' pops into your head during practice, it will wait right here so you can decide whether to bring it to your lesson.",
    teacherQuestions: "No questions shared for this week's lesson yet. You'll see them here whenever a student chooses to bring a puzzle to you.",
    teacherQuietWeek: "A quiet week at the piano so far—no reflections shared yet.",
  },
  dev: {
    activeReflections: { label: "Weekly Active Reflections", desc: "Students who paused to reflect at least once over the past 7 days" },
    whyRatio: { label: "“Why”-Question Ratio", desc: "Share of reflections containing a genuine 'why' question (curiosity signal)" },
    okCount: { label: "“OK, I understand” Count", desc: "Times students acknowledged a body-comfort or reflection card" },
  },
};

/* ---------- Deliverable 2: thinking-score rubric ---------- */
const SCORE_RUBRIC = {
  staticLine: "This measures how closely you tuned in to your own playing and body today—never right or wrong notes.",
  bands: [
    { min: 1, max: 3, name: "Checking in", what: "A quick hello or mood check without noticing anything specific about the piano or body yet. Honest, and always welcome.",
      line: "You checked in honestly today—next time you sit at the keys, see if one small sound or feeling catches your attention." },
    { min: 4, max: 6, name: "Spotting", what: "Naming what was practised or a general feeling, or repeating a teacher's rule without describing how it felt today.",
      line: "You named what you worked on today; noticing how one specific spot felt in your hands will take your thinking even further." },
    { min: 7, max: 8, name: "Noticing", what: "Pointing to a specific bar or spot, noticing a physical sensation in the hands or arms, or catching the moment something shifted.",
      line: "You tuned right into a specific spot and noticed both how your body felt and how the music shifted." },
    { min: 9, max: 10, name: "Wondering & Connecting", what: "Asking a real “why” question about a hurdle or sensation, testing an idea, or connecting how the body felt to how the passage responded.",
      line: "Asking a real 'why' question about what you feel at the piano is the deepest kind of practice thinking." },
  ],
  bandFor(score) { return this.bands.find((b) => score >= b.min && score <= b.max) || this.bands[0]; },
};

/* ---------- Deliverable 3: warm reply templates (offline fallback) ---------- */
const WARM_REPLIES = {
  clicked: "That moment when a passage suddenly settles into your hands is such a satisfying feeling. You noticed exactly where it shifted—let it rest there for today so your hands can enjoy it.",
  ache: "Thank you for listening to your body and catching that ache early—that is really smart noticing. Give that spot a proper rest right now; the notes will wait for you.",
  quiet: "Glad you checked in, and it's completely okay to have a quiet day away from the keys. Whenever you sit down next, even two curious minutes is plenty.",
  why: "Not knowing why something feels stuck or uncomfortable is actually the best starting point. Let's save that exact question so you can bring it to your teacher if you'd like.",
};

/* ---------- Deliverable 4: temporary-fix (body kindness) cards ---------- */
const BODY_KINDNESS = {
  handWrist: "Step away from the keys for a few minutes and let both arms hang loosely by your sides like heavy coat sleeves. Skip wide or fast passages for the rest of today, and mention where it ached at your next lesson.",
  stretch: "Give your hand a break from wide reaches right now—let your fingers curl back into their natural, soft resting shape on your lap. Instead of stretching to hold notes down, try gently releasing your thumb as soon as a note plays.",
  shoulder: "Take your hands off the keyboard, exhale slowly, and let your shoulders drop away from your ears. Leave the heavy chords for today so you and your teacher can check your bench height and arm comfort together.",
  tired: "Tired hands have already done plenty for today. Close the fallboard or play something gentle and easy just for the sound of it—rest is part of learning too.",
};

/* ---------- Body notes: "Where does it hurt?" ----------
   Plain area names, not diagnoses. `look` is one thing to look at together
   with a teacher: a starting point, never a cause or a correction. */
COPY.body = {
  open: "Show where it hurts",
  header: "Where does it hurt?",
  intro: "Turn the hand and tap the spot, or pick it from the list.",
  privacy: "Only for your eyes, and kept on this device. Nobody is told unless you choose to tell them.",
  privacySelf: "Only for your eyes, and kept on this device.",
  noModel: "The 3D hand can't open on this device. The list below does the same job.",
  levelAsk: "How much does it hurt?",
  levels: { mild: ["Mild", "I can feel it"], moderate: ["Moderate", "It bothers me"], severe: ["Severe", "It really hurts"] },
  save: "Save this note",
  hands: { left: "Left", right: "Right" },
  areas: {
    "thumb":        { name: "Thumb",                       rest: "stretch",   look: "where your thumb rests when it isn't playing" },
    "index":        { name: "Index finger",                rest: "handWrist", look: "how this finger lands on the key and lets go" },
    "middle":       { name: "Middle finger",               rest: "handWrist", look: "how this finger lands on the key and lets go" },
    "ring":         { name: "Ring finger",                 rest: "handWrist", look: "how this finger lands on the key and lets go" },
    "little":       { name: "Little finger",               rest: "stretch",   look: "how far this finger is reaching" },
    "thumb-base":   { name: "Thumb muscle (palm)",         rest: "stretch",   look: "how tightly your thumb is holding, and how wide the reaches are" },
    "little-side":  { name: "Little-finger side of the palm", rest: "stretch", look: "how far your little finger is reaching" },
    "palm":         { name: "Middle of the palm",          rest: "stretch",   look: "whether your hand stays open between wide chords" },
    "web":          { name: "Between thumb and index",     rest: "stretch",   look: "how long your hand stays stretched open" },
    "back":         { name: "Back of the hand",            rest: "handWrist", look: "whether your fingers lift higher than they need to" },
    "wrist-palm":   { name: "Wrist (palm side)",           rest: "handWrist", look: "your wrist height, and how high you sit" },
    "wrist-back":   { name: "Wrist (back)",                rest: "handWrist", look: "your wrist height, and how high you sit" },
    "forearm-palm": { name: "Forearm (palm side)",         rest: "handWrist", look: "how hard you press, and how long you play before a break" },
    "forearm-back": { name: "Forearm (back)",              rest: "handWrist", look: "how long you play fast passages before a break" },
  },
  flag: "Worth a practice check",
  flagGrownup: "Please stop and tell a grown-up",
  check: "Soreness here can be a sign that something in how you practise needs changing. Notice can't tell you what it is.",
  grownup: "Stop playing for today and tell a parent or another grown-up you trust.",
  returning: (days) => `You've noted this spot on ${days} different days in two weeks. Pain that keeps coming back needs a grown-up to know, and maybe a doctor.`,
  lookWith: (who, look) => `Something to look at with ${who}: ${look}.`,
  persists: "If it keeps hurting, or feels sharp, numb, tingly or swollen, stop playing and tell your teacher and a grown-up. A doctor can check it.",
  persistsSelf: "If it keeps hurting, or feels sharp, numb, tingly or swollen, stop playing and tell a parent or another grown-up. A doctor can check it.",
  shareText: (hand, area, level, date) => `Something hurts when I practise: ${hand.toLowerCase()} hand, ${area.toLowerCase()} (${level.toLowerCase()}, ${date}). Can we look at it together?`,
  listHead: "Your body notes",
  empty: "No body notes yet.",
};

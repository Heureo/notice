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

/* ---------- Body notes: "Where do you feel it?" ----------
   Each spot has an everyday name and the muscle it sits over. These name a
   place, never a cause. `look` is one thing to look at together with a teacher:
   a starting point, never a correction. A spot's own `look` replaces its group's. */
COPY.body = {
  open: "Show where it hurts",
  header: "Where does it hurt, or feel stuck?",
  intro: "Turn the picture and tap the spot, or pick it from the list below it.",
  privacy: "Only for your eyes, and kept on this device. Nobody is told unless you choose to tell them.",
  privacySelf: "Only for your eyes, and kept on this device.",
  noModel: "The 3D picture can't open on this device. The list below does the same job.",
  deep: "The colours show about where each muscle sits. Some muscles lie under others, so choose the nearest spot.",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  pickFirst: "No spot chosen yet.",
  feelAsk: "What does it feel like?",
  feelHint: "Choose any that fit, or leave this empty.",
  feels: { sore: ["Sore", "achy or tired"], tight: ["Tight", "stiff or pulling"], locked: ["Locked", "stuck, won't move freely"], numb: ["Numb", "tingly or hard to feel"], sharp: ["Sharp", "a sudden sting or stab"] },
  levelAsk: "How strong is it?",
  levels: { mild: ["Mild", "I can feel it"], moderate: ["Moderate", "It bothers me"], severe: ["Severe", "It's hard to play"] },
  save: "Save this note",
  sides: { left: "Left", right: "Right" },
  views: { hand: { name: "Hand", part: "hand" }, arm: { name: "Arm", part: "arm" }, back: { name: "Back, shoulders and neck", part: "side" } },
  turns: { // angle in degrees, for a right hand or arm
    hand: [["Palm", 0], ["Back of hand", 180], ["Thumb side", -90], ["Little-finger side", 90]],
    arm: [["Palm side", 0], ["Back of arm", 180], ["Thumb side", -90], ["Little-finger side", 90]],
    back: [["Back", 0], ["Left shoulder", 90], ["Right shoulder", -90]],
  },
  groups: {
    "hand-back":    { view: "hand", name: "Back of the hand",                 rest: "handWrist", look: "whether your fingers stay lifted or held while the others play" },
    "hand-thumb":   { view: "hand", name: "Palm: thumb side",                 rest: "stretch",   look: "how tightly your thumb is holding, and how wide the reaches are" },
    "hand-little":  { view: "hand", name: "Palm: little-finger side",         rest: "stretch",   look: "how far your little finger is reaching" },
    "hand-palm":    { view: "hand", name: "Palm: middle and below the fingers", rest: "stretch", look: "whether your hand can close and rest between wide chords" },
    "hand-wrist":   { view: "hand", name: "Wrist",                            rest: "handWrist", look: "your wrist height, and whether your wrist can stay loose as your forearm turns" },
    "hand-fingers": { view: "hand", name: "Fingers",                          rest: "handWrist", look: "how this finger lands on the key and lets go" },
    "arm-back":     { view: "arm",  name: "Forearm: back",                    rest: "handWrist", look: "how long you play fast or repeated passages before a break" },
    "arm-palm":     { view: "arm",  name: "Forearm: palm side",               rest: "handWrist", look: "how hard you press, and how long you play before a break" },
    "arm-elbow":    { view: "arm",  name: "Elbow",                            rest: "handWrist", look: "how far you sit from the keys, and how your elbow moves along the keyboard" },
    "arm-upper":    { view: "arm",  name: "Upper arm",                        rest: "shoulder",  look: "whether your upper arm can hang loosely as you play" },
    "back-neck":    { view: "back", name: "Neck and top of the shoulders",    rest: "shoulder",  look: "whether your shoulders lift as you play, and how high the music stand is" },
    "back-shoulder":{ view: "back", name: "Shoulder",                         rest: "shoulder",  look: "how high and how far from the keys you sit" },
    "back-blades":  { view: "back", name: "Upper back",                       rest: "shoulder",  look: "how you sit, and how long you sit without a break" },
    "back-lower":   { view: "back", name: "Side and lower back",              rest: "shoulder",  look: "your bench height, and whether your feet rest on the floor or a footstool" },
  },
  areas: {
    "di1": { group: "hand-back", name: "Between thumb and finger 2", muscle: "1st dorsal interosseous" },
    "di2": { group: "hand-back", name: "Between fingers 2 and 3", muscle: "2nd dorsal interosseous" },
    "di3": { group: "hand-back", name: "Between fingers 3 and 4", muscle: "3rd dorsal interosseous" },
    "di4": { group: "hand-back", name: "Between fingers 4 and 5", muscle: "4th dorsal interosseous" },
    "apb": { group: "hand-thumb", name: "Thumb muscle, outer part", muscle: "abductor pollicis brevis, opponens pollicis under it" },
    "fpb": { group: "hand-thumb", name: "Thumb muscle, inner part", muscle: "flexor pollicis brevis" },
    "adp": { group: "hand-thumb", name: "Palm beside the thumb muscle", muscle: "adductor pollicis" },
    "adm": { group: "hand-little", name: "Outer edge of the hand", muscle: "abductor digiti minimi" },
    "fdm": { group: "hand-little", name: "Little-finger pad of the palm", muscle: "flexor digiti minimi, opponens digiti minimi under it" },
    "lum2": { group: "hand-palm", name: "Palm below finger 2", muscle: "1st lumbrical, palmar interosseous under it" },
    "lum3": { group: "hand-palm", name: "Palm below finger 3", muscle: "2nd lumbrical" },
    "lum4": { group: "hand-palm", name: "Palm below finger 4", muscle: "3rd lumbrical, palmar interosseous under it" },
    "lum5": { group: "hand-palm", name: "Palm below finger 5", muscle: "4th lumbrical, palmar interosseous under it" },
    "mid-palm": { group: "hand-palm", name: "Middle of the palm", muscle: "finger-bending tendons" },
    "wrist-back": { group: "hand-wrist", name: "Wrist, back", muscle: "finger-lifting tendons" },
    "wrist-palm": { group: "hand-wrist", name: "Wrist, palm side", muscle: "finger-bending tendons" },
    "wrist-thumb": { group: "hand-wrist", name: "Wrist, thumb side", muscle: "thumb tendons" },
    "wrist-little": { group: "hand-wrist", name: "Wrist, little-finger side", muscle: "wrist tendons" },
    "thumb": { group: "hand-fingers", name: "Thumb (finger 1)", look: "where your thumb rests when it isn't playing" },
    "index": { group: "hand-fingers", name: "Index finger (finger 2)" },
    "middle": { group: "hand-fingers", name: "Middle finger (finger 3)" },
    "ring": { group: "hand-fingers", name: "Ring finger (finger 4)" },
    "little": { group: "hand-fingers", name: "Little finger (finger 5)", look: "how far this finger is reaching" },

    "ed": { group: "arm-back", name: "Middle of the back of the forearm", muscle: "extensor digitorum" },
    "ecrl": { group: "arm-back", name: "Back of the forearm, nearest the thumb side", muscle: "extensor carpi radialis longus" },
    "ecrb": { group: "arm-back", name: "Back of the forearm, next strip in", muscle: "extensor carpi radialis brevis" },
    "ecu": { group: "arm-back", name: "Back of the forearm, little-finger side", muscle: "extensor carpi ulnaris" },
    "supinator": { group: "arm-back", name: "Just below the outer elbow, deep", muscle: "supinator area", look: "how freely your forearm turns in rocking, side-to-side passages, and how long you play them before a break" },
    "thumb-ext": { group: "arm-back", name: "Above the wrist, thumb side", muscle: "long thumb muscles: abductor pollicis longus and the thumb extensors" },
    "pronator": { group: "arm-palm", name: "Slanting strip below the inner elbow", muscle: "pronator teres", look: "how freely your forearm turns in rocking, side-to-side passages, and how long you play them before a break" },
    "brachioradialis": { group: "arm-palm", name: "Thumb-side edge of the forearm", muscle: "brachioradialis" },
    "fcr": { group: "arm-palm", name: "Palm side of the forearm, towards the thumb", muscle: "flexor carpi radialis" },
    "fds": { group: "arm-palm", name: "Middle of the palm side", muscle: "flexor digitorum superficialis" },
    "fcu": { group: "arm-palm", name: "Palm side, little-finger edge", muscle: "flexor carpi ulnaris" },
    "fdp": { group: "arm-palm", name: "Along the bone, little-finger side, deep", muscle: "flexor digitorum profundus" },
    "fpl": { group: "arm-palm", name: "Above the wrist, palm side near the thumb", muscle: "flexor pollicis longus" },
    "elbow-outer": { group: "arm-elbow", name: "Outer elbow", muscle: "where the wrist and finger lifters join" },
    "elbow-inner": { group: "arm-elbow", name: "Inner elbow", muscle: "where the wrist and finger benders join" },
    "elbow-front": { group: "arm-elbow", name: "Crease of the elbow" },
    "elbow-back": { group: "arm-elbow", name: "Point of the elbow" },
    "biceps": { group: "arm-upper", name: "Front of the upper arm", muscle: "biceps" },
    "brachialis": { group: "arm-upper", name: "Side of the upper arm, above the elbow", muscle: "brachialis" },
    "tri-lateral": { group: "arm-upper", name: "Back of the upper arm, outer part", muscle: "triceps, lateral head" },
    "tri-long": { group: "arm-upper", name: "Back of the upper arm, inner part", muscle: "triceps, long head" },
    "tri-medial": { group: "arm-upper", name: "Back of the upper arm, just above the elbow", muscle: "triceps, medial head" },

    "upper-trap": { group: "back-neck", name: "Top of the shoulder and back of the neck", muscle: "upper trapezius" },
    "levator": { group: "back-neck", name: "Side of the neck to the shoulder blade", muscle: "levator scapulae area" },
    "delt-front": { group: "back-shoulder", name: "Front of the shoulder", muscle: "front deltoid" },
    "delt-side": { group: "back-shoulder", name: "Side of the shoulder", muscle: "middle deltoid" },
    "delt-rear": { group: "back-shoulder", name: "Back of the shoulder", muscle: "rear deltoid" },
    "rhomboids": { group: "back-blades", name: "Between the spine and shoulder blade", muscle: "rhomboids area, under the middle trapezius" },
    "infraspinatus": { group: "back-blades", name: "On the shoulder blade", muscle: "infraspinatus" },
    "teres": { group: "back-blades", name: "Lower outer edge of the shoulder blade", muscle: "teres major and minor area" },
    "lower-trap": { group: "back-blades", name: "Beside the spine, below the shoulder blades", muscle: "lower trapezius" },
    "lat": { group: "back-lower", name: "Side of the back", muscle: "latissimus dorsi area" },
    "low-back": { group: "back-lower", name: "Lower back, beside the spine", muscle: "spinal erectors" },
    "low-back-side": { group: "back-lower", name: "Lower back, towards the side", muscle: "quadratus lumborum area" },

    // the broader spots from the first version: no longer offered, but old notes still open
    "thumb-base": { group: "hand-thumb", name: "Thumb muscle (palm)", old: true },
    "little-side": { group: "hand-little", name: "Little-finger side of the palm", old: true },
    "palm": { group: "hand-palm", name: "Middle of the palm", old: true },
    "web": { group: "hand-back", name: "Between thumb and index", old: true },
    "back": { group: "hand-back", name: "Back of the hand", old: true },
    "forearm-palm": { group: "arm-palm", name: "Forearm (palm side)", old: true },
    "forearm-back": { group: "arm-back", name: "Forearm (back)", old: true },
  },
  flag: "Worth a practice check",
  flagGrownup: "Please stop and tell a grown-up",
  check: "What you feel here can be a sign that something in how you practise needs changing. Notice can't tell you what it is.",
  grownup: "Stop playing for today and tell a parent or another grown-up you trust.",
  returning: (side, limb, days) => `You've made notes about your ${side} ${limb} on ${days} different days in two weeks. When it keeps coming back, a grown-up needs to know, and a doctor can check it.`,
  limbs: { arm: "hand or arm", back: "back, shoulder or neck" },
  lookWith: (who, look) => `Something to look at with ${who}: ${look}.`,
  persists: "If it doesn't go away, or feels sharp, numb, tingly or swollen, stop playing and tell your teacher and a grown-up. A doctor can check it.",
  persistsSelf: "If it doesn't go away, or feels sharp, numb, tingly or swollen, stop playing and tell a parent or another grown-up. A doctor can check it.",
  shareText: (where, feels, level, date) => `I'd like to show you a spot I noticed when I practise: ${where}. ${feels ? `It feels ${feels} (${level}, ${date}).` : `It's ${level} (${date}).`} Can we look at it together?`,
  listHead: "Your body notes",
  empty: "No body notes yet.",
};

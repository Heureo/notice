/* Sample data only — no real student data.
   Based on how weekly private piano lessons usually run: one lesson a week,
   graded repertoire, scales/arpeggios and sight-reading at home. */

const TEACHER_NAME = "Ms. Tan";
const DEMO_STUDENT = { id: "mei", name: "Mei", age: 9, level: "Grade 2", piece: "Minuet in G" };

/* ---------- Practice agreement (agreed with families at enrolment) ----------
   Expected: 3–6 hours a week, at least 30 minutes per session.
   Lesson goes ahead from 3 hours a week; 2 hours for ages 4–5. */
const PRACTICE = {
  minSessionMinutes: 30,
  targetLowMinutes: 180,   // 3 h
  targetHighMinutes: 360,  // 6 h
  minimumForAge(age) { return age <= 5 ? 120 : 180; },
};

const fmtMinutes = (m) => {
  const h = Math.floor(m / 60), r = m % 60;
  return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`;
};

const MOTIVATIONAL_LINES = COPY.wakeLines; // Deliverable 5

const PROMPT_CHIPS = [
  "Something felt easier…",
  "Something puzzled me…",
  "Why does…",
  "My hands felt…",
];

/* ---------- Teacher dashboard: Ms. Tan's studio, week of 30 Nov – 6 Dec ----------
   minutesThisWeek for Mei is computed from her journal (below) + today's demo. */
const SAMPLE_STUDENTS = [
  // lesson: weekly lesson slot. Today is Sat 5 Dec.
  { id: "emma",   name: "Emma",    age: 4,  level: "Beginner", piece: "My First Piano Adventure A",          lesson: "Sat 09:00", minutesThisWeek: 110, trend: [2,2,2,3,3,3,3,4,3,4,4,4] },
  { id: "rohan",  name: "Rohan",   age: 6,  level: "Beginner", piece: "Piano Adventures Primer",             lesson: "Sat 09:30", minutesThisWeek: 190, trend: [2,3,3,3,4,4,4,5,5,5,5,6] },
  { id: "mei",    name: "Mei",     age: 9,  level: "Grade 2",  piece: "Minuet in G",                         lesson: "Sat 10:00", minutesThisWeek: 0,   trend: [3,4,4,5,5,6,6,7,6,7,8,8] },
  { id: "zara",   name: "Zara",    age: 10, level: "Grade 3",  piece: "Sonatina in G (Beethoven)",           lesson: "Sat 10:45", minutesThisWeek: 240, trend: [4,5,5,5,6,6,6,7,7,7,7,8] },
  { id: "arjun",  name: "Arjun",   age: 12, level: "Grade 5",  piece: "Clementi Sonatina Op. 36 No. 3",      lesson: "Sat 11:30", minutesThisWeek: 320, trend: [5,5,6,5,6,6,7,7,7,8,7,8] },
  { id: "isabel", name: "Isabel",  age: 14, level: "Grade 6",  piece: "Waltz in A minor (Chopin)",           lesson: "Sat 14:00", minutesThisWeek: 285, trend: [5,6,6,6,6,7,7,7,7,8,8,8] },
  { id: "ben",    name: "Ben",     age: 15, level: "Grade 7",  piece: "Chopin Nocturne in E minor",          lesson: "Sat 15:00", minutesThisWeek: 390, trend: [6,6,5,6,6,7,6,7,7,7,8,7] },
  { id: "olivia", name: "Olivia",  age: 17, level: "Grade 8",  piece: "Impromptu Op. 90 No. 2 (Schubert)",   lesson: "Sat 16:00", minutesThisWeek: 355, trend: [6,7,7,7,7,8,7,8,8,8,8,9] },
  { id: "leo",    name: "Leo",     age: 5,  level: "Beginner", piece: "Piano Adventures Primer",             lesson: "Mon 16:00", minutesThisWeek: 135, trend: [2,2,3,3,3,4,4,4,5,4,5,5] },
  { id: "chloe",  name: "Chloe",   age: 6,  level: "Beginner", piece: "Piano Adventures Level 1",            lesson: "Mon 16:30", minutesThisWeek: 185, trend: [3,3,3,4,4,4,5,5,5,6,6,6] },
  { id: "sofia",  name: "Sofia",   age: 7,  level: "Grade 1",  piece: "Allegro in C",                        lesson: "Mon 17:00", minutesThisWeek: 150, trend: [3,3,4,4,4,5,5,4,5,5,6,6] },
  { id: "weijie", name: "Wei Jie", age: 7,  level: "Grade 1",  piece: "Musette in D (Bach)",                 lesson: "Tue 16:00", minutesThisWeek: 200, trend: [3,4,4,4,5,5,5,5,6,6,6,7] },
  { id: "ethan",  name: "Ethan",   age: 8,  level: "Grade 1",  piece: "Minuet in F (Mozart)",                lesson: "Tue 16:30", minutesThisWeek: 215, trend: [4,4,4,5,5,5,6,6,6,6,7,7] },
  { id: "aisha",  name: "Aisha",   age: 8,  level: "Grade 1",  piece: "The Happy Farmer (Schumann)",         lesson: "Tue 17:15", minutesThisWeek: 230, trend: [4,4,5,5,5,6,6,6,7,7,7,7] },
  { id: "ryan",   name: "Ryan",    age: 9,  level: "Grade 2",  piece: "Écossaise (Hummel)",                  lesson: "Wed 16:00", minutesThisWeek: 165, trend: [4,4,4,4,5,5,5,5,5,6,5,6] },
  { id: "hana",   name: "Hana",    age: 10, level: "Grade 3",  piece: "Écossaise in G",                      lesson: "Wed 16:45", minutesThisWeek: 205, trend: [4,4,5,5,4,5,5,6,6,6,6,7] },
  { id: "kai",    name: "Kai",     age: 11, level: "Grade 3",  piece: "Gavotte in G (Telemann)",             lesson: "Wed 17:30", minutesThisWeek: 255, trend: [4,5,5,5,6,6,6,6,7,7,7,7] },
  { id: "priya",  name: "Priya",   age: 11, level: "Grade 4",  piece: "Für Elise",                           lesson: "Thu 16:00", minutesThisWeek: 270, trend: [5,5,5,6,6,6,7,7,7,7,8,8] },
  { id: "lucas",  name: "Lucas",   age: 12, level: "Grade 4",  piece: "Arabesque (Burgmüller)",              lesson: "Thu 16:45", minutesThisWeek: 195, trend: [5,5,5,5,6,6,6,6,6,7,6,7] },
  { id: "jiahui", name: "Jia Hui", age: 13, level: "Grade 5",  piece: "Prelude in C (Bach)",                 lesson: "Thu 17:30", minutesThisWeek: 300, trend: [5,6,6,6,6,7,7,7,8,8,8,8] },
  { id: "noah",   name: "Noah",    age: 13, level: "Grade 5",  piece: "Sonatina Op. 55 No. 1 (Kuhlau)",      lesson: "Fri 16:00", minutesThisWeek: 245, trend: [5,5,6,6,6,6,7,7,7,7,7,8] },
  { id: "daniel", name: "Daniel",  age: 14, level: "Grade 6",  piece: "Invention No. 1 (Bach)",              lesson: "Fri 17:00", minutesThisWeek: 310, trend: [6,6,6,6,7,7,7,7,7,8,8,8] },
  { id: "mira",   name: "Mira",    age: 16, level: "Grade 7",  piece: "Rêverie (Debussy)",                   lesson: "Fri 18:00", minutesThisWeek: 340, trend: [6,6,7,7,7,7,8,8,8,8,8,9] },
  { id: "sam",    name: "Sam",     age: 16, level: "Grade 8",  piece: "Pathétique Sonata, 2nd mvt",          lesson: "Fri 19:00", minutesThisWeek: 150, trend: [6,6,6,7,7,7,6,7,6,6,7,6] },
];

/* Questions students confirmed for their next lesson */
const SAMPLE_QUESTIONS = [
  { from: "Ben",   text: "In the Nocturne, how do I keep the left-hand accompaniment quieter than the melody without it disappearing?" },
  { from: "Arjun", text: "In the Clementi first movement, should the pedal change on every chord in bars 9–12, or is it cleaner with no pedal?" },
  { from: "Hana",  text: "Which fingering should I use for the descending A minor scale? I get tangled after the thumb crosses over." },
  { from: "Leo",   text: "(written with Mum) Why are the black keys in groups of two and three?" },
];

/* ---------- Mei's demo reflections (age 9) ----------
   `offline` is the reply used when Gemini isn't connected, in the
   Deliverable 1 format (+ partial_answers). Scores follow the
   Deliverable 2 rubric; replies and fixes use Deliverables 3 and 4. */
const STUDENT_SAMPLES = [
  {
    id: "wrist", label: "Sore wrist", minutes: 45,
    messages: ["45 min. G major scale, then the minuet.", "Right hand ran ahead in the A section. Left hand alone at 80 fixed it.", "Why is forte harder? And which finger in bar 12?", "My wrist is a bit sore."],
    get text() { return this.messages.join(" "); },
    offline: {
      clean_summary: "• Played the G major scale, then the Minuet.\n• My right hand ran ahead in the A section, so I played the left hand alone at 80, and that fixed it.\n• Wondering why forte feels harder, and which finger to use in bar 12. My wrist is a bit sore.",
      own_thinking_check: "genuine",
      thinking_score: 9,
      score_reason: "You tried your own fix with the metronome, noticed it helped, and asked a real 'why' about how forte feels in your hands.",
      warm_reply: "Thank you for listening to your body and catching that sore wrist—that is really smart noticing. And playing the left hand alone was your own idea, and you felt it work. Give your wrist a proper rest now; the Minuet will wait for you.",
      temporary_fix: BODY_KINDNESS.handWrist,
      has_why_question: true,
      shareable_questions: ["Why does it feel harder when I play forte?", "Which fingers should I use in bar 12?"],
      partial_answers: [
        "Forte uses more arm weight, so it can feel harder if your fingers or wrist squeeze to make the sound. Your teacher can show you how to let the weight come from your arm instead.",
        "Changing fingers each time makes a passage harder for your hands to remember. Pencil in the one that feels most comfortable for now, and your teacher can help you choose.",
      ],
    },
  },
  {
    id: "frustrated", label: "Frustrated", minutes: 40,
    messages: ["40 min. So annoyed today.", "D major scale keeps breaking when my thumb goes under.", "10 tries and it got worse. How come?", "Switched to the minuet. That was fun."],
    get text() { return this.messages.join(" "); },
    offline: {
      clean_summary: "• The D major scale hands together felt stuck in the same place: when my thumb goes under after the third finger.\n• Playing it about 10 times made it feel worse, so I switched to the Minuet, which was fun.\n• Wondering how come it gets worse the more I repeat it.",
      own_thinking_check: "genuine",
      thinking_score: 9,
      score_reason: "You found the exact spot that feels stuck and asked a real 'how come' about why repeating it made it harder.",
      warm_reply: "Not knowing why something feels stuck is actually the best starting point. You found the exact spot, and switching to the Minuet when you felt annoyed was a kind choice for yourself. Let's save that question so you can bring it to your teacher if you'd like.",
      temporary_fix: null,
      has_why_question: true,
      shareable_questions: ["How come the D major scale gets worse when I keep repeating the thumb-under?"],
      partial_answers: ["When we feel annoyed, our hands often tense up, and tense hands move less smoothly—so many rushed repeats can teach the tense version. Your teacher can show you a calm way to practise just the thumb-under."],
    },
  },
  {
    id: "discovery", label: "Discovery", minutes: 60,
    messages: ["An hour today. Scales, sight reading, new piece.", "The new left hand is the minuet's pattern, but in D major!", "Saying chord names out loud helped. I made the forte less heavy, like a march.", "Why do composers repeat patterns so much?"],
    get text() { return this.messages.join(" "); },
    offline: {
      clean_summary: "• Scales, sight-reading, then the new piece.\n• Noticed the new piece's left hand uses the same broken-chord pattern as the Minuet, in D major, and saying the chord names out loud helped me remember.\n• Made the forte part a bit less heavy so it sounded more like a march. Wondering why composers repeat patterns so much.",
      own_thinking_check: "genuine",
      thinking_score: 10,
      score_reason: "You connected two pieces, tested your own idea about the forte part, and asked a real 'why' about how music is built.",
      warm_reply: "Spotting the same pattern hiding in a new key is such a satisfying discovery—and you found it yourself. Trying the forte as a march was your own musical idea. Keep wondering like this.",
      temporary_fix: null,
      has_why_question: true,
      shareable_questions: ["Why do composers repeat patterns so much?"],
      partial_answers: ["Repeating a pattern helps listeners feel at home in the music, a bit like a chorus in a song. Your teacher can show you where this pattern comes back and what changes each time."],
    },
  },
  {
    id: "short", label: "Quiet day", minutes: 30,
    messages: ["30 min. Scales, sight reading, minuet.", "It was ok."],
    get text() { return this.messages.join(" "); },
    offline: {
      clean_summary: "• Played scales, sight-reading and the Minuet.\n• It felt ok today.",
      own_thinking_check: "minimal",
      thinking_score: 4,
      score_reason: "You named what you worked on today; noticing how one specific spot felt in your hands will take your thinking even further.",
      warm_reply: "Glad you checked in, and 'ok' days are completely fine. Next time you sit down, see if one small sound or feeling in the Minuet catches your attention.",
      temporary_fix: null,
      has_why_question: false,
      shareable_questions: [],
      partial_answers: [],
    },
  },
];

/* ---------- Deliverable 6 test cases (age 12) ----------
   Typed into the reflect box with Gemini offline, these return the exact
   Deliverable 6 outputs. Live, `npm run test:prompt` checks them. */
const D6_CASES = [
  {
    text: "Today I practised the run in bars 12-16, my left hand felt stretched open and my wrist ached a little, and the passage suddenly felt learned.",
    offline: {
      clean_summary: "• Practised the run in bars 12–16 until the passage suddenly clicked and felt learned.\n• Noticed my left hand felt stretched open and my wrist ached a little.",
      own_thinking_check: "genuine", thinking_score: 8,
      score_reason: "You pinpointed the exact bars you worked on and noticed both how the passage settled and how your left hand and wrist felt.",
      warm_reply: "That moment when a passage suddenly settles into your hands feels wonderful—and it's just as great that you noticed your wrist whispering to you. Since bars 12–16 already clicked, let that passage rest for today so your left hand stays comfortable.",
      temporary_fix: "Step away from the keys for a few minutes and let your left arm hang loosely by your side so your hand returns to its natural, relaxed curve. Skip wide stretches for the rest of today, and mention how bars 12–16 felt in your wrist at your next lesson.",
      has_why_question: false, shareable_questions: [], partial_answers: [],
    },
  },
  {
    text: "I feel good today, didn't really practise much.",
    offline: {
      clean_summary: "• Feeling good today.\n• Had a light day with just a little time at the piano.",
      own_thinking_check: "minimal", thinking_score: 2,
      score_reason: "You checked in honestly about your day—next time you touch the keys, see if one small sound or hand feeling stands out.",
      warm_reply: "Glad to hear you're feeling good today! Quiet days happen, and checking in honestly is always enough—whenever you sit down next, just pick one tiny spot and see how it feels.",
      temporary_fix: null, has_why_question: false, shareable_questions: [], partial_answers: [],
    },
  },
  {
    text: "Why does my shoulder hurt when I play octaves? I don't understand why it's like this.",
    offline: {
      clean_summary: "• Noticed my shoulder hurts when playing octaves.\n• Wondering why octaves are causing that shoulder ache.",
      own_thinking_check: "genuine", thinking_score: 9,
      score_reason: "You caught a physical signal right away and asked a clear 'why' question connecting what you played to how your shoulder felt.",
      warm_reply: "Catching that shoulder ache and asking why it happens is top-tier noticing—your body just gave you a really useful clue. Pause the octaves for today, and consider tapping below to bring this exact question to your teacher so you can solve it together at the piano.",
      temporary_fix: "Take your hands off the keys right now, breathe out slowly, and let both shoulders drop heavy and loose away from your ears. Leave the octaves completely alone for the rest of today so your shoulder can relax.",
      has_why_question: true,
      shareable_questions: ["Why does my shoulder hurt when I play octaves?"],
      partial_answers: ["Sometimes shoulders quietly lift to help the hand reach wide intervals like octaves. Your teacher can watch you play and help you find a way to keep your shoulders resting easily."],
    },
  },
];

/* ---------- Mei's journal this week (private to Mei) ---------- */
const SAMPLE_JOURNAL = [
  { date: "Thu 3 Dec", minutes: 35, score: 7, summary: "Scales, then the Minuet. The staccato notes in the B section sounded like raindrops, so I played them lighter.", why: "Why does staccato feel bouncy?" },
  { date: "Wed 2 Dec", minutes: 50, score: 6, summary: "Sight-reading, then hands separately on the new piece. The left hand was easier than I expected." },
  { date: "Tue 1 Dec", minutes: 40, score: 5, summary: "G major scale and arpeggio. My fingers got tangled going down. Slowing down helped a bit.", why: "Why is going down harder than going up?" },
  { date: "Mon 30 Nov", minutes: 45, score: 6, summary: "Played the Minuet all the way through after Saturday's lesson. Wrote Ms. Tan's fingering into bars 1–8." },
];

/* ---------- Developer dashboard (aggregated sample data) ----------
   Counts, ratios and trends only. No student words or raw prompt text are
   ever stored here or shown on the dashboard. */
const DEV_SAMPLE = {
  studios: 6, teachers: 6, students: 48,
  weeks: ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8", "W9", "W10", "W11", "W12"],
  student: {
    // practice-reflection sessions per week, across all students
    sessionsByWeek: [142, 156, 161, 170, 168, 175, 181, 186, 190, 184, 196, 203],
    // why prompts ÷ total prompts, % per week
    whyRatioByWeek: [18, 21, 20, 24, 27, 26, 29, 31, 33, 32, 36, 38],
    promptsPerSessionByWeek: [1.2, 1.3, 1.3, 1.4, 1.4, 1.5, 1.5, 1.6, 1.6, 1.6, 1.7, 1.7],
    understoodByWeek: [21, 25, 24, 30, 33, 31, 36, 38, 41, 39, 44, 47],
    thisWeek: { activeStudents: 41, sessions: 203, prompts: 345, whyPrompts: 131, understood: 47 },
    activeStudentsByWeek: [33, 35, 36, 38, 37, 38, 39, 40, 40, 39, 41, 41],
  },
  teacher: {
    remindersByWeek: [38, 41, 40, 44, 43, 45, 46, 44, 47, 46, 48, 48], // lesson reminders sent
    remindersOpenedPct: 91,
    lessonsThisWeek: 41,               // lessons that went ahead
    logsByWeek: [12, 15, 18, 20, 22, 25, 27, 29, 30, 31, 33, 35], // post-lesson teaching logs written
    complaints: [                      // UX complaints, tagged by category when submitted
      { category: "AI tone felt scolding",            count: 3, prev: 7 },
      { category: "Partial answer too vague",         count: 5, prev: 4 },
      { category: "Reply too long for young students", count: 2, prev: 3 },
      { category: "Thinking score felt unfair",       count: 1, prev: 2 },
    ],
    nextReview: "Mon 7 Dec",
    reviewCadence: "every two weeks",
  },
  byAge: [
    { group: "4–5", students: 5, avgScore: 5.8 },
    { group: "6–8", students: 9, avgScore: 6.1 },
    { group: "9–11", students: 15, avgScore: 6.5 },
    { group: "12–14", students: 12, avgScore: 6.6 },
    { group: "15+", students: 7, avgScore: 6.3 },
  ],
  guardrails: { checked: 345, judgementWords: 0, bannedWords: 0, suggestions: 23 },
};

/* ---------- Pinned recordings (student sidebar) ----------
   Placeholder links only. Google Drive links are recognised; any other
   https link works as a plain link. No YouTube/Spotify connectors. */
const SAMPLE_PINS = [
  { id: "p1", title: "Minuet in G — slow demo", by: "teacher", url: "https://drive.google.com/file/d/SAMPLE-minuet-slow-demo/view", added: "Mon 30 Nov" },
  { id: "p2", title: "Bar 12 fingering, from my lesson", by: "teacher", url: "https://drive.google.com/file/d/SAMPLE-bar12-fingering/view", added: "Mon 30 Nov" },
  { id: "p3", title: "My Minuet run-through", by: "me", url: "https://drive.google.com/file/d/SAMPLE-mei-minuet-thu/view", added: "Thu 3 Dec" },
  { id: "p4", title: "G major scale, hands together", by: "me", url: "https://drive.google.com/file/d/SAMPLE-mei-gmajor-scale/view", added: "Tue 1 Dec" },
  { id: "p5", title: "A Minuet performance I love", by: "me", url: "https://example.com/recordings/sample-minuet-performance", added: "Sun 29 Nov" },
];

/* ---------- Mei's progress (student "My progress" dashboard) ----------
   This week comes from her journal (above). Earlier weeks and months are
   sample data: around 3–4 h a week, a lighter August holiday, and a
   thinking score that grows slowly over the year. */
const PROGRESS_SAMPLE = {
  month: [ // weeks before this one
    { label: "9 Nov",  minutes: 210, reflections: 5, score: 5.4 },
    { label: "16 Nov", minutes: 235, reflections: 5, score: 5.8 },
    { label: "23 Nov", minutes: 195, reflections: 4, score: 6.0 },
  ],
  year: [ // Jan–Nov 2026; December comes from this week
    { label: "Jan", minutes: 820, reflections: 15, score: 3.8 },
    { label: "Feb", minutes: 790, reflections: 14, score: 4.1 },
    { label: "Mar", minutes: 880, reflections: 17, score: 4.3 },
    { label: "Apr", minutes: 850, reflections: 16, score: 4.6 },
    { label: "May", minutes: 910, reflections: 18, score: 4.8 },
    { label: "Jun", minutes: 760, reflections: 14, score: 5.0 },
    { label: "Jul", minutes: 800, reflections: 15, score: 5.1 },
    { label: "Aug", minutes: 560, reflections: 10, score: 5.0 },
    { label: "Sep", minutes: 870, reflections: 17, score: 5.4 },
    { label: "Oct", minutes: 930, reflections: 18, score: 5.7 },
    { label: "Nov", minutes: 865, reflections: 18, score: 5.9 },
  ],
};


/* ---------- Lessons: teacher notes, student feedback, homework ----------
   The lesson agent's suggestions go to the teacher first. Only what the
   teacher assigns (homework) is shown to the student. */
const SAMPLE_LESSONS = [
  {
    id: "L-mei-1128", studentId: "mei", date: "Sat 28 Nov",
    teacherNotes: ["Started the Minuet B section today, hands separately. Her right hand is lovely and even. Left hand in bars 17 to 20 keeps rushing, and she's still swapping fingering in bar 12. We clapped the rhythm of the B section together. Next week I'd like the A section hands together, slowly, no stopping. I'm pleased, she was focused and asked good questions."],
    studentFeedback: "I liked clapping the rhythm with Ms. Tan. The left hand part is confusing when it goes down.",
    suggestion: {
      lesson: {
        taught: "We started the B section of the Minuet, hands separately, and clapped its rhythm together.",
        working_on: "Letting the left hand take its time in bars 17–20, and choosing one fingering for bar 12.",
        next_lesson: "I'd love to hear the A section hands together, slowly, without stopping.",
        teacher_feeling: "I was pleased with how focused you were and the good questions you asked.",
      },
      student_voice: "Mei enjoyed clapping the rhythm, and found the left hand confusing where it goes down.",
      aims: ["Play the A section hands together slowly", "Give the left hand time in bars 17–20", "Pick one fingering for bar 12"],
      small_steps: [
        { step: "Clap the B section rhythm once, just like in the lesson", minutes: 5 },
        { step: "Left hand alone, bars 17–20, counting out loud", minutes: 10 },
        { step: "Bar 12 three times with the pencilled fingering", minutes: 5 },
        { step: "A section hands together, slowly, all the way through", minutes: 10 },
      ],
      note_for_teacher: "Mei finds the descending left hand confusing; a quick look at the bass line shape could help.",
    },
    homework: null, // filled from suggestion below
  },
  {
    id: "L-arjun-1128", studentId: "arjun", date: "Sat 28 Nov",
    teacherNotes: ["Clementi first movement up to the development. Scales in thirds were much cleaner. The Alberti bass is too loud against the melody. Pedalling in bars 9 to 12 still blurry. Next week: exposition at 100 with a quieter left hand. Good energy today."],
    studentFeedback: "The pedalling part is still hard. I want to try it with no pedal.",
    suggestion: {
      lesson: {
        taught: "We worked through the first movement up to the development, plus scales in thirds.",
        working_on: "Keeping the Alberti bass softer than the melody, and clearer pedalling in bars 9–12.",
        next_lesson: "The exposition at 100 with a quieter left hand.",
        teacher_feeling: "Great energy today, and your scales in thirds were much cleaner.",
      },
      student_voice: "Arjun finds the pedalling hard and wants to try bars 9–12 without pedal.",
      aims: ["Balance a soft Alberti bass under the melody", "Try bars 9–12 with and without pedal", "Play the exposition steadily at 100"],
      small_steps: [
        { step: "Left hand alone at a whisper, then add the melody", minutes: 10 },
        { step: "Bars 9–12 once with no pedal, once with a change on each chord", minutes: 10 },
        { step: "Exposition with the metronome at 92, then 100", minutes: 15 },
      ],
      note_for_teacher: "Arjun brought a pedalling question for bars 9–12, which fits this week's plan.",
    },
    homework: null,
  },
];
SAMPLE_LESSONS.forEach((l) => { l.homework = { ...l.suggestion, assignedAt: l.date }; });

/* Demo texts for the teacher's lesson mode and the student's after-lesson feedback.
   With Gemini off, the app uses DEMO_LESSON_REPLY so the flow still works. */
const DEMO_TEACHER_NOTE = "Today we fixed the bar 12 fingering, use 3 not 4. Her left hand was messy and rushing in the B section, honestly a bit sloppy. We sang the phrases and she got the shape. Next week I want the A section hands together at 80 without stopping. I was really happy with how she listened today.";
const DEMO_STUDENT_FEEDBACK = "I liked singing the tune. Bar 12 still feels a bit weird. It felt fast when we did hands together.";
const DEMO_LESSON_REPLY = {
  lesson: {
    taught: "We settled the fingering for bar 12 (finger 3, not 4) and sang the phrases to feel their shape.",
    working_on: "Letting the left hand take its time in the B section so the notes don't run together.",
    next_lesson: "I'd love to hear the A section hands together at 80, without stopping.",
    teacher_feeling: "I was really happy with how carefully you listened today.",
  },
  student_voice: "",
  aims: ["Play bar 12 with finger 3 every time", "Give the left hand space in the B section", "A section hands together at 80"],
  small_steps: [
    { step: "Bar 12 slowly five times with finger 3", minutes: 5 },
    { step: "Sing the B section, then play the left hand alone, calm and even", minutes: 10 },
    { step: "A section hands together with the metronome at 72, then 80", minutes: 10 },
    { step: "Play both sections through once, just for the sound", minutes: 5 },
  ],
  note_for_teacher: "Mei brought a question about why forte feels harder; it may connect to tension in the B section.",
};

/* Mei's welcome answers, organised into her profile card (sample) */
const MEI_ABOUT = {
  answers: { age: 9, level: "Beginner", goal: "Grade 3 exam next year", likes: "Bach minuets, Joe Hisaishi", weekly: "6 days, 30 minutes each day", styles: ["demo", "explain"] },
  card: {
    age_tag: "Age 9", level_tag: "Beginner", goal_tag: "Goal: Grade 3 exam next year", likes_tag: "Likes: Bach minuets, Joe Hisaishi",
    weekly_minutes: 180, practice_tag: "3 hrs/week", style_tags: ["Prefers: demonstrations", "Prefers: explanations"],
    summary: "You're working towards your Grade 3 exam, with Bach minuets and Joe Hisaishi to keep you company. Notice what each practice teaches you along the way.",
    note_for_teacher: "Mei likes to see a passage shown before it's explained; a short demo of the next minuet phrase, then the why, could suit her.",
  },
};

/* Mei's skill growth (preview, sample data): set by Ms. Tan against ABRSM, Grade 2 → Grade 3 */
const SKILL_SAMPLE_MEI = {
  syllabus: "ABRSM", current: "Grade 2", target: "Grade 3", setOn: "after the lesson on 28 Nov",
  areas: [{ name: "Pieces", pct: 68 }, { name: "Scales & arpeggios", pct: 55 }, { name: "Sight-reading", pct: 40 }, { name: "Aural", pct: 62 }],
  history: [{ label: "Sep", pct: 34 }, { label: "Oct", pct: 42 }, { label: "Nov", pct: 50 }, { label: "Dec", pct: 56 }],
};

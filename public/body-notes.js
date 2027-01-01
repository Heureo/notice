/* =====================================================================
 *  Notice — "Where does it hurt, or feel stuck?": a student's private body notes.
 *  Saved in this browser only, like the journal. Never sent to Gemini,
 *  never counted for the developer dashboard (not even as a number), and
 *  seen by the teacher only when the student chooses to tell them.
 *  Notice never says what is wrong: it marks the spot as worth checking
 *  with a teacher, and points to a grown-up when pain is strong or returns.
 *  Wording lives in copy.js (COPY.body). This file is logic only.
 * ===================================================================== */
const BodyNotes = (() => {
  const LEVELS = ["mild", "moderate", "severe"];
  const FEELS = ["sore", "tight", "locked", "numb", "sharp"];
  const STOP_FEELS = ["numb", "sharp"]; // the app already says to stop and tell someone about these
  const DAY = 864e5, WINDOW_DAYS = 14, RETURNING_DAYS = 3;
  const dayOf = (iso) => { const d = new Date(iso); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); }; // local calendar day

  /* `hand` is the side of the body, left or right; the name is from the first version */
  function make({ studentId, hand, area, level, feels = [], areas }, now = new Date()) {
    if (!["left", "right"].includes(hand) || !areas.includes(area) || !LEVELS.includes(level) || !feels.every((f) => FEELS.includes(f))) return null;
    return { id: "b" + now.getTime().toString(36) + Math.random().toString(36).slice(2, 6), studentId, hand, area, level, feels: FEELS.filter((f) => feels.includes(f)), at: now.toISOString(), sharedId: null };
  }

  /* On how many different days, in the two weeks up to this note, was this part noted?
     A part is one whole arm with its hand, or one side of the back: the same trouble often
     moves between neighbouring spots, and counting single spots would miss it.
     limbOf(area) → "arm" or "back". */
  function daysNoted(note, all, limbOf) {
    const end = dayOf(note.at);
    return new Set(all.filter((n) => n.studentId === note.studentId && n.hand === note.hand && limbOf(n.area) === limbOf(note.area))
      .map((n) => dayOf(n.at)).filter((d) => d <= end && d > end - WINDOW_DAYS)).size;
  }

  /* "check": talk it over with a teacher. "grownup": stop, and tell a grown-up too. */
  function flagFor(note, all, limbOf) {
    const days = daysNoted(note, all, limbOf), returning = days >= RETURNING_DAYS;
    const stop = note.level === "severe" || (note.feels || []).some((f) => STOP_FEELS.includes(f));
    return { kind: stop || returning ? "grownup" : "check", returning, days };
  }

  return { LEVELS, FEELS, WINDOW_DAYS, RETURNING_DAYS, make, daysNoted, flagFor };
})();
if (typeof module !== "undefined") module.exports = BodyNotes;

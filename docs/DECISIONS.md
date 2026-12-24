# Decisions

Locked product decisions. Newest first. Change one only with the client's agreement, and record the change here.
Working decisions about tooling and setup live in docs/PROGRESS.md.

## 24 Dec 2026: Scope change, Circles and Beauty Trivia back in scope

Requested by the client (Paula). Planned in docs/BUILD_PLAN.md as tasks 4.6 and 4.7; tables in docs/DATA_MODEL.md; store rules in docs/COMPLIANCE.md.

### Welcome survey content is locked
- The welcome survey's questions, their order and their copy are the client's content, as in her prototype.
- They must never be rewritten, reworded, reordered, merged or trimmed.
- Only the step counter is fixed (the prototype shows "Question x of 6"; it must match the real number of steps).
- Note for task 3.1: the current static shell (task 1.1) uses the skin step from the design PDF (five options, different helper text). The prototype's intake has seven skin options and its own wording. Under this decision the prototype's text wins; task 3.1 uses it verbatim.

### Circles (the members section)
- A feed per circle, with replies and reactions. No direct messages in v1.
- Text only in v1: no images, video, voice or links previews.
- Members post under a nickname. Their name, email and photo are never shown in Circles.
- Circles never expose health answers or any survey answer.
- Circles require a paid plan. This is enforced on the server (RLS and Edge Functions), not only in the app.
- Reporting, blocking, a moderation queue, community rules acceptance and a takedown contact ship with Circles (docs/COMPLIANCE.md).

### Beauty Trivia
- Part of Trivia is free; the rest requires a paid plan, enforced on the server.
- The prototype's trivia tokens (unlocks earned per payment) are simplified to plan-based access: a paid plan opens the paid questions. **To confirm with Paula.**

### Still out of scope
AI Insights, share as picture, PayPal, iOS, languages other than English, salon booking with time slots, beauty team.

## Open questions from this change
1. Who creates circles: only admins (fixed topics), or members too?
2. Can a paid member join any circle, or are some invite only?
3. Nicknames: chosen freely (with a uniqueness and profanity check), or suggested by the app?
4. Moderation: who moderates (Paula, staff), and how fast must a report be handled?
5. Does a post hide for everyone automatically after a number of reports, or only after a moderator decides?
6. Which trivia questions are free, and how many?
7. What happens to a member's posts when her plan lapses: kept and read only, or hidden?

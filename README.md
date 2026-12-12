# Wanderwords: English journeys (B1 → C1)

Live: **https://edengut.github.io/wanderwords/** — a static web app for 50-minute private English lessons, built around real events, real photographs and one student.

**Where it stands (12 Dec 2026):** 11 lessons written and landed, all marked `done` in the data. Every lesson has its own theme, word list, reading, practice items and speaking task. The newest work is the C1 layer: a writing gate (L11), an embedded video listening (L11), the student inbox and a playable game built from the student's own homework.

- **Teacher** (password): 50-minute plan with a phase timer, teacher notes per stage, answer keys, the listening script and a flight log (a lesson's "landed" state comes from the data, not a tick). The timer compacts to a one-row strip on phones.
- **Student:** photo warm-ups, new words (guess, then tap for the meaning), reading, listening (teacher recording or an official YouTube clip), a live subscription price menu, grammar cards, gap-fill, key-word transformations, a correction task, a **writing task with a model and four criteria**, a matching quiz with a score, speaking questions, useful phrases, tasks and spaced-repetition flashcards.
- **Inbox** (✉ in the header): one real message from "K8 Games", built from the lesson-8 homework, whose *Try now* button opens **GGG — grand, grand, grand** at `#/game`: the student's own clicker design, playable, with his rules, his wording and his achievements, plus a cell-lattice city that grows and splits as he clicks.

Progress is saved in the browser (localStorage) on the device where it was saved. There is no build step and no server-side code.

## Lessons and levels

| # | Lesson | Level | Grammar / function focus |
|---|---|---|---|
| 1 | Places that take your breath away | B1→B2 | describing places, experiences |
| 2 | Ciao, Italia! Have you ever…? | B1→B2 | present perfect vs past simple |
| 3 | Germany: what do you remember? | B1→B2 | memory language, `I expected… but…` |
| 4 | Technology: your life on a screen | B2→B2+ | opinion + reason + example, cause & result |
| 5 | 2040: upgrade or overload? | B2→C1 | word formation, hedging, concession |
| 6 | Twelve seconds that changed the world | B2→C1 | narrative tenses, passive |
| 7 | When the ground moves | B2→C1 | inversion, formal obligation, conditionals |
| 8 | How a city gets built | B2→C1 | passive of process, chronology, comparison |
| 9 | You own the car. Who owns the seat? | B2→C1 | relative and participle clauses, double comparatives |
| 10 | Not quite as planned | B2→C1 | future in the past, correction of a report |
| 11 | An art grant for baby geniuses | B2→C1 | cleft sentences, nominalisation, application writing |

Assessed honestly, the course runs **B1 → upper-B2/light C1**. L1–L4 are B1/B1+ input; L5's input was re-cut to match its C1 tasks; L9–L11 are B2+ reading with C1-level tasks.

## What is used from Eden's PDFs

See **`COVERAGE.md`** — every section of the five source PDFs, marked used / partly used / not used, plus the lesson-by-lesson record.

Still unused, in order of value for future lessons:

- Travel vocabulary §2 (types of travel and holidays) and §7 (phrases for B2 speaking).
- Six phrasal verbs from §6: look around, take off, pick up, drop off, get away, turn back.
- Conversation questions §4 (hypotheticals — a second-conditional lesson) and §5 (deeper opinions).
- The Barcelona trip, saved for later.
- The matching-quiz PDF as an end-of-course review test.

## Known gaps (next work, ranked)

1. **Listening recordings.** L7, L8 and L10 still run on the teacher reading the script aloud; scripts are in `audio/SCRIPTS.md`. L11 uses an embedded video instead.
2. **L4 is under-levelled.** It declares B2 but reads B1+; its three rule cards are never drilled. Raise the input and drill the passive and word families.
3. **The write gate exists only in L11.** Retro-fit a writing task to L6, L8 and L9 where the homework already asks for a text.
4. **Reading gates have no in-app comprehension check** in most lessons; the questions live in the speaking gate.
5. **No course-level progress screen**; the student sees ticks, scores and card boxes per lesson only.
6. **Video playback unverified on a physical phone** (L11's clip). Headless browsers refuse it; oEmbed confirms the video is public.

## Run it locally

```
python3 serve.py 8788
```

Open http://localhost:8788 — the keep-alive server matters, because `python3 -m http.server` drops connections and makes photo-heavy pages flicker.

## Deploy

GitHub Pages serves `main` at the repo root: **https://edengut.github.io/wanderwords/**. Push to `main` and the site rebuilds in about a minute. All paths are relative, so it works from any repo name. Anyone with the link can open the site; `noindex` asks search engines not to list it. The teacher password only hides the teacher view from the student — it is not real security, and the code is visible to anyone who can see the repo.

## How the content is stored

| Path | Holds | Loaded |
|---|---|---|
| `data/index.js` | every lesson's menu entry and word list | always (~30 KB) |
| `data/lessons/l<N>.js` | one lesson's reading, tasks, phases, homework | only when that lesson opens (4–24 KB) |
| `data/inbox.js` | the student's mail (sender, subject, body, one action) | always |
| `data/game.js` | the GGG build | only on `#/game` |
| `themes/<name>.css` | one lesson's look | always, scoped to `body.<name>` |
| `img/`, `audio/` | photographs and recordings | on demand |

## Change things

- **Add a lesson:** one object in `data/index.js` (menu + words) and one body file `data/lessons/l<N>.js`. Phases must total 50 minutes. Every word in `groups` reaches the practice page (`#/cards`) and the flashcard deck automatically.
- **Add a theme:** one file `themes/<name>.css` + one `<link>` in `index.html` + a `THEME_FONTS` entry in `app.js` if it needs new fonts. Every rule is scoped to `body.<name>`, so themes cannot leak into each other.
- **Add photos:** put the file in `img/`, then `img: "img/…"` on a `warmup` item. Tapping it opens a full-screen viewer. Keep images public-domain or CC0 (credits in `img/CREDITS.md`) and under ~250 KB.
- **Add a task type:** one render function in `app.js` + one entry in the `gates` list of `renderStudentLesson` (+ its answer key on the teacher page) + the key in `GATES` in `tools/validate-lessons.js`; that is all `transform`, `listen`, `pay`, `edit` and `write` needed.
- **Add mail:** one object in `data/inbox.js`. Read state is per device; the header dot follows it.
- **Change the game:** `data/game.js` holds the GGG build; keep the student's mechanics and wording.
- **Password:** `TEACHER_PASS` in `app.js` is `btoa("your password")` in lowercase (login ignores case). Run `btoa("newpass")` in the browser console to get a new value.

## Checks before pushing

```
node tools/validate-lessons.js
node tools/check-site.js http://localhost:8788
```

The first verifies the data contract: phases add up to 50 minutes, every drill and transformation answer is among its options, referenced images/audio/theme files exist, no duplicate words, the write model is shorter than its target, `listen.video` is a real YouTube id, and the index matches the lesson bodies. The second checks that every file the site needs returns 200 and is non-empty. Rendering, console errors and accessibility need a browser — `rui probe` and `rui flow` are what this project uses.

Full authoring rules are in `CLAUDE.md`.

## Map of the build

`architecture.svg` — one page showing the file layout, the runtime, the lesson data contract, where the course stands, what a change costs, and the known limits.

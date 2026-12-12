// Single-page app with hash routes (works on GitHub Pages: no server, relative paths only):
//   #/                 home (Teacher / Student)
//   #/teacher[/N]      password → lesson list → 50-minute plan with timer, notes
//   #/student[/N]      lesson list → warm-up, words, quiz, questions, phrases, flashcards
//   #/cards            all-words flashcards

// Not real security on a static site: it only keeps the student out of the teacher view.
const TEACHER_PASS = "a2luZXRz"; // btoa of the lowercase password (login ignores case)

const $app = document.getElementById("app");
const $who = document.getElementById("who");
// Prefixed keys: all repos under one github.io account share the same localStorage.
const store = {
  // Wrong-shaped values (e.g. a string where an object is expected) fall back to the default too.
  get: (k, d) => {
    try {
      const v = JSON.parse(localStorage.getItem("travel:" + k));
      return v !== null && typeof v === typeof d && Array.isArray(v) === Array.isArray(d) ? v : d;
    } catch { return d; }
  },
  // Private mode or a full quota must not break the lesson; progress is best-effort.
  set: (k, v) => { try { localStorage.setItem("travel:" + k, JSON.stringify(v)); } catch {} },
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const lesson = (n) => LESSONS.find((l) => l.n === Number(n));
const wordsOf = (l) => l.groups.flatMap((g) => g.words);
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);

let timer = null;

// Fonts a theme needs beyond the shared set in index.html. Loaded once, on first use.
const THEME_FONTS = {
  germany: "family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800",
  future: "family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800",
  wright: "family=Rye&family=Special+Elite&family=Bitter:wght@400;600;700",
  seismic: "family=Archivo+Black&family=IBM+Plex+Mono:wght@400;600",
  vice: "family=Audiowide&family=JetBrains+Mono:wght@400;700",
  vault: "family=Bebas+Neue",
  apollo: "family=Chakra+Petch:wght@500;600;700",
};
const loadedFonts = new Set();
function loadThemeFonts(name) {
  const spec = THEME_FONTS[name];
  if (!spec || loadedFonts.has(name)) return;
  loadedFonts.add(name);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${spec}&display=swap`;
  document.head.appendChild(link);
}

// Lesson bodies load on demand: data/index.js holds the menu, the decks and the word
// lists (~30 KB); data/lessons/lN.js holds one lesson's reading, tasks and phases.
const bodyCache = new Map();
function loadLessonBody(n) {
  if (bodyCache.has(n)) return bodyCache.get(n);
  const promise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `data/lessons/l${n}.js`;
    script.onload = () => {
      const body = (window.LESSON_CONTENT || {})[n];
      body ? resolve({ ...lesson(n), ...body }) : reject(new Error(`lesson ${n} has no body`));
    };
    script.onerror = () => reject(new Error(`could not load lesson ${n}`));
    document.head.appendChild(script);
  });
  bodyCache.set(n, promise);
  return promise;
}

let routeToken = 0;
async function route() {
  clearInterval(timer?.tick);
  timer = null;
  clearInterval(window.__gggTick);
  document.body.classList.remove("game-on");
  const token = ++routeToken;
  const [, role, a] = location.hash.replace(/^#/, "").split("/");
  const teacher = (() => { try { return sessionStorage.getItem("travel-teacher") === "1"; } catch { return false; } })();
  $who.textContent = role === "teacher" ? "CREW" : role ? "PASSENGER" : "BOARDING";
  updateInboxDot();
  const inboxBtn = document.querySelector(".inbox-btn");
  if (inboxBtn) inboxBtn.hidden = role === "teacher";
  window.scrollTo(0, 0);
  const theme = (a && ["teacher", "student"].includes(role) && lesson(a)?.theme) || "";
  document.body.className = theme;
  loadThemeFonts(theme);
  if (role === "teacher") {
    if (!teacher) return renderLogin();
    return a ? showLesson(a, "teacher", token) : renderList("teacher");
  }
  if (role === "student") return a ? showLesson(a, "student", token) : renderList("student");
  if (role === "cards") return renderAllCards();
  if (role === "inbox") return renderInbox(a);
  if (role === "game") return loadGame(token);
  renderHome();
}

// Show one lesson: paint a light header, fetch the body, then render the full view.
async function showLesson(n, role, token) {
  const stub = lesson(n);
  if (!stub) return renderList(role);
  $app.innerHTML = `<p class="kicker">Flight WW-${String(stub.n).padStart(3, "0")}</p>
    <h1 class="page">${esc(stub.title)}</h1>
    <p class="lead">Loading the lesson…</p>`;
  try {
    const full = await loadLessonBody(stub.n);
    if (token !== routeToken) return; // the user moved on while it was loading
    role === "teacher" ? renderTeacherLesson(full) : renderStudentLesson(full);
  } catch (err) {
    if (token !== routeToken) return;
    $app.innerHTML = `<div class="box"><b>This lesson could not be loaded.</b><br>${esc(err.message)}</div>
      <div class="row" style="margin-top:12px"><a class="btn ghost" href="#/${role}">← All flights</a></div>`;
  }
}

function renderHome() {
  $app.innerHTML = `
    <section class="hero">
      <p class="kicker">Now boarding · B1 → C1</p>
      <h1>Wander<span>words</span></h1>
      <p>Your English journey, one destination at a time. Choose your seat.</p>
    </section>
    <div class="home">
      ${pass("#/teacher", "teacher", "CREW", "Teacher", "Flight plan · timer · notes", "🧑‍✈️")}
      ${pass("#/student", "student", "PASSENGER", "Student", "Words · quiz · talk · cards", "🧳")}
    </div>`;
}

// A boarding-pass link: main part + tear-off stub.
// The route marker is the plane by default; a lesson may carry a dot-morph instead
// (l.routeIcon): 20 dots that reshape through six silhouettes, random order. Used on the lesson
// ticket only — the lesson list keeps the plane, so the menu stays calm.
function vehicleMark(icon) {
  return icon
    ? `<span class="pass-line has-vehicle" aria-hidden="true"><svg class="dot-morph" data-dots viewBox="0 0 60 34" role="img" aria-label="Scooter, glasses, bowl cut, guitar, rocket, cassette"><title>Scooter, glasses, bowl cut, guitar, rocket, cassette</title></svg></span>`
    : `<span class="pass-line">✈</span>`;
}

// Six silhouettes, each exactly twenty dots arranged as closed contours. Every contour is a
// shape that reads when filled: solid icons with holes cut by even-odd (glasses lenses stay solid,
// a rocket window, a guitar sound hole and cassette reels become holes).
const DOT_SHAPES = [
  [ // scooter: rear wheel, front wheel, deck, stem+bar, seat
    [[14,19],[20,25],[14,31],[8,25]],
    [[42,19],[48,25],[42,31],[36,25]],
    [[16,22],[37,22],[37,27],[16,27]],
    [[33,23],[39,10],[43,10],[38,27]],
    [[19,15],[27,15],[27,19],[19,19]]
  ],
  [ // glasses: two solid lenses, bridge
    [[8,10],[14,10],[17,13],[14,16],[8,16],[5,13],[5,11],[7,10]],
    [[28,10],[34,10],[37,13],[34,16],[28,16],[25,13],[25,11],[27,10]],
    [[17,12],[25,12],[25,14],[17,14]]
  ],
  [ // bowl cut: one solid dome with a straight fringe and side flaps
    [[12,30],[10,22],[12,15],[17,9],[24,7],[31,7],[38,9],[43,15],[45,22],[43,30],[41,27],[38,31],[34,27],[30,31],[26,27],[22,31],[18,27],[14,31],[12,30],[12,30]]
  ],
  [ // guitar: body (hole cut), neck, headstock
    [[18,14],[13,19],[14,24],[18,28],[24,28],[29,24],[30,18],[25,13]],
    [[20,18],[23,21],[20,24],[17,21]],
    [[28,17],[38,8],[41,10],[30,20]],
    [[38,6],[42,5],[44,9],[40,10]]
  ],
  [ // rocket: nose+body (window cut), two fins
    [[30,2],[26,10],[25,20],[26,26],[27,28],[30,30],[33,28],[34,26],[35,20],[34,10]],
    [[25,20],[21,29],[26,28]],
    [[35,20],[39,29],[34,28]],
    [[30,12],[33,15],[30,18],[27,15]]
  ],
  [ // cassette: shell, two reel holes, label
    [[10,8],[50,8],[50,26],[38,26],[36,22],[24,22],[22,26],[10,26]],
    [[22,11],[26,15],[22,19],[18,15]],
    [[38,11],[42,15],[38,19],[34,15]],
    [[24,23],[36,23],[36,25],[24,25]]
  ]
];
const DOT_STEPS = 8, DOT_HOLD = 900, DOT_MOVE = 700;
const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function mountDotMorph(root = $app) {
  const host = root.querySelector("[data-dots]");
  if (!host || host.dataset.mounted) return;
  host.dataset.mounted = "1";
  const NS = "http://www.w3.org/2000/svg";
  // Flatten each shape's contours into one 20-point list: dots keep a stable identity across shapes.
  const shapes = DOT_SHAPES.map((contours) => contours.flat());
  const ink = document.createElementNS(NS, "g");
  ink.setAttribute("class", "dot-outline");
  ink.setAttribute("fill-rule", "evenodd");
  host.appendChild(ink);
  const dots = shapes[0].map(() => {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("r", "1.4");
    host.appendChild(c);
    return c;
  });
  let drawn = -1;
  const outline = (shape) => {
    if (drawn === shape) return;
    drawn = shape;
    ink.textContent = "";
    DOT_SHAPES[shape].forEach((contour) => {
      if (contour.length < 3) return;
      const d = contour.map(([x, y], n) => `${n ? "L" : "M"}${x} ${y}`).join(" ") + " Z";
      const pathEl = document.createElementNS(NS, "path");
      pathEl.setAttribute("d", d);
      ink.appendChild(pathEl);
    });
  };
  const place = (i, a, b, t) => {
    dots[i].setAttribute("cx", (a[0] + (b[0] - a[0]) * t).toFixed(2));
    dots[i].setAttribute("cy", (a[1] + (b[1] - a[1]) * t).toFixed(2));
  };
  shapes[0].forEach((p, i) => place(i, p, p, 0));
  if (prefersStill()) { outline(0); ink.classList.add("on"); return; }
  // Random next shape, never the same twice in a row. Finite: DOT_STEPS moves, then it rests.
  const rnd = (not) => {
    let n = Math.floor(Math.random() * shapes.length);
    if (n === not) n = (n + 1 + Math.floor(Math.random() * (shapes.length - 1))) % shapes.length;
    return n;
  };
  let cur = 0, next = rnd(0), curSlot = -1;
  const start = performance.now();
  const total = DOT_STEPS * (DOT_MOVE + DOT_HOLD);
  const step = (now) => {
    const t = Math.max(0, now - start);
    if (t >= total) {
      shapes[next].forEach((p, i) => place(i, p, p, 0));
      outline(next); ink.classList.add("on");
      return;
    }
    const slot = Math.floor(t / (DOT_MOVE + DOT_HOLD));
    if (slot !== curSlot) { curSlot = slot; cur = next; next = rnd(cur); }
    const k = t % (DOT_MOVE + DOT_HOLD);
    const ease = Math.min(k / DOT_MOVE, 1), soft = ease * ease * (3 - 2 * ease);
    shapes[cur].forEach((p, i) => place(i, p, shapes[next][i], soft));
    if (k >= DOT_MOVE) { outline(next); ink.classList.add("on"); }
    else ink.classList.remove("on");
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function pass(href, cls, label, title, sub, icon, from = "B1", to = "B2", routeIcon) {
  return `<a class="pass ${cls}" href="${href}">
    <div class="pass-main">
      <div class="pass-top"><span>${label}</span><span>WANDERWORDS AIR</span></div>
      <div class="pass-route"><b>${from}</b>${vehicleMark(routeIcon)}<b>${to}</b></div>
      <h2>${esc(title)}</h2><p>${esc(sub)}</p>
    </div>
    <div class="pass-stub"><div class="pass-icon">${icon}</div><div class="barcode"></div></div>
  </a>`;
}

function renderLogin() {
  $app.innerHTML = `
    <form class="login">
      <div class="login-icon">🛂</div>
      <h1>Crew only</h1>
      <p class="muted">Show your crew pass to continue.</p>
      <input type="password" placeholder="Password" autofocus>
      <div class="err"></div>
      <button>Board</button>
    </form>`;
  const form = $app.querySelector("form");
  form.onsubmit = (e) => {
    e.preventDefault();
    if (btoa(form.querySelector("input").value.trim().toLowerCase()) === TEACHER_PASS) {
      try { sessionStorage.setItem("travel-teacher", "1"); } catch {}
      route();
    } else form.querySelector(".err").textContent = "Access denied: wrong password";
  };
}

function renderList(role) {
  // Landed is a data fact, not device state: only data/index.js `done: true` counts,
  // so every device shows the same schedule.
  const landedSet = new Set(LESSONS.filter((l) => l.done).map((l) => l.n));
  const landed = (n) => landedSet.has(n);
  const count = landedSet.size;
  $app.innerHTML = `
    <p class="kicker">${role === "teacher" ? "Crew schedule" : "My trips"}</p>
    <h1 class="page">${role === "teacher" ? "Choose a flight" : "Where are we going?"}</h1>
    <p class="lead">50-minute lessons · B1 → C1. ${role === "student"
      ? `<a href="#/cards">Practise all words →</a>`
      : `${count}/${LESSONS.length} landed.`}</p>
    <div class="home">
      ${LESSONS.map((l) => pass(`#/${role}/${l.n}`, landed(l.n) ? "done" : "", `FLIGHT WW-${String(l.n).padStart(3, "0")}`,
        l.title, `${wordsOf(l).length} words · ${l.phaseCount || 0} gates · 50 min`, landed(l.n) ? "✅" : l.icon || "🌍", l.from, l.to)).join("")}
    </div>`;
}

// ---------- Inbox ----------
// Read state is per device; the dot in the header follows it.
const mailRead = () => store.get("mailRead", []);
function updateInboxDot() {
  const dot = document.querySelector("[data-inbox-dot]");
  if (!dot) return;
  const unread = (window.INBOX || []).filter((m) => m.unread && !mailRead().includes(m.id)).length;
  dot.hidden = unread === 0;
  dot.textContent = unread > 1 ? String(unread) : "";
}

function renderInbox(id) {
  if (id) {
    const mail = (window.INBOX || []).find((m) => m.id === id);
    if (!mail) return renderInbox();
    const read = mailRead();
    if (!read.includes(mail.id)) { store.set("mailRead", [...read, mail.id]); updateInboxDot(); }
    $app.innerHTML = `
      <p class="kicker">Inbox</p>
      <article class="mail-open">
        <header class="mail-head">
          <b>${esc(mail.subject)}</b>
          <span>${esc(mail.from)} · ${esc(mail.address)} · ${esc(mail.date)}</span>
        </header>
        ${mail.body.map((p) => `<p>${esc(p)}</p>`).join("")}
        ${mail.action ? `<a class="btn" href="${esc(mail.action.href)}">${esc(mail.action.label)}</a>` : ""}
      </article>
      <div class="row" style="margin-top:16px"><a class="btn ghost" href="#/inbox">← All mail</a></div>`;
    return;
  }
  const read = mailRead();
  $app.innerHTML = `
    <p class="kicker">Inbox</p>
    <h1 class="page">✉ Your mailbox</h1>
    <p class="lead">${(window.INBOX || []).length} message${(window.INBOX || []).length === 1 ? "" : "s"}. Real mail, from people who read your work.</p>
    <div class="mail-list">
      ${(window.INBOX || []).map((m) => `
        <a class="mail ${m.unread && !read.includes(m.id) ? "unread" : ""}" href="#/inbox/${esc(m.id)}">
          <span class="mail-from">${esc(m.from)}</span>
          <b>${esc(m.subject)}</b>
          <span class="mail-preview">${esc(m.preview)}</span>
          <span class="mail-date">${esc(m.date)}</span>
        </a>`).join("")}
    </div>
    <div class="row" style="margin-top:24px"><a class="btn ghost" href="#/student">← My lessons</a></div>`;
}

// The game is its own script, fetched only when the route asks for it.
function loadGame(token) {
  $app.innerHTML = `<p class="kicker">K8 Games</p><h1 class="page">GGG</h1><p class="lead">Loading the build…</p>`;
  const ready = () => {
    if (token !== routeToken) return;
    document.body.classList.add("game-on");
    window.GGG_GAME($app, store);
  };
  if (window.GGG_GAME) return ready();
  const script = document.createElement("script");
  script.src = "data/game.js";
  script.onload = ready;
  script.onerror = () => {
    if (token !== routeToken) return;
    $app.innerHTML = `<div class="box"><b>The build could not be loaded.</b></div>`;
  };
  document.head.appendChild(script);
}

function navLinks(role, l) {
  const prev = lesson(l.n - 1), next = lesson(l.n + 1);
  return `<div class="row" style="margin-top:24px">
    ${prev ? `<a class="btn ghost" href="#/${role}/${prev.n}">← Flight ${prev.n}</a>` : ""}
    <a class="btn ghost" href="#/${role}">All flights</a>
    ${next ? `<a class="btn ghost" href="#/${role}/${next.n}">Flight ${next.n} →</a>` : ""}
  </div>`;
}

// ---------- Shared lesson blocks ----------

// A photo frame that opens the full-screen viewer on tap.
const photoFrame = (src, caption, credit) => `<div class="pc-img pc-zoom" tabindex="0" role="button" aria-label="Enlarge photo: ${esc(caption)}" data-photo="${esc(src)}" data-caption="${esc(caption)}"${credit ? ` data-credit="${esc(credit)}"` : ""}><img src="${esc(src)}" alt="" loading="lazy"></div>`;

// A warm-up card: a photo (tappable to enlarge) or an emoji scene, plus its caption.
function warmupCard(p, i) {
  return `<figure class="postcard p${i}">
    ${p.img ? photoFrame(p.img, p.caption, p.credit) : `<div class="pc-img">${p.icon}</div>`}
    <figcaption><span class="pc-hand">Greetings from…</span>${esc(p.caption)}</figcaption>
    <div class="pc-stamp">${p.stamp || (i ? "🐚" : "🏛️")}</div></figure>`;
}
const warmupHtml = (l) => `<div class="postcards">${l.warmup.map(warmupCard).join("")}</div>`;

// A case-study story: real events told as a narrative, with photographs.
const storyHtml = (l) => `<div class="reading story"><h3>${esc(l.story.title)}</h3>
  ${l.story.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}
  ${l.story.photos ? `<div class="story-photos">${l.story.photos.map((p) => `<figure class="story-photo">${photoFrame(p.img, p.caption, p.credit)}<figcaption>${esc(p.caption)}</figcaption></figure>`).join("")}</div>` : ""}</div>`;

// A numbered stop on the lesson's route.
const gate = (n, title, sub, body) => `<section class="gate">
  <div class="gate-no"><span>GATE</span><b>${n}</b></div>
  <div class="gate-body"><h2>${esc(title)}</h2>${sub ? `<p class="lead">${esc(sub)}</p>` : ""}${body}</div></section>`;

// Words as luggage tags. hideMeaning: tap the tag to flip it and see the meaning.
const vocabHtml = (l, hideMeaning) => l.groups.map((g) => `
  <h3 class="group">${esc(g.name)}</h3>
  <div class="tags">${g.words.map(([w, m, e]) => `
    <div class="tag-card ${hideMeaning ? "" : "open"}" ${hideMeaning ? 'tabindex="0" role="button"' : ""}>
      <div class="tag-hole"></div>
      <div class="tag-w">${esc(w)}</div>
      <div class="tag-e">“${esc(e)}”</div>
      <div class="tag-m">${hideMeaning ? '<span class="tap">Guess, then tap ↻</span>' : ""}<span class="m">${esc(m)}</span></div>
    </div>`).join("")}</div>`).join("");

let qn = 0;
const questionsHtml = (l) => (qn = 0, l.questions.map((s) => `
  <h3 class="group">${esc(s.name)}</h3><div class="bubbles">${s.qs.map((q) => `<div class="bubble"><b>${++qn}</b>${esc(q)}</div>`).join("")}</div>`).join("")
  + `<div class="followups"><span>Keep going:</span>${l.followups.map((f) => `<em>${esc(f)}</em>`).join("")}</div>`);

const phrasesHtml = (l) => `<div class="phrases">${l.phrases.map((p) => `<div class="phrase">💬 ${esc(p)}</div>`).join("")}</div>`;

// Listening: a real recording — the teacher's own, or an official video embedded from YouTube
// (never a downloaded file, and never a synthetic voice). The transcript stays hidden until
// he has answered, so he listens first. With no file or video the teacher reads the script aloud.
const listenHtml = (l) => `<div class="listen">
  ${l.listen.video
    ? `<div class="listen-video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(l.listen.video)}" title="Listening: ${esc(l.listen.title || "video")}" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
       <p class="muted listen-meta">${l.listen.seconds ? `about ${l.listen.seconds} seconds · ` : ""}watch once, without the transcript · <a href="https://www.youtube.com/watch?v=${esc(l.listen.video)}" target="_blank" rel="noopener">open on YouTube</a></p>`
    : l.listen.audio
    ? `<audio controls preload="metadata" src="${esc(l.listen.audio)}"></audio>
       <p class="muted listen-meta">${l.listen.seconds ? `about ${l.listen.seconds} seconds · ` : ""}listen once, without the transcript</p>`
    : `<p class="listen-meta">🎧 Your teacher reads this aloud. Put the phone down and listen.</p>`}
  <ol class="listen-qs">${l.listen.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ol>
  <details class="listen-script"><summary>Show the transcript — only after you have answered</summary>
    ${l.listen.script.map((p) => `<p>${esc(p)}</p>`).join("")}
  </details>
</div>`;

const readingHtml = (l) => `<div class="reading"><h3>${esc(l.reading.title)}</h3>
  ${l.reading.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`;

// Money bin: a subscription menu with a live total. Nothing is saved — the bill is the talking point.
// Each item is a "switch" (already fitted in the car) or a "service" (costs the company every month).
const payHtml = (l) => `<div class="pay">
  <h3>${esc(l.pay.title)}</h3>
  <p class="pay-lead">${esc(l.pay.note)}</p>
  <div class="pay-list">${l.pay.items.map(([name, price, kind, note]) => `
    <label class="pay-item"><input type="checkbox" data-price="${price}" data-kind="${esc(kind)}">
      <span class="pay-name">${esc(name)}<em>${esc(note)}</em></span>
      <span class="pay-price">$${price}<small>/mo</small></span>
      <span class="pay-kind ${esc(kind)}">${kind === "switch" ? "switch" : "service"}</span></label>`).join("")}</div>
  <div class="pay-total">
    <div><small>PER MONTH</small><b data-total="month">$0</b></div>
    <div><small>OVER 3 YEARS</small><b data-total="three">$0</b></div>
    <div><small>SWITCHES / SERVICES</small><b data-total="kinds">0 / 0</b></div>
  </div>
</div>`;

// Select quiz. sections: [{name, items: [[label, answer, options]]}]. key: where the best score is saved.
function quiz(root, sections, key) {
  let n = 0;
  root.innerHTML = `<div class="quiz passport">
    ${sections.map((g) => (g.name ? `<h3 class="group">${esc(g.name)}</h3>` : "") + g.items.map(([w, m, opts]) => `
        <div class="q" data-ans="${esc(m)}"><span>${++n}. <b>${esc(w)}</b></span>
          <select aria-label="Answer ${n}: ${esc(w)}"><option value="">— choose —</option>${opts.map((o) => `<option>${esc(o)}</option>`).join("")}</select><i class="stamp"></i></div>`).join("")).join("")}
    <div class="row" style="margin-top:12px"><button data-act="check">🛂 Stamp my passport</button><button class="ghost" data-act="retry">Try again</button><span class="score"></span></div>
  </div>`;
  root.querySelector('[data-act="check"]').onclick = () => {
    let right = 0;
    root.querySelectorAll(".q").forEach((q) => {
      const ok = q.querySelector("select").value === q.dataset.ans;
      right += ok;
      q.className = "q " + (ok ? "ok" : "bad");
      q.querySelector(".stamp").textContent = ok ? "APPROVED" : "TRY AGAIN";
    });
    root.querySelector(".score").textContent = `${right} / ${n} ${right === n ? "🏆 Perfect flight!" : right >= n * 0.7 ? "✈️ Nice landing!" : "🧭 Keep exploring"}`;
    const best = store.get("quiz", {});
    best[key] = Math.max(best[key] || 0, right);
    store.set("quiz", best);
  };
  root.querySelector('[data-act="retry"]').onclick = () => quiz(root, sections, key);
}

// Matching: options = that group's meanings, shuffled.
const matchSections = (l) => l.groups.map((g) => {
  const opts = shuffle(g.words.map(([, m]) => m));
  return { name: g.name, items: g.words.map(([w, m]) => [w, m, opts]) };
});
const drillSections = (l) => [{ items: l.drill.map(([q, opts, a]) => [q, a, shuffle(opts)]) }];
// Key-word transformations: the prompt keeps the source sentence, the options are full rewrites.
const transformSections = (l) => [{ items: l.transform.map(([q, opts, a]) => [q, a, shuffle(opts)]) }];

const rulesHtml = (l) => `<div class="rules">${l.rules.map((r) => `
  <div class="rule"><h3>${esc(r.title)}</h3><div class="form">${esc(r.form)}</div><p>${esc(r.use)}</p>
    <ul>${r.ex.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></div>`).join("")}</div>`;

// Writing gate: prompt, short model, live word count, the four criteria. The draft stays
// on this device (localStorage), so the teacher page shows the model and the checklist, not his text.
const writeHtml = (l) => `<div class="write">
  <p class="write-prompt">${esc(l.write.prompt)}</p>
  <div class="write-model"><b>Model — ${l.write.model.trim().split(/\s+/).length} words</b><p>${esc(l.write.model)}</p></div>
  <label class="write-field"><span>Your text · <b data-wc>0</b> / ${l.write.words} words</span>
    <textarea rows="9" data-write></textarea></label>
  <ul class="write-check">${l.write.checklist.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
  <p class="muted write-note">Draft saved on this device only.</p>
</div>`;

const answerKey = (items) => `<ol class="box">${items.map(([q, , a]) => `<li>${esc(q)} → <b>${esc(a)}</b></li>`).join("")}</ol>`;

// Teacher key for the money bin: which items are switches and which are services, with the reason.
const payKey = (l) => `<ol class="box">${l.pay.items.map(([name, price, kind, note]) =>
  `<li><b>${esc(name)}</b> · $${price}/mo · <b>${kind === "switch" ? "SWITCH — nothing to run" : "SERVICE — monthly cost"}</b> · ${esc(note)}</li>`).join("")}</ol>`;

// ---------- Teacher ----------

function renderTeacherLesson(l) {
  if (!l) return renderList("teacher");
  const notes = store.get("notes", {});
  const best = store.get("quiz", {})[l.n];
  $app.innerHTML = `
    <p class="kicker">Flight WW-${String(l.n).padStart(3, "0")} · Crew briefing</p>
    <h1 class="page">${esc(l.title)}</h1>
    <div class="box"><b>Mission:</b> ${esc(l.goal)}${best !== undefined ? `<br><b>Best matching score on this device:</b> ${best} / ${wordsOf(l).length}` : ""}</div>
    <div class="timer">
      <div class="clock">50:00</div>
      <div class="now"><div class="pname">Ready for take-off</div>
        <div class="flight"><div class="bar">${l.phases.map((p) => `<span style="flex:${p.min}"></span>`).join("")}</div><div class="plane">✈</div></div></div>
      <button data-act="toggle" aria-label="Start the timer">▶ <span>Take off</span></button>
      <button data-act="next" aria-label="Next gate">Next gate ⏭</button>
      <button data-act="reset" aria-label="Reset the timer">↺</button>
    </div>
    <h2>Flight plan</h2>
    ${l.phases.map((p, i) => `
      <div class="phase" data-i="${i}">
        <h3><span><small>GATE ${i + 1}</small> ${esc(p.name)}</span><span class="min">${p.min} min</span></h3>
        <ul>${p.teacher.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        <div class="stu">🎒 Student sees: ${p.student.map(esc).join(" · ")}</div>
      </div>`).join("")}
    <h2>Warm-up postcards</h2>${warmupHtml(l)}
    ${l.reading ? `<h2>Reading text</h2>${readingHtml(l)}` : ""}
    ${l.story ? `<h2>Case study story</h2>${storyHtml(l)}` : ""}
    ${l.listen ? `<h2>Listening script</h2><div class="box">${l.listen.script.map((p) => `<p>${esc(p)}</p>`).join("")}</div>` : ""}
    ${l.rules ? `<h2>Grammar</h2>${rulesHtml(l)}` : ""}
    ${l.pay ? `<h2>Money bin — switch or service?</h2>${payKey(l)}` : ""}
    ${l.drill ? `<h2>Gap-fill answers</h2>${answerKey(l.drill)}` : ""}
    ${l.transform ? `<h2>Transformation answers</h2>${answerKey(l.transform)}` : ""}
    ${l.edit ? `<h2>Report corrections</h2><p class="muted">${esc(l.edit.note)}</p>${answerKey(l.edit.lines)}` : ""}
    ${l.write ? `<section class="write-key"><h2>Writing task</h2><p class="muted">${esc(l.write.prompt)}</p><div class="box"><b>Model — ${l.write.model.trim().split(/\s+/).length} words:</b> ${esc(l.write.model)}</div><ul class="box">${l.write.checklist.map((c) => `<li>${esc(c)}</li>`).join("")}</ul><p class="muted">His draft is saved on his device: ask him to read it aloud.</p></section>` : ""}
    <h2>Words (${wordsOf(l).length})</h2>${vocabHtml(l, false)}
    <h2>Questions</h2>${questionsHtml(l)}
    <h2>Useful phrases</h2>${phrasesHtml(l)}
    <div class="box"><b>⚡ If he's fast:</b> ${esc(l.challenge)}</div>
    <div class="box"><b>🏠 Homework:</b> ${esc(l.homework)}</div>
    <h2>Flight log</h2>
    <textarea placeholder="Errors to revisit, words he used, what to change…">${esc(notes[l.n] || "")}</textarea>
    ${l.done ? `<div class="box"><b>✅ Landed.</b> Set by <code>done: true</code> in <code>data/index.js</code>.</div>` : ""}
    ${navLinks("teacher", l)}`;

  $app.querySelector("textarea").oninput = (e) => {
    const all = store.get("notes", {});
    all[l.n] = e.target.value;
    store.set("notes", all);
  };
  startTimer(l);
}

function startTimer(l) {
  const total = l.phases.reduce((s, p) => s + p.min, 0) * 60;
  const ends = l.phases.reduce((a, p) => [...a, (a.at(-1) || 0) + p.min * 60], []);
  timer = { elapsed: 0, running: false, since: 0 };
  const el = (s) => $app.querySelector(s);
  const now = () => timer.elapsed + (timer.running ? (Date.now() - timer.since) / 1000 : 0);
  const fmt = (s) => `${s < 0 ? "-" : ""}${String(Math.floor(Math.abs(s) / 60)).padStart(2, "0")}:${String(Math.floor(Math.abs(s) % 60)).padStart(2, "0")}`;

  let lastPhase = -1;
  const draw = () => {
    const t = now();
    let i = ends.findIndex((e) => t < e);
    if (i < 0) i = l.phases.length;
    el(".clock").textContent = fmt(total - t);
    el(".plane").style.left = `${Math.min(t / total, 1) * 100}%`;
    el(".pname").textContent = i < l.phases.length
      ? `${i + 1}. ${l.phases[i].name} — ${fmt(ends[i] - t)} left`
      : "Landed 🛬 Time's up!";
    $app.querySelectorAll(".bar span").forEach((s, k) => (s.className = k < i ? "past" : k === i && t > 0 ? "cur" : ""));
    $app.querySelectorAll(".phase").forEach((p, k) => (p.className = "phase" + (k < i ? " past" : k === i && t > 0 ? " cur" : "")));
    if (i !== lastPhase && t > 0 && i > 0 && timer.running) beep();
    lastPhase = i;
  };
  const setRunning = (on) => {
    if (on === timer.running) return;
    if (on) timer.since = Date.now();
    else timer.elapsed = now();
    timer.running = on;
    const btn = el('[data-act="toggle"]');
    btn.innerHTML = on ? "⏸ <span>Hold</span>" : "▶ <span>Take off</span>";
    btn.setAttribute("aria-label", on ? "Pause the timer" : "Start the timer");
  };
  $app.querySelector(".timer").onclick = (e) => {
    const act = e.target.dataset.act;
    if (act === "toggle") setRunning(!timer.running);
    if (act === "next") {
      const t = now();
      const next = ends.find((x) => x > t + 0.5);
      if (next !== undefined) { timer.elapsed = next; timer.since = Date.now(); }
    }
    if (act === "reset") { setRunning(false); timer.elapsed = 0; lastPhase = -1; }
    draw();
  };
  timer.tick = setInterval(draw, 500);
  draw();
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    o.frequency.value = 880;
    o.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.25);
  } catch {}
}

// ---------- Student ----------

function renderStudentLesson(l) {
  if (!l) return renderList("student");
  const ticks = store.get("ticks", {});
  const tasks = l.phases.flatMap((p) => p.student);
  const g = (k, t, sub) => l.gates?.[k] || [t, sub];
  const gates = [
    [...g("warmup", "Where would you rather be?", "Look at the two postcards. Choose one and say why."), warmupHtml(l)],
    l.reading && [...g("reading", "Reading", "Read once fast, then read again for details."), readingHtml(l)],
    l.pay && [...g("pay", "The money bin", "Tick what you would pay for and watch the total."), payHtml(l)],
    l.story && [...g("story", "Case study", "Read the story. What exactly happened, and why?"), storyHtml(l)],
    l.listen && [...g("listen", "Listening", "Put the phone down and listen once. Then answer, and only then open the transcript."), listenHtml(l)],
    l.rules && [...g("rules", "Grammar check-in", "Read each card and the examples. Notice when we use each form."), rulesHtml(l)],
    [...g("words", "Pack your words", "Read the example on each luggage tag, guess the meaning, then tap the tag to check."), vocabHtml(l, true)],
    l.drill && [...g("drill", "Fill the gaps", "Choose the right form for each sentence. Every right answer gets a stamp."), '<div id="drill"></div>'],
    l.transform && [...g("transform", "Rewrite it", "Same meaning, new shape. Choose the rewrite that keeps the meaning."), '<div id="transform"></div>'],
    l.edit && [...g("edit", "Correct the report", "Every sentence describes the plan as if it were still going to happen. Choose the correction."), `<p class="muted">${esc(l.edit.note)}</p><div id="edit"></div>`],
    l.write && [...g("write", "Write it", "Plan, write, then check your own text against the four criteria."), writeHtml(l)],
    [...g("quiz", "Passport control", "Match each word to its meaning. Every right answer gets a stamp."), '<div id="quiz"></div>'],
    [...g("speak", "Tell me about a trip", "Answer out loud. Use at least 5 new words and talk for 30–60 seconds."), questionsHtml(l)],
    [l.labels?.phrases || "Souvenir phrases", "Take these home and use them when you speak.", phrasesHtml(l)],
  ].filter(Boolean);
  $app.innerHTML = `
    <section class="ticket">
      <div class="ticket-main">
        <div class="pass-top"><span>FLIGHT WW-${String(l.n).padStart(3, "0")}</span><span>BOARDING PASS</span></div>
        <h1>${esc(l.title)}</h1>
        <div class="ticket-route"><div><small>FROM</small><b>${l.from || "B1"}</b></div>${vehicleMark(l.routeIcon)}<div><small>TO</small><b>${l.to || "B2"}</b></div></div>
        <p>🎯 ${esc(l.goal)}</p>
      </div>
      <div class="ticket-stub"><div><small>DURATION</small><b>50 min</b></div><div><small>GATES</small><b>${gates.length}</b></div><div><small>WORDS</small><b>${wordsOf(l).length}</b></div></div>
    </section>
    ${gates.map(([t, sub, body], i) => gate(i + 1, t, sub, body)).join("")}
    <h2>✅ Check-in list</h2>
    <div class="box">
      ${tasks.map((s, i) => {
        const id = `${l.n}-${i}`;
        return `<label class="task ${ticks[id] ? "checked" : ""}"><input type="checkbox" data-id="${id}" ${ticks[id] ? "checked" : ""}><span>${esc(s)}</span></label>`;
      }).join("")}
    </div>
    <div class="box"><b>⚡ Challenge:</b> ${esc(l.challenge)}</div>
    <div class="box"><b>🏠 Homework:</b> ${esc(l.homework)}</div>
    <h2>${l.labels?.cards || "🃏 Postcard flashcards"}</h2><div id="cards"></div>
    ${navLinks("student", l)}`;

  $app.querySelectorAll(".tag-card[role=button]").forEach((t) => {
    t.onclick = () => t.classList.toggle("open");
    t.onkeydown = (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), t.click());
  });
  $app.querySelectorAll(".task input").forEach((cb) => (cb.onchange = () => {
    const all = store.get("ticks", {});
    all[cb.dataset.id] = cb.checked;
    store.set("ticks", all);
    cb.closest(".task").classList.toggle("checked", cb.checked);
  }));
  const pay = $app.querySelector(".pay");
  if (pay) {
    const draw = () => {
      const picked = [...pay.querySelectorAll("input:checked")].map((i) => ({ price: Number(i.dataset.price), kind: i.dataset.kind }));
      const month = picked.reduce((s, x) => s + x.price, 0);
      const switches = picked.filter((x) => x.kind === "switch").length;
      pay.querySelector('[data-total="month"]').textContent = `$${month}`;
      pay.querySelector('[data-total="three"]').textContent = `$${month * 36}`;
      pay.querySelector('[data-total="kinds"]').textContent = `${switches} / ${picked.length - switches}`;
    };
    pay.onchange = draw;
    draw();
  }
  const draft = $app.querySelector("[data-write]");
  if (draft) {
    const drafts = store.get("drafts", {});
    const wc = $app.querySelector("[data-wc]");
    const count = () => (wc.textContent = draft.value.trim() ? draft.value.trim().split(/\s+/).length : 0);
    draft.value = drafts[l.n] || "";
    count();
    draft.oninput = () => {
      count();
      const all = store.get("drafts", {});
      all[l.n] = draft.value;
      store.set("drafts", all);
    };
  }
  quiz($app.querySelector("#quiz"), matchSections(l), l.n);
  if (l.drill) quiz($app.querySelector("#drill"), drillSections(l), `${l.n}-drill`);
  if (l.transform) quiz($app.querySelector("#transform"), transformSections(l), `${l.n}-transform`);
  if (l.edit) quiz($app.querySelector("#edit"), [{ items: l.edit.lines.map(([q, opts, a]) => [q, a, shuffle(opts)]) }], `${l.n}-edit`);
  const review = LESSONS.filter((x) => x.n < l.n).flatMap(cardsFor).filter((x) => studied(x) && isDue(x)).sort((a, b) => cardState(a.w).due - cardState(b.w).due).slice(0, 10);
  flashcards($app.querySelector("#cards"), [...cardsFor(l), ...review]);
  mountDotMorph($app);
}

const cardsFor = (l) => wordsOf(l).map(([w, m, e]) => ({ w, m, e, src: l.title }));

function renderAllCards() {
  $app.innerHTML = `
    <p class="kicker">Souvenir shop</p><h1 class="page">🃏 Practise words</h1>
    <p class="muted">Cards you know come back less often. Cards you miss come back soon.</p>
    <div class="row">
      <button data-k="all">All words</button>
      <button class="ghost" data-k="due">Due today</button>
      ${LESSONS.map((l) => `<button class="ghost" data-k="${l.n}">${l.n}. ${esc(l.title)}</button>`).join("")}
    </div>
    <div id="cards"></div>
    <div class="row" style="margin-top:24px"><a class="btn ghost" href="#/student">← My lessons</a></div>`;
  const due = () => LESSONS.flatMap(cardsFor).filter((x) => studied(x) && isDue(x)).sort((a, b) => cardState(a.w).due - cardState(b.w).due).slice(0, 30);
  const pick = (k) => {
    $app.querySelectorAll(".row button").forEach((b) => b.classList.toggle("ghost", b.dataset.k !== k));
    flashcards($app.querySelector("#cards"), k === "all" ? LESSONS.flatMap(cardsFor) : k === "due" ? due() : cardsFor(lesson(k)));
  };
  $app.querySelector(".row").onclick = (e) => e.target.dataset.k && pick(e.target.dataset.k);
  pick(due().length ? "due" : "all");
}

// Leitner boxes: box 0..5, next review after DAYS[box] days.
const DAYS = [0, 1, 2, 4, 8, 16];
const cardState = (w) => store.get("cards", {})[w] || { box: 0, due: 0 };
const isDue = (x) => cardState(x.w).due <= Date.now();
const studied = (x) => x.w in store.get("cards", {});
function grade(w, ok) {
  const all = store.get("cards", {});
  const box = ok ? Math.min((all[w]?.box ?? 0) + 1, DAYS.length - 1) : 0;
  all[w] = { box, due: Date.now() + DAYS[box] * 864e5 };
  store.set("cards", all);
}

function flashcards(root, words) {
  const deck = shuffle(words.map((x) => ({ ...x })));
  let flipped = false, right = 0;
  const total = deck.length;
  const draw = () => {
    if (!deck.length) {
      root.innerHTML = `<div class="flash"><div class="card"><div class="w">🎉</div><div class="m">${total ? `Done! ${right}/${total} right first time.` : "Nothing due right now. Learn new words in a lesson, or come back later."}</div></div></div>`;
      return;
    }
    const c = deck[0];
    root.innerHTML = `
      <div class="flash">
        <p class="muted" style="text-align:center">${deck.length} left · tap the card to flip</p>
        <div class="card" role="button" tabindex="0" aria-label="Flip card">${flipped
          ? `<div class="m">${esc(c.m)}</div>${c.e ? `<div class="e">"${esc(c.e)}"</div>` : ""}`
          : `<div class="w">${esc(c.w)}</div><div class="muted">${esc(c.src)}</div>`}</div>
        <div class="fbtns"${flipped ? "" : " hidden"}><button class="again">✗ Again</button><button class="good">✓ Got it</button></div>
      </div>`;
    root.querySelector(".card").onclick = () => { flipped = !flipped; draw(); root.querySelector(".card")?.focus({ preventScroll: true }); };
    root.querySelector(".card").onkeydown = (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), e.target.click());
    if (flipped) {
      root.querySelector(".again").onclick = () => { grade(c.w, false); c.missed = true; deck.push(deck.shift()); flipped = false; draw(); root.querySelector(".card")?.focus({ preventScroll: true }); };
      root.querySelector(".good").onclick = () => { if (!c.missed) right++; grade(c.w, true); deck.shift(); flipped = false; draw(); root.querySelector(".card")?.focus({ preventScroll: true }); };
    }
  };
  draw();
}

// Tap a postcard photo to open it full-screen; tap again (or press Esc) to close.
function openPhoto(src, caption, credit) {
  if (document.querySelector(".lightbox")) return;
  const opener = document.activeElement;
  const box = document.createElement("div");
  box.className = "lightbox";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", caption || "Photo");
  box.tabIndex = -1;
  box.innerHTML = `<button class="lb-close" type="button" aria-label="Close photo">✕</button>
    <figure><img src="${esc(src)}" alt=""><figcaption>${esc(caption)}<span>${credit ? `${esc(credit)} · ` : ""}TAP OR CLICK TO CLOSE</span></figcaption></figure>`;
  const close = () => {
    if (!box.isConnected) return;
    box.remove();
    document.documentElement.classList.remove("zoomed");
    document.removeEventListener("keydown", onKey);
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  };
  const onKey = (e) => e.key === "Escape" && close();
  box.onclick = close; // tap anywhere, including the photo, closes it
  document.addEventListener("keydown", onKey);
  document.documentElement.classList.add("zoomed");
  document.body.appendChild(box);
  box.querySelector(".lb-close").focus({ preventScroll: true });
}

document.addEventListener("click", (e) => {
  const z = e.target.closest && e.target.closest(".pc-zoom");
  if (z && z.dataset.photo) { e.preventDefault(); openPhoto(z.dataset.photo, z.dataset.caption, z.dataset.credit); }
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const z = document.activeElement && document.activeElement.closest && document.activeElement.closest(".pc-zoom");
  if (z && z.dataset.photo) { e.preventDefault(); openPhoto(z.dataset.photo, z.dataset.caption, z.dataset.credit); }
});

// Start last, so every const above is defined before the first render.
window.addEventListener("hashchange", route);
route();

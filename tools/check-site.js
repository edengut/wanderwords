#!/usr/bin/env node
// Loads every file the site needs and fails if any of them is missing or empty.
//   python3 serve.py 8788
//   node tools/check-site.js            # defaults to http://localhost:8788
//   node tools/check-site.js https://user.github.io/repo
//
// It checks reachability only. Rendering, console errors and accessibility
// need a browser; see the checklist in CLAUDE.md.

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const base = (process.argv[2] || "http://localhost:8788").replace(/\/$/, "");

function run(file, expression) {
  const source = fs.readFileSync(file, "utf8");
  return new Function("window", `${source}\nreturn ${expression};`)({});
}

const bodies = fs.readdirSync(path.join(root, "data/lessons")).filter((f) => f.endsWith(".js"));

const required = new Set([
  "",
  "index.html",
  "app.js",
  "style.css",
  "data/index.js",
  "data/inbox.js",
  "data/game.js",
  ...bodies.map((f) => `data/lessons/${f}`),
  ...fs.readdirSync(path.join(root, "themes")).map((f) => `themes/${f}`),
]);

for (const file of bodies) {
  const content = run(path.join(root, "data/lessons", file), "window.LESSON_CONTENT");
  for (const body of Object.values(content)) {
    for (const item of body.warmup || []) if (item.img) required.add(item.img);
    for (const photo of body.story?.photos || []) required.add(photo.img);
    if (body.listen?.audio) required.add(body.listen.audio);
  }
}

(async () => {
  const failures = [];
  let checked = 0;

  console.log(`checking ${required.size} files against ${base}`);
  for (const file of [...required].sort()) {
    const url = `${base}/${file}`;
    try {
      const res = await fetch(url, { headers: { Connection: "close" } });
      const size = Number(res.headers.get("content-length") || 0);
      checked++;
      if (!res.ok) failures.push(`${file || "/"} → HTTP ${res.status}`);
      else if (file && size === 0) failures.push(`${file} → empty response`);
    } catch (err) {
      failures.push(`${file || "/"} → ${err.message}`);
    }
  }

  // Hash routes never reach the server, so reachability cannot verify them.
  // Rendering and console errors need a browser (see the checklist in CLAUDE.md).
  console.log("hash routes not checked here: they need a browser");

  console.log(`\n${checked} checks, ${failures.length} failure(s)`);
  for (const f of failures) console.log(`  ! ${f}`);
  if (failures.length) process.exit(1);
  console.log("all files reachable");
  process.exit(0); // fetch keeps sockets open; nothing else to do here

})();

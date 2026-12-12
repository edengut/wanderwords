// GGG — grand, grand, grand. The student's own design from lesson 8, made playable.
// His rules, kept in his words:
//   click a lot to gain coins · 100 coins = 2x per click · 1,000 coins = a worker
//   last upgrade = a group of Indians from Lebanon · 5 clicks/s for a minute = coins doubled
//   and the background is jumpy and colourful · the program's code = "Cheater"
//   5 minutes at 5 clicks/s = "Disciplined" · a machine-perfect rhythm = only clicks/sec count,
//   and "Cheating! again???!"
// Every loop is cleared on a route change (window.__gggTick) and stops itself if its DOM is gone.
window.GGG_GAME = function mountGGG(root, store) {
  const KEY = "ggg";
  const saved = store.get(KEY, { best: 0, achievements: [] });
  const state = {
    coins: 0, perClick: 1, workers: 0, crew: 0, clicks: 0,
    bought: { double: false, worker: false, crew: false },
    achievements: new Set(saved.achievements || []),
    best: saved.best || 0,
    times: [], intervals: [], cps: 0,
    machineMode: false, doubled: false, holdStart: 0, fastStart: 0
  };
  const ACH = {
    cheater: { icon: "🧑‍💻", title: "Cheater", note: "You typed the program's code. Respect." },
    disciplined: { icon: "🎖️", title: "Disciplined", note: "Five minutes at five clicks a second. Your finger hates you." },
    again: { icon: "🤖", title: "Cheating! again???!!!", note: "The program saw your rhythm. Now only clicks per second count." }
  };
  const save = () => store.set(KEY, { best: Math.max(saved.best || 0, Math.floor(state.coins)), achievements: [...state.achievements] });
  const perSecond = () => state.workers * 2 + state.crew * 10;
  const gain = () => state.perClick * (state.doubled ? 2 : 1) + perSecond();

  root.innerHTML = `
    <p class="kicker">K8 Games · built from your design</p>
    <h1 class="page">GGG — grand, grand, grand</h1>
    <p class="lead">Click a lot. Spend the coins. Watch the city grow.</p>
    <div class="game">
      <div class="game-hud">
        <div><small>🪙 COINS</small><b data-coins>0</b></div>
        <div><small>⚡ PER CLICK</small><b data-per>1</b></div>
        <div><small>👆 CLICKS/SEC</small><b data-cps>0</b></div>
        <div><small>🏆 BEST</small><b data-best>0</b></div>
      </div>
      <div class="build" data-build aria-label="The city you are building"></div>
      <button class="game-click" data-click><span class="coin">🪙</span><span class="label">CLICK</span></button>
      <div class="game-upgrades">
        <button data-buy="double" class="up"><span class="up-ico">⚡</span><b>2× per click</b><span class="up-cost">100 🪙</span></button>
        <button data-buy="worker" class="up"><span class="up-ico">👷</span><b>Worker</b><span class="up-cost">1,000 🪙 · +2/s</span></button>
        <button data-buy="crew" class="up"><span class="up-ico">🧑‍🤝‍🧑</span><b>A group of Indians from Lebanon</b><span class="up-cost">10,000 🪙 · +10/s</span></button>
      </div>
      <form class="game-code"><label>Program code <input data-code placeholder="type it if you can find it" autocomplete="off"></label><button class="ghost">Enter</button></form>
      <div class="game-ach" data-ach></div>
    </div>
    <div class="row" style="margin-top:16px"><a class="btn ghost" href="#/inbox">← Back to the inbox</a></div>`;

  const $ = (s) => root.querySelector(s);
  const coinsEl = $("[data-coins]"), perEl = $("[data-per]"), cpsEl = $("[data-cps]"), bestEl = $("[data-best]");
  const buildEl = $("[data-build]");
  const alive = () => !!root.querySelector("[data-coins]");

  // ---------- the city: every click grows a cell, and the cells split as the city grows ----------
  const CELL_MAX = 220;
  const cellNodes = [];
  const cellCount = () => Math.min(CELL_MAX, 1 + Math.floor(state.clicks / 4) + state.workers * 6 + state.crew * 14);
  // The city fills a lattice: cells arrive one by one, and the lattice re-spaces itself as it grows.
  function drawBuild(force) {
    const want = cellCount();
    while (cellNodes.length < want) {
      const c = document.createElement("i");
      const n = cellNodes.length;
      c.style.setProperty("--h", String((n * 37) % 360));
      buildEl.appendChild(c);
      cellNodes.push(c);
    }
    if (cellNodes.length > want) { cellNodes.splice(want).forEach((c) => c.remove()); }
    const cols = Math.max(1, Math.ceil(Math.sqrt(cellNodes.length * 2.3)));
    const rows = Math.max(1, Math.ceil(cellNodes.length / cols));
    cellNodes.forEach((c, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      c.style.left = `${((col + 0.5) / cols) * 100}%`;
      c.style.top = `${((row + 0.5) / rows) * 100}%`;
    });
    if (force && cellNodes.length) {
      buildEl.classList.remove("split");
      void buildEl.offsetWidth;
      buildEl.classList.add("split");
    }
  }
  let splitPower = 0;
  const splitIfNeeded = () => {
    // Cells double themselves at every power of two in the click count.
    if (state.clicks < 2) return false;
    const n = Math.floor(Math.log2(state.clicks));
    if (n !== splitPower) { splitPower = n; return true; }
    return false;
  };

  // ---------- achievements ----------
  const drawAch = () => {
    $("[data-ach]").innerHTML = Object.entries(ACH).map(([k, a]) => {
      const got = state.achievements.has(k);
      return `<div class="ach ${got ? "got" : ""}"><span class="ach-ico">${got ? a.icon : "🔒"}</span><b>${a.title}</b><span>${a.note}</span></div>`;
    }).join("");
  };
  const unlock = (k) => {
    if (state.achievements.has(k)) return;
    state.achievements.add(k); save(); drawAch();
    const g = $(".game");
    if (!g) return;
    g.classList.remove("flash-once"); void g.offsetWidth; g.classList.add("flash-once");
  };

  // ---------- HUD ----------
  const draw = () => {
    if (!alive()) return;
    coinsEl.textContent = Math.floor(state.coins);
    perEl.textContent = gain();
    bestEl.textContent = Math.max(saved.best || 0, Math.floor(state.coins));
    $("[data-buy=double]").disabled = state.bought.double || state.coins < 100;
    $("[data-buy=worker]").disabled = state.bought.worker || state.coins < 1000;
    $("[data-buy=crew]").disabled = state.bought.crew || state.coins < 10000;
  };

  // ---------- clicking ----------
  const measure = () => {
    const now = performance.now();
    state.times = state.times.filter((t) => now - t < 1000);
    state.cps = state.times.length;
    return state.cps;
  };
  const onClick = () => {
    const now = performance.now();
    const prev = state.times[state.times.length - 1];
    if (prev !== undefined) {
      state.intervals.push(now - prev);
      if (state.intervals.length > 12) state.intervals.shift();
      if (state.intervals.length >= 10) {
        const mean = state.intervals.reduce((a, b) => a + b, 0) / state.intervals.length;
        const spread = Math.max(...state.intervals) - Math.min(...state.intervals);
        // A hand varies by more than 3 ms; a script does not.
        if (spread < 3 && mean < 220 && !state.machineMode) { state.machineMode = true; unlock("again"); }
      }
    }
    state.times.push(now);
    state.clicks++;
    const cps = measure();
    let earned = gain();
    if (state.machineMode) earned = Math.min(earned, cps); // his rule: count only clicks per second
    state.coins += earned;

    // Five clicks a second for a minute: coins doubled, and the background goes jumpy and colourful.
    if (cps >= 5) {
      if (!state.fastStart) state.fastStart = now;
      if (!state.holdStart) state.holdStart = now;
      if (!state.doubled && now - state.holdStart >= 60000) {
        state.doubled = true;
        const g = $(".game");
        g?.classList.add("doubled", "jumpy");
        setTimeout(() => g?.classList.remove("jumpy"), 3000);
      }
      if (state.fastStart && now - state.fastStart >= 300000) unlock("disciplined");
    } else {
      state.fastStart = 0;
      if (!state.doubled) state.holdStart = 0;
    }

    drawBuild(splitIfNeeded());
    const btn = $("[data-click]");
    if (btn) { btn.classList.remove("press"); void btn.offsetWidth; btn.classList.add("press"); }
    draw();
  };

  root.querySelector("[data-click]").addEventListener("click", onClick);
  root.querySelector(".game-upgrades").addEventListener("click", (e) => {
    const b = e.target.closest("[data-buy]");
    if (!b || b.disabled) return;
    const kind = b.dataset.buy;
    if (kind === "double" && state.coins >= 100) { state.coins -= 100; state.perClick *= 2; state.bought.double = true; }
    if (kind === "worker" && state.coins >= 1000) { state.coins -= 1000; state.workers += 1; state.bought.worker = true; }
    if (kind === "crew" && state.coins >= 10000) { state.coins -= 10000; state.crew += 1; state.bought.crew = true; }
    drawBuild(true); draw();
  });
  root.querySelector(".game-code").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = root.querySelector("[data-code]").value.trim().toUpperCase();
    if (v === "GGG") unlock("cheater");
    root.querySelector("[data-code]").value = "";
  });

  // ---------- idle income, HUD, and the doubled-mode colour shift ----------
  clearInterval(window.__gggTick);
  let hue = 0;
  const tick = setInterval(() => {
    if (!alive()) { clearInterval(tick); return; }
    if (state.workers || state.crew) state.coins += perSecond() / 4;
    cpsEl.textContent = measure();
    if (Math.floor(state.coins) > (saved.best || 0)) { saved.best = Math.floor(state.coins); save(); }
    if (state.doubled) {
      hue = (hue + 14) % 360; // his "jumpy and colourful": a slow colour shift, driven by the page, not a CSS loop
      buildEl.style.setProperty("--hue", String(hue));
      buildEl.style.setProperty("--pulse", String((1 + Math.sin(hue / 40) * 0.06).toFixed(3)));
    }
    draw();
  }, 250);
  window.__gggTick = tick;

  drawAch();
  drawBuild();
  draw();
};

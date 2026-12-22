/* 04 – BLUDIŠTĚ (Pac-Man styl) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, rand, pixelText, fillRR, rr } = A;
  const COLS = 19, ROWS = 21;
  const HOUSE = { x0: 7, x1: 11, y0: 8, y1: 12 };

  const DIRS = {
    up: { x: 0, y: -1, name: 'up' }, down: { x: 0, y: 1, name: 'down' },
    left: { x: -1, y: 0, name: 'left' }, right: { x: 1, y: 0, name: 'right' }
  };
  const DIRLIST = [DIRS.up, DIRS.left, DIRS.down, DIRS.right];
  const GHOST_COLORS = ['#ff5d73', '#ff8bb3', '#35d6c4', '#ffb347'];
  const GHOST_HOME = [[9, 10], [8, 10], [10, 10], [9, 11]];

  function opposite(d) { return d.x === -this.x && d.y === -this.y; }
  function isOpp(a, b) { return a && b && a.x === -b.x && a.y === -b.y; }

  function buildMaze() {
    const g = [];
    for (let y = 0; y < ROWS; y++) g.push(new Array(COLS).fill('#'));

    // bludiště na mřížce 9 × 10 buněk (každá buňka je 2 políčka)
    const CW = 9, CH = 10;
    const visited = [];
    for (let y = 0; y < CH; y++) visited.push(new Array(CW).fill(false));
    const stack = [{ x: 4, y: 5 }];
    visited[5][4] = true;
    g[1 + 5 * 2][1 + 4 * 2] = ' ';
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const opts = [];
      [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (d) {
        const nx = cur.x + d[0], ny = cur.y + d[1];
        if (nx >= 0 && nx < CW && ny >= 0 && ny < CH && !visited[ny][nx]) opts.push({ x: nx, y: ny, dx: d[0], dy: d[1] });
      });
      if (!opts.length) { stack.pop(); continue; }
      const o = opts[Math.floor(Math.random() * opts.length)];
      visited[o.y][o.x] = true;
      g[1 + cur.y * 2 + o.dy][1 + cur.x * 2 + o.dx] = ' ';
      g[1 + o.y * 2][1 + o.x * 2] = ' ';
      stack.push({ x: o.x, y: o.y });
    }

    // propojení části slepých uliček, ať to není jen jedno vlákno
    for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
      const x = 1 + cx * 2, y = 1 + cy * 2;
      let openings = 0;
      [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (d) {
        const nx = x + d[0], ny = y + d[1];
        if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && g[ny][nx] !== '#') openings++;
      });
      if (openings > 1) continue;
      if (Math.random() < 0.72) {
        const cand = [];
        [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (d) {
          const wx = x + d[0], wy = y + d[1];
          const tx = x + d[0] * 2, ty = y + d[1] * 2;
          if (wx > 0 && wx < COLS - 1 && wy > 0 && wy < ROWS - 1 && tx > 0 && tx < COLS - 1 && ty > 0 && ty < ROWS - 1 && g[wy][wx] === '#') cand.push({ wx: wx, wy: wy });
        });
        if (cand.length) { const p = cand[Math.floor(Math.random() * cand.length)]; g[p.wy][p.wx] = ' '; }
      }
    }

    // tuning tunel v prostřední řadě
    for (let x = 0; x < COLS; x++) g[9][x] = ' ';

    // prostor pro duchy uprostřed
    for (let y = HOUSE.y0; y <= HOUSE.y1; y++) for (let x = HOUSE.x0; x <= HOUSE.x1; x++) g[y][x] = ' ';
    // vchod do doupěte
    g[HOUSE.y0 - 1][9] = ' ';
    g[HOUSE.y0][9] = ' ';

    // tečky ve všech chodbách kromě doupěte, tunelu a startu
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (g[y][x] !== ' ') continue;
      const inHouse = x >= HOUSE.x0 - 1 && x <= HOUSE.x1 + 1 && y >= HOUSE.y0 - 1 && y <= HOUSE.y1 + 1;
      const inTunnel = (x <= 1 || x >= COLS - 2) && y === 9;
      if (inHouse || inTunnel) continue;
      if (y === 17 && x >= 7 && x <= 11) continue; // start hráče
      g[y][x] = '.';
    }
    // energetické tečky v rozích
    [[1, 1], [COLS - 2, 1], [1, ROWS - 2], [COLS - 2, ROWS - 2]].forEach(function (p) {
      if (g[p[1]][p[0]] === '.') g[p[1]][p[0]] = 'o';
    });
    // start hráče a okolí vždy volné
    g[17][9] = ' ';
    const startN = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    startN.forEach(function (d) {
      const nx = 9 + d[0], ny = 17 + d[1];
      if (g[ny][nx] === ' ' || g[ny][nx] === '.') {
        // ponecháme jen pruh pro rozběh, tečky jinde zůstávají
      }
    });
    return g;
  }

  A.register({
    id: 'maze',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root maze-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell"><span>SKÓRE</span><strong data-h="score">0</strong></div>' +
          '<div class="hud-cell is-accent"><span>LEVEL</span><strong data-h="level">1</strong></div>' +
          '<div class="hud-cell"><span>ŽIVOTY</span><strong data-h="lives">3</strong></div>' +
        '</div>' +
        '<div class="play-area maze-play"><canvas></canvas></div>' +
        '<div class="maze-controls">' +
          '<div class="maze-legend"><span><b>TEČKA</b> +10 B</span><span><b>DUCH</b> +200 B</span><span><b>VELKÁ TEČKA</b> = LOV</span></div>' +
          '<div class="dpad" role="group" aria-label="Ovládání bludiště">' +
            '<button class="ctl-btn up" type="button" data-dir="up" aria-label="Nahoru"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3h2v2h2v2h2v2h-2V8H9V6H7v2H5v2H3V8h2V6h2z" fill="currentColor"/></svg></button>' +
            '<button class="ctl-btn left" type="button" data-dir="left" aria-label="Vlevo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 7h2V5h2V3h2v2H7v2h6v2H7v2h2v2H7v-2H5V9H3z" fill="currentColor"/></svg></button>' +
            '<span class="dpad-center" aria-hidden="true"></span>' +
            '<button class="ctl-btn right" type="button" data-dir="right" aria-label="Vpravo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8h-2V6h-2V4H7v2h2v1H3v2h6v1H7v2h2v-2h2V9h2z" fill="currentColor"/></svg></button>' +
            '<button class="ctl-btn down" type="button" data-dir="down" aria-label="Dolů"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3H7v2H5v2H3v2h2V8h2v2h2v2h2v-2H9v-2h2V6H9z" fill="currentColor"/></svg></button>' +
          '</div>' +
        '</div>';
      ctx.stage.appendChild(root);
      const canvas = root.querySelector('canvas');
      const playEl = root.querySelector('.maze-play');
      const c = canvas.getContext('2d');
      const hud = {
        score: root.querySelector('[data-h="score"]'),
        level: root.querySelector('[data-h="level"]'),
        lives: root.querySelector('[data-h="lives"]')
      };
      let view = { w: 0, h: 0, dpr: 1 };

      let map, pac, ghosts, score, lives, level, pelletsLeft, totalPellets;
      let frightTimer, ghostCombo, respawnTimer, freeze, time, particles, floaters, flash, gameWonTimer, started;
      let state = 'idle';

      function getScore() { return score; }
      ctx.getScore = getScore;

      function setScore(v) { score = v; hud.score.textContent = A.fmt(score); if (typeof ctx.setScore === 'function') ctx.setScore(score); }

      function openAt(x, y) {
        if (y < 0 || y >= ROWS) return false;
        // průchod tunelem v prostřední řadě
        if (x < 0 || x >= COLS) return y === 9;
        return map[y][x] !== '#';
      }
      function wrapX(x) { return (x + COLS) % COLS; }

      // Do doupěte duchů Pac-Man nesmí – jinak by na startu vběhl přímo mezi ně.
      function inHouseZone(x, y) {
        if (x >= HOUSE.x0 && x <= HOUSE.x1 && y >= HOUSE.y0 && y <= HOUSE.y1) return true;
        return x === 9 && y === HOUSE.y0 - 1;
      }
      function pacOpen(x, y) {
        if (inHouseZone(x, y)) return false;
        return openAt(x, y);
      }

      function resetEntity(e, tx, ty, dir, speed) {
        e.fx = tx; e.fy = ty; e.tx = tx; e.ty = ty; e.prog = 0;
        e.dir = dir; e.speed = speed; e.moving = false;
      }

      function countPellets() {
        let n = 0;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (map[y][x] === '.' || map[y][x] === 'o') n++;
        return n;
      }

      function setupLevel(keepScore) {
        map = buildMaze();
        totalPellets = countPellets();
        pelletsLeft = totalPellets;
        // start hráče – najdi volné políčko v dolní prostřední části
        let sx = 9, sy = 17;
        if (!openAt(sx, sy)) {
          for (let y = ROWS - 2; y > 8 && !openAt(sx, sy); y--) sy = y;
        }
        const d0 = startDirFrom(sx, sy);
        pac = { startX: sx, startY: sy, startDir: d0, nextDir: d0, mouth: 0 };
        resetEntity(pac, sx, sy, d0, pacSpeed());
        pac.mouth = 0;

        ghosts = [];
        GHOST_HOME.forEach(function (p, i) {
          const g = { id: i, color: GHOST_COLORS[i], state: 'normal', target: { x: sx, y: sy }, wob: Math.random() * 6.28 };
          let hx = p[0], hy = p[1];
          if (!openAt(hx, hy)) { hx = 9; hy = 10; }
          resetEntity(g, hx, hy, DIRLIST[i % 4], ghostSpeed());
          // první krok dolů z domečku
          g.dir = i % 2 === 0 ? DIRS.left : DIRS.right;
          g.wait = ghostWait(i);
          ghosts.push(g);
        });
        frightTimer = 0; ghostCombo = 0; respawnTimer = 0; freeze = 1.2; particles = []; floaters = []; flash = 0; gameWonTimer = 0;
        state = 'play';
        updateHud();
      }

      function pacSpeed() { return 6.2 + (level - 1) * 0.28; }
      function ghostSpeed() { return 4.5 + (level - 1) * 0.3; }
      // Duchové opouštějí doupě postupně, ať má hráč na začátku kola chvíli klid.
      function ghostWait(i) { return Math.max(0.6, 2.6 + i * 3.0 - (level - 1) * 0.7); }

      function updateHud() {
        hud.score.textContent = A.fmt(score);
        hud.level.textContent = String(level);
        hud.lives.textContent = String(Math.max(0, lives));
        if (typeof ctx.setScore === 'function') ctx.setScore(score);
      }

      function reset() {
        score = 0; lives = 3; level = 1; started = false; time = 0;
        setupLevel(false);
      }

      // Nejdřív se podívej, kterým směrem je od startu nejdelší volná chodba – tam se Pac-Man rozeběhne.
      // (Dřív vždy vyrážel doleva a v náhodném bludišti často skončil po dvou políčkách ve slepé uličce.)
      function startDirFrom(sx, sy) {
        let best = null, bestLen = 0;
        DIRLIST.forEach(function (d) {
          let len = 0, x = sx, y = sy;
          while (len < 8) {
            const nx = x + d.x, ny = y + d.y;
            if (nx < 0 || nx >= COLS) { if (openAt(nx, ny)) len++; break; }
            if (!pacOpen(nx, ny)) break;
            x = nx; y = ny; len++;
          }
          if (len > bestLen) { bestLen = len; best = d; }
        });
        return best || DIRS.left;
      }

      function resetPositions() {
        const d0 = pac.startDir || startDirFrom(pac.startX, pac.startY);
        resetEntity(pac, pac.startX, pac.startY, d0, pacSpeed());
        pac.nextDir = d0;
        ghosts.forEach(function (g, i) {
          let hx = GHOST_HOME[i][0], hy = GHOST_HOME[i][1];
          if (!openAt(hx, hy)) { hx = 9; hy = 10; }
          resetEntity(g, hx, hy, DIRLIST[i % 4], ghostSpeed());
          g.state = 'normal'; g.target = { x: pac.startX, y: pac.startY };
          g.wait = ghostWait(i);
        });
        frightTimer = 0; ghostCombo = 0; freeze = 1.2;
      }

      function queueDir(name) {
        const d = DIRS[name];
        if (!d) return;
        if (!started) return;
        pac.nextDir = d;
        // okamžité otočení uprostřed cesty
        if (pac.moving && isOpp(d, pac.dir)) {
          const nfx = pac.fx, nfy = pac.fy;
          pac.fx = pac.tx; pac.fy = pac.ty; pac.tx = nfx; pac.ty = nfy;
          pac.prog = 1 - pac.prog;
          pac.dir = d;
        }
      }

      function entityPos(e, dt) {
        const px = e.fx + (e.tx - e.fx) * e.prog;
        const py = e.fy + (e.ty - e.fy) * e.prog;
        return { x: px, y: py };
      }

      function chooseGhostDir(g) {
        const tx = g.tx, ty = g.ty;
        const opts = [];
        DIRLIST.forEach(function (d) {
          if (isOpp(d, g.dir)) return;
          const nx = tx + d.x, ny = ty + d.y;
          if (openAt(nx, ny)) opts.push({ d: d, nx: nx, ny: ny });
        });
        if (!opts.length) {
          const rev = { x: -g.dir.x, y: -g.dir.y, name: 'rev' };
          DIRLIST.forEach(function (d) {
            if (openAt(tx + d.x, ty + d.y)) opts.push({ d: d, nx: tx + d.x, ny: ty + d.y });
          });
          if (!opts.length) return null;
        }
        let target;
        if (g.state === 'eaten') target = { x: 9, y: 10 };
        else if (frightTimer > 0) {
          const pick = opts[Math.floor(Math.random() * opts.length)];
          return pick;
        } else {
          const pt = { x: pac.fx + (pac.tx - pac.fx) * pac.prog, y: pac.fy + (pac.ty - pac.fy) * pac.prog };
          if (g.id === 0) target = { x: pt.x, y: pt.y };
          else if (g.id === 1) target = { x: pt.x + pac.dir.x * 4, y: pt.y + pac.dir.y * 4 };
          else if (g.id === 2) target = { x: pt.x - pac.dir.x * 3 + (time % 2 > 1 ? 2 : -2), y: pt.y - pac.dir.y * 3 };
          else target = (Math.hypot(pt.x - tx, pt.y - ty) > 7) ? { x: pt.x, y: pt.y } : { x: 1, y: 1 };
        }
        let best = null, bestScore = Infinity;
        opts.forEach(function (o) {
          const ddx = o.nx - target.x, ddy = o.ny - target.y;
          const sc = ddx * ddx + ddy * ddy + Math.random() * 1.3;
          if (sc < bestScore) { bestScore = sc; best = o; }
        });
        return best || opts[0];
      }

      function advanceEntity(e, dt, chooser) {
        if (!e.moving) {
          const next = chooser(e);
          if (!next) return;
          e.dir = next.d;
          if (next.nx < 0) next.nx = COLS - 1;
          if (next.nx >= COLS) next.nx = 0;
          e.fx = e.tx; e.fy = e.ty; e.tx = next.nx; e.ty = next.ny; e.prog = 0; e.moving = true;
        }
        e.prog += e.speed * dt * (e.state === 'eaten' ? 1.65 : (e.state === 'fright' ? 0.58 : 1));
        let guard = 0;
        while (e.prog >= 1 && guard++ < 3) {
          e.prog -= 1;
          e.fx = e.tx; e.fy = e.ty;
          const next = chooser(e);
          if (!next) { e.prog = 0; e.moving = false; break; }
          e.dir = next.d;
          if (next.nx < 0) next.nx = COLS - 1;
          if (next.nx >= COLS) next.nx = 0;
          e.tx = next.nx; e.ty = next.ny;
          e.moving = true;
        }
      }

      function pacChoose() {
        if (pacOpen(pac.fx + pac.nextDir.x, pac.fy + pac.nextDir.y)) {
          // přiřaď směr a pokud možno pokračuj
          const d = pac.nextDir;
          if (d.x === -1 && pac.fx === 0) return { d: d, nx: COLS - 1, ny: pac.fy };
          if (d.x === 1 && pac.fx === COLS - 1) return { d: d, nx: 0, ny: pac.fy };
          return { d: d, nx: pac.fx + d.x, ny: pac.fy + d.y };
        }
        if (pac.dir && pacOpen(pac.fx + pac.dir.x, pac.fy + pac.dir.y)) {
          const d = pac.dir;
          if (d.x === -1 && pac.fx === 0) return { d: d, nx: COLS - 1, ny: pac.fy };
          if (d.x === 1 && pac.fx === COLS - 1) return { d: d, nx: 0, ny: pac.fy };
          return { d: d, nx: pac.fx + d.x, ny: pac.fy + d.y };
        }
        return null;
      }

      function eatTile(tx, ty) {
        const ch = map[ty][tx];
        if (ch !== '.' && ch !== 'o') return;
        map[ty][tx] = ' ';
        pelletsLeft--;
        if (ch === '.') {
          setScore(score + 10);
          A.Sound.play('chomp');
        } else {
          setScore(score + 50);
          frightTimer = 7.0; ghostCombo = 0;
          A.Sound.play('power');
          flash = 0.18;
          ghosts.forEach(function (g) { if (g.state === 'normal') g.state = 'fright'; });
          addBurst(tx, ty, '#ffd447', 14);
          floaters.push({ x: tx, y: ty - 0.4, text: 'LOV!', life: 0.9, max: 0.9, color: '#ffd447' });
        }
        if (pelletsLeft <= 0) {
          state = 'won'; gameWonTimer = 1.5; A.Sound.play('level');
          setScore(score + 500);
        }
      }

      function addBurst(tx, ty, color, n) {
        for (let i = 0; i < n; i++) particles.push({
          x: tx + 0.5, y: ty + 0.5, vx: rand(-3, 3), vy: rand(-3.2, 0.4), life: rand(0.25, 0.6), max: 0.6,
          color: i % 3 === 0 ? '#fff4d6' : color, size: rand(0.12, 0.26)
        });
      }

      function loseLife() {
        if (respawnTimer > 0 || state !== 'play') return;
        lives--;
        updateHud();
        A.Sound.play('hurt');
        flash = 0.35;
        addBurst(pac.fx + (pac.tx - pac.fx) * pac.prog, pac.fy + (pac.ty - pac.fy) * pac.prog, '#ff5d73', 20);
        if (lives <= 0) {
          state = 'dead';
          ctx.gameOver({
            score: score, title: 'DUCHOVÉ VYHRÁLI',
            message: 'Bludiště je plné duchů a ty jim to tu musíš znovu zavařit. Sněz velkou tečku, když se na tebe řítí!',
            extra: [{ label: 'LEVEL', value: String(level) }, { label: 'TEČKY', value: (totalPellets - pelletsLeft) + ' / ' + totalPellets }]
          });
        } else {
          respawnTimer = 1.3;
          freeze = 1.3;
        }
      }

      function checkCollisions() {
        const pp = entityPos(pac, 0);
        ghosts.forEach(function (g) {
          if (g.state === 'eaten') return;
          const gp = entityPos(g, 0);
          let dx = pp.x - gp.x, dy = pp.y - gp.y;
          // tunelová vzdálenost
          if (Math.abs(dx) > COLS / 2) dx = COLS - Math.abs(dx);
          if (dx * dx + dy * dy > 0.72 * 0.72) return;
          if (g.state === 'fright') {
            g.state = 'eaten';
            ghostCombo = Math.min(ghostCombo + 1, 4);
            const pts = 200 * Math.pow(2, ghostCombo - 1);
            setScore(score + pts);
            A.Sound.play('power');
            addBurst(gp.x, gp.y, g.color, 14);
            floaters.push({ x: gp.x, y: gp.y - 0.4, text: '+' + pts, life: 0.9, max: 0.9, color: '#35d6c4' });
            flash = 0.12;
          } else if (g.state === 'normal') {
            loseLife();
          }
        });
      }

      function update(dt) {
        time += dt;
        flash = Math.max(0, flash - dt);
        particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 7 * dt; p.life -= dt; });
        particles = particles.filter(p => p.life > 0);
        floaters.forEach(f => { f.y -= 0.7 * dt; f.life -= dt; });
        floaters = floaters.filter(f => f.life > 0);
        pac.mouth = (pac.mouth + dt * 10) % (Math.PI * 2);

        if (state === 'won') {
          gameWonTimer -= dt;
          if (gameWonTimer <= 0) {
            level++;
            setupLevel(true);
          }
          draw();
          return;
        }
        if (state !== 'play') { draw(); return; }

        if (freeze > 0) {
          freeze -= dt;
          if (respawnTimer > 0) {
            respawnTimer -= dt;
            if (respawnTimer <= 0) { resetPositions(); freeze = 0.9; respawnTimer = 0; }
          }
          draw();
          return;
        }

        if (frightTimer > 0) {
          frightTimer -= dt;
          if (frightTimer <= 0) {
            frightTimer = 0; ghostCombo = 0;
            ghosts.forEach(function (g) { if (g.state === 'fright') g.state = 'normal'; });
          }
        }

        // Pac-Man
        pac.speed = pacSpeed();
        advanceEntity(pac, dt, pacChoose);
        // sežraná tečka na cílovém políčku (a na startu)
        eatTile(pac.tx, pac.ty);
        checkCollisions();
        if (state !== 'play' || respawnTimer > 0) { draw(); return; }

        // duchové
        ghosts.forEach(function (g) {
          g.speed = ghostSpeed();
          if (g.wait > 0) {
            g.wait -= dt;
            if (g.wait <= 0 && !g.moving) {
              // až teď vyráží z doupěte
              g.wait = 0;
              g.dir = g.id % 2 === 0 ? DIRS.up : DIRS.left;
            }
            return;
          }
          advanceEntity(g, dt, chooseGhostDir);
          if (g.state === 'eaten') {
            const gp = entityPos(g, 0);
            let dx = gp.x - 9, dy = gp.y - 10;
            if (dx * dx + dy * dy < 0.75 * 0.75) {
              g.state = 'normal';
              resetEntity(g, 9, 10, DIRLIST[g.id % 4], ghostSpeed());
              g.target = { x: pac.fx, y: pac.fy };
              g.wait = 1.4;
              freeze = Math.max(freeze, 0.35);
            }
          }
        });
        if (state === 'play' && freeze <= 0) checkCollisions();
        draw();
      }

      /* ---------- kreslení ---------- */
      function metrics() {
        const top = 4, pad = 7;
        const cell = Math.max(8, Math.floor(Math.min((view.w - pad * 2) / COLS, (view.h - pad * 2) / ROWS)));
        const bw = cell * COLS, bh = cell * ROWS;
        return { cell: cell, bx: Math.floor((view.w - bw) / 2), by: Math.floor((view.h - bh) / 2), bw: bw, bh: bh };
      }

      function drawMaze(c, m) {
        const cs = m.cell;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          if (map[y][x] !== '#') continue;
          const px = m.bx + x * cs, py = m.by + y * cs;
          // pixelový blok zdi
          c.fillStyle = '#182c9b'; c.fillRect(px, py, cs, cs);
          c.fillStyle = '#3857ff'; c.fillRect(px + 1, py + 1, cs - 2, cs - 2);
          c.fillStyle = '#7189ff'; c.fillRect(px + 1, py + 1, cs - 2, Math.max(2, Math.floor(cs * 0.16)));
          c.fillStyle = '#a9b7ff'; c.fillRect(px + 2, py + 2, Math.max(2, Math.floor(cs * 0.14)), Math.max(2, Math.floor(cs * 0.14)));
          c.fillStyle = '#2238bd'; c.fillRect(px + 1, py + cs - Math.max(2, Math.floor(cs * 0.2)), cs - 2, Math.max(2, Math.floor(cs * 0.2)));
          c.fillStyle = '#0d1966'; c.fillRect(px + Math.floor(cs * 0.35), py + Math.floor(cs * 0.48), Math.max(2, Math.floor(cs * 0.3)), Math.max(1, Math.floor(cs * 0.12)));
        }
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const ch = map[y][x];
          if (ch !== '.' && ch !== 'o') continue;
          const cx = m.bx + (x + 0.5) * cs, cy = m.by + (y + 0.5) * cs;
          if (ch === '.') {
            const d = Math.max(2, Math.round(cs * 0.18));
            c.fillStyle = '#ffe9bf'; c.fillRect(Math.round(cx - d / 2), Math.round(cy - d / 2), d, d);
          } else {
            const r = Math.max(3, Math.floor(cs * 0.34));
            const pulse = 0.8 + 0.2 * Math.sin(time * 8);
            c.fillStyle = A.hexA('#ffd447', 0.18);
            c.fillRect(Math.round(cx - r * 1.3), Math.round(cy - r * 1.3), Math.round(r * 2.6), Math.round(r * 2.6));
            c.fillStyle = '#ffd447';
            c.fillRect(Math.round(cx - r * pulse / 2), Math.round(cy - r * pulse / 2), Math.round(r * pulse), Math.round(r * pulse));
            c.fillStyle = '#fff7d1';
            c.fillRect(Math.round(cx - r * 0.22), Math.round(cy - r * 0.22), Math.max(2, Math.round(r * 0.35)), Math.max(2, Math.round(r * 0.35)));
          }
        }
      }

      function drawPac(c, m, pp) {
        const cs = m.cell;
        const cx = m.bx + (pp.x + 0.5) * cs, cy = m.by + (pp.y + 0.5) * cs;
        const r = cs * 0.42;
        const ang = Math.atan2(pac.dir ? pac.dir.y : 0, pac.dir ? pac.dir.x : -1);
        const mouth = 0.06 + Math.abs(Math.sin(pac.mouth)) * 0.34;
        c.save();
        c.translate(cx, cy);
        c.rotate(ang);
        // pixelově ostré soustředné čtverce místo hladkého kolečka
        c.fillStyle = '#b57c1e';
        const sq = Math.max(2, Math.round(cs * 0.14));
        c.fillRect(-r, -r + sq, r * 2, r * 2 - sq * 2);
        c.fillRect(-r + sq, -r, r * 2 - sq * 2, r * 2);
        c.fillStyle = '#ffd447';
        c.fillRect(-r + sq, -r + sq, r * 2 - sq * 2, r * 2 - sq * 2);
        c.fillRect(-r + sq * 0.4, -r + sq * 1.6, r * 2 - sq * 1.8, r * 2 - sq * 3.2);
        c.fillRect(-r + sq * 1.6, -r + sq * 0.4, r * 2 - sq * 3.2, r * 2 - sq * 1.8);
        // lesk
        c.fillStyle = '#fff0a0';
        c.fillRect(-r * 0.55, -r * 0.65, Math.max(2, cs * 0.15), Math.max(2, cs * 0.12));
        // otevřená tlama
        c.fillStyle = '#050817';
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, r * 1.15, -mouth, mouth);
        c.closePath();
        c.fill();
        c.restore();
        // oko
        const ex = cx + Math.cos(ang - 1.05) * r * 0.56, ey = cy + Math.sin(ang - 1.05) * r * 0.56;
        c.fillStyle = '#120f26'; c.fillRect(Math.round(ex - Math.max(1, cs * 0.06)), Math.round(ey - Math.max(2, cs * 0.14)), Math.max(2, cs * 0.13), Math.max(3, cs * 0.28));
      }

      function drawGhost(c, m, g, gp) {
        const cs = m.cell;
        const cx = m.bx + (gp.x + 0.5) * cs, cy = m.by + (gp.y + 0.5) * cs;
        const s = cs * 0.86;
        const x0 = cx - s / 2, y0 = cy - s / 2 - cs * 0.04;
        const blink = g.state === 'fright' && frightTimer < 2.2 && Math.floor(frightTimer * 8) % 2 === 0;
        let body = g.color;
        if (g.state === 'fright') body = blink ? '#fff4d6' : '#3d6bff';
        if (g.state === 'eaten') body = null;
        if (body) {
          // obrys
          c.fillStyle = '#070513';
          c.fillRect(x0 + s * 0.16, y0 - s * 0.05, s * 0.68, s * 0.1);
          c.fillRect(x0 + s * 0.06, y0 + s * 0.04, s * 0.88, s * 0.72);
          c.fillRect(x0, y0 + s * 0.2, s, s * 0.58);
          // tělo
          c.fillStyle = body;
          c.fillRect(x0 + s * 0.18, y0, s * 0.64, s * 0.1);
          c.fillRect(x0 + s * 0.1, y0 + s * 0.1, s * 0.8, s * 0.68);
          c.fillRect(x0 + s * 0.05, y0 + s * 0.24, s * 0.9, s * 0.5);
          // stín
          c.fillStyle = A.shade(body, -35);
          c.fillRect(x0 + s * 0.05, y0 + s * 0.64, s * 0.9, s * 0.1);
          // zuby dole
          c.fillStyle = '#070513';
          c.fillRect(x0 + s * 0.14, y0 + s * 0.84, s * 0.16, s * 0.14);
          c.fillRect(x0 + s * 0.42, y0 + s * 0.84, s * 0.16, s * 0.14);
          c.fillRect(x0 + s * 0.7, y0 + s * 0.84, s * 0.16, s * 0.14);
          // oči
          const ew = Math.max(3, s * 0.24), eh = Math.max(4, s * 0.3);
          const lookX = g.dir ? g.dir.x * s * 0.05 : 0, lookY = g.dir ? g.dir.y * s * 0.05 : 0;
          c.fillStyle = '#fffdf2';
          c.fillRect(x0 + s * 0.17, y0 + s * 0.3, ew, eh);
          c.fillRect(x0 + s * 0.59, y0 + s * 0.3, ew, eh);
          const px = lookX + (g.state === 'fright' ? 0 : 0);
          c.fillStyle = g.state === 'fright' ? '#ff5d73' : '#132b9e';
          c.fillRect(x0 + s * 0.17 + ew * 0.35 + px, y0 + s * 0.3 + eh * 0.32 + lookY, ew * 0.45, eh * 0.45);
          c.fillRect(x0 + s * 0.59 + ew * 0.35 + px, y0 + s * 0.3 + eh * 0.32 + lookY, ew * 0.45, eh * 0.45);
        }
        if (g.state === 'eaten') {
          // jen oči putující domů
          const ew = Math.max(3, s * 0.24), eh = Math.max(4, s * 0.3);
          c.fillStyle = '#fffdf2';
          c.fillRect(x0 + s * 0.2, y0 + s * 0.32, ew, eh);
          c.fillRect(x0 + s * 0.56, y0 + s * 0.32, ew, eh);
          c.fillStyle = '#132b9e';
          c.fillRect(x0 + s * 0.2 + ew * 0.35 + (g.dir ? g.dir.x * s * 0.06 : 0), y0 + s * 0.32 + eh * 0.3, ew * 0.45, eh * 0.45);
          c.fillRect(x0 + s * 0.56 + ew * 0.35 + (g.dir ? g.dir.x * s * 0.06 : 0), y0 + s * 0.32 + eh * 0.3, ew * 0.45, eh * 0.45);
        }
      }

      function draw() {
        const w = view.w, h = view.h;
        if (!w || !h || !map) return;
        c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        c.clearRect(0, 0, w, h);
        const m = metrics();

        // pozadí
        c.fillStyle = '#050817'; c.fillRect(0, 0, w, h);
        const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
        g.addColorStop(0, 'rgba(35,45,120,.5)'); g.addColorStop(1, 'rgba(5,8,23,0)');
        c.fillStyle = g; c.fillRect(0, 0, w, h);

        // rám bludiště
        c.fillStyle = '#03040d'; c.fillRect(m.bx - 4, m.by + 4, m.bw + 10, m.bh + 5);
        c.fillStyle = '#101a5c'; c.fillRect(m.bx - 3, m.by - 3, m.bw + 6, m.bh + 6);
        c.fillStyle = '#2437b8'; c.fillRect(m.bx - 3, m.by - 3, m.bw + 6, 2);
        c.fillStyle = '#070b22'; c.fillRect(m.bx, m.by, m.bw, m.bh);

        drawMaze(c, m);

        // tunelové šípky
        const ty = m.by + (9 + 0.5) * m.cell;
        pixelText(c, '›', m.bx + m.cell * 0.4, ty, Math.max(7, m.cell * 0.7), '#8b6cff', 'center');
        pixelText(c, '‹', m.bx + m.bw - m.cell * 0.4, ty, Math.max(7, m.cell * 0.7), '#8b6cff', 'center');

        // duchové
        ghosts.forEach(function (gh) {
          if (respawnTimer > 0) return;
          drawGhost(c, m, gh, entityPos(gh, 0));
        });

        // Pac-Man
        if (respawnTimer <= 0) {
          const pp = entityPos(pac, 0);
          if (freeze > 0 && state === 'play') {
            // blikání před rozjezdem
            if (Math.floor(time * 10) % 2 === 0) drawPac(c, m, pp);
          } else {
            drawPac(c, m, pp);
          }
        }

        // částice
        particles.forEach(function (p) {
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color;
          const ps = Math.max(2, p.size * m.cell);
          c.fillRect(m.bx + p.x * m.cell, m.by + p.y * m.cell, ps, ps);
        });
        c.globalAlpha = 1;

        floaters.forEach(function (f) {
          c.globalAlpha = clamp(f.life / f.max, 0, 1);
          pixelText(c, f.text, m.bx + (f.x + 0.5) * m.cell, m.by + (f.y + 0.5) * m.cell, Math.max(7, Math.round(m.cell * 0.46)), f.color, 'center', '#050817');
        });
        c.globalAlpha = 1;

        // hlášení při sežrání všech teček
        if (state === 'won') {
          c.fillStyle = 'rgba(5,8,23,.72)'; c.fillRect(0, 0, w, h);
          pixelText(c, 'BLUDIŠTĚ VYČIŠTĚNO!', w / 2, h / 2 - 10, Math.round(clamp(w * 0.035, 10, 18)), '#ffd447', 'center', '#050817');
          pixelText(c, 'LEVEL ' + (level + 1) + ' ZA CHVÍLI', w / 2, h / 2 + 18, Math.round(clamp(w * 0.023, 7, 11)), '#35d6c4', 'center');
        }

        if (flash > 0) { c.fillStyle = 'rgba(255,255,255,' + clamp(flash * 1.3, 0, 0.45) + ')'; c.fillRect(0, 0, w, h); }
      }

      /* ---------- vstup ---------- */
      root.querySelectorAll('[data-dir]').forEach(function (btn) {
        const name = btn.dataset.dir;
        ctx.listen(btn, 'pointerdown', function (ev) {
          ev.preventDefault();
          btn.classList.add('is-down');
          queueDir(name);
        });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { ctx.listen(btn, t, function () { btn.classList.remove('is-down'); }); });
        ctx.listen(btn, 'click', function (ev) { if (ev.detail === 0) queueDir(name); });
      });
      const keyMap = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
      ctx.listen(window, 'keydown', function (ev) {
        const name = keyMap[ev.key];
        if (!name) return;
        const st = ctx.state;
        if (!st.started || st.paused || st.over) return;
        ev.preventDefault();
        queueDir(name);
      });

      let swipe = null;
      ctx.listen(playEl, 'pointerdown', function (ev) {
        const st = ctx.state;
        if (!st.started || st.paused || st.over) return;
        swipe = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
        try { playEl.setPointerCapture(ev.pointerId); } catch (err) {}
      });
      ctx.listen(playEl, 'pointerup', function (ev) {
        if (!swipe || swipe.id !== ev.pointerId) { swipe = null; return; }
        const dx = ev.clientX - swipe.x, dy = ev.clientY - swipe.y;
        swipe = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
        if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? 'right' : 'left');
        else queueDir(dy > 0 ? 'down' : 'up');
      });
      ctx.listen(playEl, 'pointercancel', function () { swipe = null; });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) { view = { w: w, h: h, dpr: dpr }; draw(); });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); started = true; };
      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

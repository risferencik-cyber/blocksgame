/* 02 – BLOKY (blokový pád ve stylu Tetrisu) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, fillRR, strokeRR, pixelText, rand } = A;
  const COLS = 10, ROWS = 20;

  const SHAPES = {
    I: { color: '#35d6c4', hi: '#b8fff8', lo: '#0e7c86', m: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
    J: { color: '#4d8dff', hi: '#b9d4ff', lo: '#1d449e', m: [[1,0,0],[1,1,1],[0,0,0]] },
    L: { color: '#ff9640', hi: '#ffd3a8', lo: '#a5501a', m: [[0,0,1],[1,1,1],[0,0,0]] },
    O: { color: '#ffd447', hi: '#fff6bf', lo: '#b57c1e', m: [[1,1],[1,1]] },
    S: { color: '#8be05a', hi: '#d6ffb0', lo: '#3e8a2a', m: [[0,1,1],[1,1,0],[0,0,0]] },
    T: { color: '#b07cff', hi: '#e3d0ff', lo: '#5c34aa', m: [[0,1,0],[1,1,1],[0,0,0]] },
    Z: { color: '#ff5d73', hi: '#ffc2ca', lo: '#a12640', m: [[1,1,0],[0,1,1],[0,0,0]] }
  };
  const TYPES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];

  function rotateCW(m) {
    const n = m.length, out = [];
    for (let y = 0; y < n; y++) { out.push([]); for (let x = 0; x < n; x++) out[y].push(m[n - 1 - x][y]); }
    return out;
  }
  function cloneM(m) { return m.map(r => r.slice()); }

  A.register({
    id: 'blocks',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root blocks-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell"><span>SKÓRE</span><strong data-h="score">0</strong></div>' +
          '<div class="hud-cell is-accent"><span>ŘADY</span><strong data-h="lines">0</strong></div>' +
          '<div class="hud-cell"><span>LEVEL</span><strong data-h="level">1</strong></div>' +
        '</div>' +
        '<div class="play-area blocks-play"><canvas></canvas></div>' +
        '<div class="control-bar blocks-controls" role="group" aria-label="Ovládání bloků">' +
          '<button class="ctl-btn" type="button" data-act="left" aria-label="Doleva"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 7h2V5h2V3h2v2H7v2h6v2H7v2h2v2H7v-2H5V9H3z" fill="currentColor"/></svg></button>' +
          '<button class="ctl-btn down" type="button" data-act="down" aria-label="Rychle dolů"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 4H7v2H5v2H3v2h2V9h2v2h2v2h2v-2H9V9h2V7H9z" fill="currentColor"/></svg></button>' +
          '<button class="ctl-btn rotate" type="button" data-act="rotate" aria-label="Otočit kostku">OTOČ</button>' +
          '<button class="ctl-btn" type="button" data-act="right" aria-label="Doprava"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8h-2V6h-2V4H7v2h2v1H3v2h6v1H7v2h2v-2h2V9h2z" fill="currentColor"/></svg></button>' +
          '<button class="ctl-btn drop" type="button" data-act="drop" aria-label="Shodit dolů">DROP</button>' +
        '</div>';

      ctx.stage.appendChild(root);
      const canvas = root.querySelector('canvas');
      const c = canvas.getContext('2d');
      const hud = {
        score: root.querySelector('[data-h="score"]'),
        lines: root.querySelector('[data-h="lines"]'),
        level: root.querySelector('[data-h="level"]')
      };
      let view = { w: 0, h: 0, dpr: 1 };
      let board, bag, cur, nextType, score, lines, level;
      let dropAcc = 0, lockTimer = 0, softDrop = false, clearing = [], clearTimer = 0, pending = null;
      let particles = [], flash = 0, time = 0, gameEnded = false, lastMoveKey = {};

      function getScore() { return score; }
      ctx.getScore = getScore;

      function emptyBoard() { const b = []; for (let y = 0; y < ROWS; y++) b.push(new Array(COLS).fill(null)); return b; }

      function refillBag() {
        bag = TYPES.slice();
        for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
      }
      function nextFromBag() { if (!bag || !bag.length) refillBag(); return bag.pop(); }

      function updateHud() {
        hud.score.textContent = A.fmt(score);
        hud.lines.textContent = String(lines);
        hud.level.textContent = String(level);
        if (typeof ctx.setScore === 'function') ctx.setScore(score);
      }

      function reset() {
        board = emptyBoard(); bag = []; refillBag();
        score = 0; lines = 0; level = 1; dropAcc = 0; lockTimer = 0; softDrop = false;
        clearing = []; clearTimer = 0; pending = null; particles = []; flash = 0; gameEnded = false;
        cur = null; nextType = nextFromBag();
        updateHud();
        spawnPiece();
      }

      function collides(m, px, py) {
        for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) {
          if (!m[y][x]) continue;
          const bx = px + x, by = py + y;
          if (bx < 0 || bx >= COLS || by >= ROWS) return true;
          if (by >= 0 && board[by][bx]) return true;
        }
        return false;
      }

      function spawnPiece() {
        if (gameEnded) return;
        const type = nextType;
        nextType = nextFromBag();
        const m = cloneM(SHAPES[type].m);
        const px = Math.floor((COLS - m.length) / 2);
        cur = { type: type, m: m, x: px, y: 0 };
        dropAcc = 0; lockTimer = 0;
        if (collides(cur.m, cur.x, cur.y)) {
          cur = null; gameEnded = true;
          A.Sound.play('hit');
          ctx.gameOver({
            score: score, title: 'KOSTKY SE NASYPALY',
            message: 'Hromada dosáhla stropu. Ještě jeden pokus? Tentokrát s rovnější zdí!',
            extra: [{ label: 'ŘADY', value: String(lines) }, { label: 'LEVEL', value: String(level) }]
          });
        }
      }

      function gravity() {
        return Math.max(0.075, 0.82 * Math.pow(0.83, level - 1));
      }

      function move(dx) {
        if (!cur || clearing.length) return false;
        if (!collides(cur.m, cur.x + dx, cur.y)) {
          cur.x += dx;
          if (lockTimer > 0) lockTimer = Math.max(0, lockTimer - 0.12);
          A.Sound.play('blip');
          return true;
        }
        return false;
      }

      function rotate() {
        if (!cur || clearing.length) return;
        const rm = rotateCW(cur.m);
        const kicks = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1], [0, 1]];
        for (let i = 0; i < kicks.length; i++) {
          const nx = cur.x + kicks[i][0], ny = cur.y + kicks[i][1];
          if (!collides(rm, nx, ny)) {
            cur.m = rm; cur.x = nx; cur.y = ny;
            if (lockTimer > 0) lockTimer = Math.max(0, lockTimer - 0.12);
            A.Sound.play('click');
            return;
          }
        }
        A.Sound.play('back');
      }

      function hardDrop() {
        if (!cur || clearing.length) return;
        let cells = 0;
        while (!collides(cur.m, cur.x, cur.y + 1)) { cur.y++; cells++; }
        score += cells * 2;
        A.Sound.play('select');
        lockPiece();
      }

      function mergePiece() {
        const sh = SHAPES[cur.type];
        for (let y = 0; y < cur.m.length; y++) for (let x = 0; x < cur.m[y].length; x++) {
          if (cur.m[y][x]) {
            const by = cur.y + y, bx = cur.x + x;
            if (by >= 0) board[by][bx] = sh;
          }
        }
      }

      function addRowParticles(row, color) {
        for (let i = 0; i < 10; i++) {
          particles.push({
            x: rand(0, COLS), y: row + rand(0.1, 0.9), vx: rand(-3, 3), vy: rand(-5, -1),
            life: rand(0.35, 0.8), max: 0.8, color: i % 3 === 0 ? '#fff4d6' : color, size: rand(0.12, 0.3)
          });
        }
      }

      function lockPiece() {
        if (!cur) return;
        mergePiece();
        cur = null; lockTimer = 0; dropAcc = 0;
        const full = [];
        for (let y = 0; y < ROWS; y++) if (board[y].every(v => v)) full.push(y);
        if (full.length) {
          clearing = full; clearTimer = 0.24;
          const base = [0, 100, 300, 500, 800][full.length] * level;
          pending = { n: full.length, points: base };
          flash = 0.14;
          full.forEach(y => addRowParticles(y, full.length >= 4 ? '#ffd447' : '#35d6c4'));
          A.Sound.play(full.length >= 4 ? 'tetris' : 'line');
        } else {
          A.Sound.play('blip');
          spawnPiece();
        }
      }

      function finishClear() {
        const rows = clearing.slice().sort((a, b) => a - b);
        for (let i = rows.length - 1; i >= 0; i--) board.splice(rows[i], 1);
        for (let i = 0; i < rows.length; i++) board.unshift(new Array(COLS).fill(null));
        lines += pending.n;
        score += pending.points;
        const newLevel = 1 + Math.floor(lines / 10);
        if (newLevel > level) { A.Sound.play('level'); flash = 0.25; }
        level = newLevel;
        pending = null; clearing = []; clearTimer = 0;
        updateHud();
        spawnPiece();
      }

      function update(dt) {
        time += dt;
        flash = Math.max(0, flash - dt);
        particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 12 * dt; p.life -= dt; });
        particles = particles.filter(p => p.life > 0);
        if (clearing.length) {
          clearTimer -= dt;
          if (clearTimer <= 0) finishClear();
        } else if (cur) {
          const interval = softDrop ? 0.045 : gravity();
          dropAcc += dt;
          let guard = 0;
          while (dropAcc >= interval && guard++ < 6 && cur) {
            dropAcc -= interval;
            if (!collides(cur.m, cur.x, cur.y + 1)) {
              cur.y++;
              lockTimer = 0;
              if (softDrop) { score += 1; updateHud(); }
            } else {
              dropAcc = 0;
              break;
            }
          }
          if (cur) {
            if (collides(cur.m, cur.x, cur.y + 1)) {
              lockTimer += dt;
              if (lockTimer >= 0.42) lockPiece();
            } else {
              lockTimer = 0;
            }
          }
        }
        draw();
      }

      function drawBlock(g, x, y, s, sh, alpha, ghost) {
        const pad = Math.max(1, s * 0.06);
        const bx = x + pad, by = y + pad, bs = s - pad * 2;
        const r = Math.max(2, s * 0.14);
        g.globalAlpha = alpha == null ? 1 : alpha;
        if (ghost) {
          fillRR(g, bx, by, bs, bs, r, A.hexA(sh.color, 0.13));
          strokeRR(g, bx + 1, by + 1, bs - 2, bs - 2, r, A.hexA(sh.color, 0.7), Math.max(2, s * 0.08));
          g.globalAlpha = 1;
          return;
        }
        // spodní stín
        fillRR(g, bx, by + Math.max(1, s * 0.08), bs, bs, r, '#06040f');
        // základ
        fillRR(g, bx, by, bs, bs, r, sh.lo);
        fillRR(g, bx + Math.max(1, s * 0.06), by + Math.max(1, s * 0.06), bs - Math.max(2, s * 0.12), bs - Math.max(2, s * 0.12), Math.max(1, r - 1), sh.color);
        // horní a levý lesk
        const th = Math.max(2, s * 0.1);
        g.fillStyle = sh.hi;
        g.globalAlpha = (alpha == null ? 1 : alpha) * 0.85;
        g.fillRect(bx + s * 0.2, by + s * 0.14, bs - s * 0.4, Math.max(1, th * 0.5));
        g.fillRect(bx + s * 0.14, by + s * 0.24, Math.max(1, th * 0.45), bs - s * 0.48);
        g.globalAlpha = alpha == null ? 1 : alpha;
        // malý odlesk
        g.fillStyle = '#ffffff';
        g.globalAlpha = (alpha == null ? 1 : alpha) * 0.5;
        g.fillRect(bx + s * 0.24, by + s * 0.22, Math.max(2, s * 0.12), Math.max(2, s * 0.12));
        g.globalAlpha = 1;
      }

      function metrics() {
        const w = view.w, h = view.h;
        const cell = Math.max(8, Math.floor(Math.min((h - 18) / ROWS, (w - 88) / COLS)));
        const bw = cell * COLS, bh = cell * ROWS;
        const sideW = Math.max(60, Math.min(92, Math.floor(cell * 4)));
        const totalW = bw + 11 + sideW;
        const bx = Math.floor((w - totalW) / 2);
        const by = Math.floor((h - bh) / 2);
        return { cell: cell, bw: bw, bh: bh, bx: bx, by: by, sx: bx + bw + 11, sy: by, sw: sideW, sh: bh };
      }

      function drawNext(g, m) {
        let w = 0, h = 0;
        m.forEach((row, y) => row.forEach(v => { if (v) { w = Math.max(w, y + 1); } }));
        const rows = m.length;
        const cell = Math.max(7, Math.floor(metrics().sw * 0.145));
        // zjistíme skutečný rozsah kostky
        let minX = 9, maxX = -1, minY = 9, maxY = -1;
        for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) if (m[y][x]) {
          minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
        const pw = (maxX - minX + 1) * cell, ph = (maxY - minY + 1) * cell;
        const ox = Math.floor((metrics().sw - pw) / 2), oy = Math.floor(metrics().sw * 0.5 - ph / 2) + 6;
        for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) if (m[y][x]) {
          drawBlock(g, ox + (x - minX) * cell, oy + (y - minY) * cell, cell, SHAPES[cur ? nextType : 'I'], 1, false);
        }
      }

      function draw() {
        const w = view.w, h = view.h;
        if (!w || !h) return;
        c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        c.clearRect(0, 0, w, h);
        const m = metrics();

        // jemné hvězdičky v pozadí
        c.fillStyle = 'rgba(255,255,255,.05)';
        for (let i = 0; i < 26; i++) {
          const sx = (i * 73 + 19) % w, sy = (i * 47 + 11) % h;
          c.fillRect(sx, sy, (i % 3 === 0) ? 2 : 1, (i % 3 === 0) ? 2 : 1);
        }

        // deska: stín, rámeček, pozadí
        c.fillStyle = '#04030d';
        c.fillRect(m.bx - 4, m.by + 5, m.bw + 14, m.bh + 5);
        c.fillStyle = '#2d2760';
        c.fillRect(m.bx - 5, m.by - 5, m.bw + 10, m.bh + 10);
        c.fillStyle = flash > 0.16 ? '#5a4fbd' : '#4b3fa0';
        c.fillRect(m.bx - 5, m.by - 5, m.bw + 10, 2);
        c.fillStyle = '#100c2a';
        c.fillRect(m.bx, m.by, m.bw, m.bh);
        // rastr
        c.strokeStyle = 'rgba(139,108,255,.13)';
        c.lineWidth = 1;
        c.beginPath();
        for (let x = 1; x < COLS; x++) { c.moveTo(m.bx + x * m.cell + 0.5, m.by); c.lineTo(m.bx + x * m.cell + 0.5, m.by + m.bh); }
        for (let y = 1; y < ROWS; y++) { c.moveTo(m.bx, m.by + y * m.cell + 0.5); c.lineTo(m.bx + m.bw, m.by + y * m.cell + 0.5); }
        c.stroke();

        // pevné bloky
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          if (board[y][x]) drawBlock(c, m.bx + x * m.cell, m.by + y * m.cell, m.cell, board[y][x], 1, false);
        }

        // duch (kam kostka dopadne)
        if (cur && !clearing.length) {
          let gy = cur.y;
          while (!collides(cur.m, cur.x, gy + 1)) gy++;
          for (let y = 0; y < cur.m.length; y++) for (let x = 0; x < cur.m[y].length; x++) {
            if (cur.m[y][x] && gy + y >= 0) drawBlock(c, m.bx + (cur.x + x) * m.cell, m.by + (gy + y) * m.cell, m.cell, SHAPES[cur.type], 1, true);
          }
          for (let y = 0; y < cur.m.length; y++) for (let x = 0; x < cur.m[y].length; x++) {
            if (cur.m[y][x] && cur.y + y >= 0) drawBlock(c, m.bx + (cur.x + x) * m.cell, m.by + (cur.y + y) * m.cell, m.cell, SHAPES[cur.type], 1, false);
          }
        }

        // blikající řady
        if (clearing.length) {
          const a = 0.25 + 0.55 * Math.abs(Math.sin(time * 34));
          clearing.forEach(y => {
            c.fillStyle = 'rgba(255,255,255,' + a + ')';
            c.fillRect(m.bx, m.by + y * m.cell, m.bw, m.cell);
          });
        }

        // částice
        particles.forEach(p => {
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color;
          c.fillRect(m.bx + p.x * m.cell, m.by + p.y * m.cell, Math.max(2, p.size * m.cell), Math.max(2, p.size * m.cell));
        });
        c.globalAlpha = 1;

        // boční panel
        const sx = m.sx, sy = m.sy, sw = m.sw;
        // NEXT box
        const nh = Math.min(sw + 8, 96);
        c.fillStyle = '#04030d'; c.fillRect(sx - 2, sy + 3, sw + 4, nh + 3);
        c.fillStyle = '#2d2760'; c.fillRect(sx - 3, sy - 3, sw + 6, nh + 6);
        c.fillStyle = '#100c2a'; c.fillRect(sx, sy, sw, nh);
        pixelText(c, 'DALŠÍ', sx + sw / 2, sy + 12, 6, '#35d6c4', 'center', '#04030d');
        drawNext(c, SHAPES[nextType].m);

        // info boxy
        const boxY = sy + nh + 14;
        const info = [
          ['LEVEL', String(level), '#ffd447'],
          ['ŘADY', String(lines), '#fff4d6'],
          ['SKÓRE', A.fmt(score), '#8be05a']
        ];
        info.forEach(function (it, i) {
          const y = boxY + i * 43;
          if (y + 38 > m.by + m.bh + 4) return;
          c.fillStyle = '#171235'; c.fillRect(sx - 3, y - 3, sw + 6, 41);
          c.fillStyle = '#352b73'; c.fillRect(sx - 3, y - 3, sw + 6, 2);
          c.fillStyle = '#100c2a'; c.fillRect(sx, y, sw, 35);
          pixelText(c, it[0], sx + sw / 2, y + 10, 5.5, '#8e86c7', 'center');
          pixelText(c, it[1], sx + sw / 2, y + 25, 7.5, it[2], 'center');
        });

        // nápověda dole na panelu
        const tipY = boxY + 3 * 43 + 2;
        if (tipY + 28 < m.by + m.bh + 6) {
          pixelText(c, '4 ŘADY', sx + sw / 2, tipY + 8, 5.5, '#ff76c8', 'center');
          pixelText(c, '= TETRIS', sx + sw / 2, tipY + 21, 5.5, '#ff76c8', 'center');
        }
      }

      /* ---------- vstup ---------- */
      function act(name) {
        const st = ctx.state;
        if (!st.started || st.paused || st.over) return;
        if (name === 'left') move(-1);
        else if (name === 'right') move(1);
        else if (name === 'rotate') rotate();
        else if (name === 'drop') hardDrop();
      }

      const repeatTimers = {};
      function startHold(name) {
        act(name);
        if (name === 'left' || name === 'right') {
          clearTimeout(repeatTimers[name]);
          setTimeout(function () {
            repeatTimers[name] = setInterval(function () { act(name); }, 70);
          }, 170);
        } else if (name === 'down') {
          softDrop = true;
        }
      }
      function endHold(name) {
        if (name === 'down') softDrop = false;
        clearTimeout(repeatTimers[name]);
        clearInterval(repeatTimers[name]);
        repeatTimers[name] = null;
      }
      root.querySelectorAll('[data-act]').forEach(function (btn) {
        const name = btn.dataset.act;
        ctx.listen(btn, 'pointerdown', function (ev) {
          ev.preventDefault();
          btn.classList.add('is-down');
          try { btn.setPointerCapture(ev.pointerId); } catch (err) {}
          startHold(name);
        });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (type) {
          ctx.listen(btn, type, function () { btn.classList.remove('is-down'); endHold(name); });
        });
        ctx.listen(btn, 'click', function (ev) { if (ev.detail === 0) act(name); });
      });

      ctx.listen(window, 'keydown', function (ev) {
        const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'rotate', x: 'rotate', X: 'rotate', ' ': 'drop', z: 'rotate', Z: 'rotate' };
        const name = map[ev.key];
        if (!name) return;
        const st = ctx.state;
        if (!st.started || st.paused || st.over) return;
        ev.preventDefault();
        if (ev.repeat) return;
        if (name === 'down') softDrop = true;
        else act(name);
      });
      ctx.listen(window, 'keyup', function (ev) {
        if (ev.key === 'ArrowDown') softDrop = false;
      });
      ctx.onCleanup(function () { Object.keys(repeatTimers).forEach(function (k) { clearTimeout(repeatTimers[k]); clearInterval(repeatTimers[k]); }); softDrop = false; });

      /* ---------- velikost a start ---------- */
      reset();
      const fit = ctx.fitCanvas(canvas, function (w, h, dpr) { view = { w: w, h: h, dpr: dpr }; draw(); });
      ctx.redraw = function () { draw(); };
      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

/* 09 – DVOJKY (2048) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, rand, pixelText, fillRR } = A;
  const N = 4;
  const ANIM_T = 0.11;

  const TILE = {
    2: ['#f4e9d3', '#fffaf0', '#3a2a14'], 4: ['#f1e0bd', '#fff3d6', '#3a2a14'],
    8: ['#f6a85c', '#ffc98a', '#3a1c05'], 16: ['#f68a4c', '#ffb07a', '#3a1405'],
    32: ['#f86a5a', '#ff9a86', '#3a0a08'], 64: ['#f04a44', '#ff7a70', '#fff4d6'],
    128: ['#f2cf5b', '#ffe89a', '#3a2a05'], 256: ['#f0c43a', '#ffe07a', '#3a2a05'],
    512: ['#eeb627', '#ffd65c', '#3a2a05'], 1024: ['#f0a81c', '#ffcb52', '#2e1f02'],
    2048: ['#ffd447', '#fff0a0', '#1a1200']
  };
  const DIRV = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } };

  function lineIndices(dir) {
    const lines = [];
    for (let k = 0; k < N; k++) {
      const line = [];
      for (let s = 0; s < N; s++) {
        if (dir === 'left') line.push(k * N + s);
        else if (dir === 'right') line.push(k * N + (N - 1 - s));
        else if (dir === 'up') line.push(s * N + k);
        else line.push((N - 1 - s) * N + k);
      }
      lines.push(line);
    }
    return lines;
  }

  A.register({
    id: 'merge',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root merge-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell"><span>SKÓRE</span><strong data-h="score">0</strong></div>' +
          '<div class="hud-cell is-accent"><span>NEJVYŠŠÍ</span><strong data-h="max">0</strong></div>' +
          '<div class="hud-cell"><span>TAHY</span><strong data-h="moves">0</strong></div>' +
        '</div>' +
        '<div class="play-area merge-play"><canvas></canvas></div>' +
        '<div class="merge-controls">' +
          '<div class="merge-legend"><b>TAHY PRSTEM</b><span>nebo tlačítka a šipky</span></div>' +
          '<div class="dpad" role="group" aria-label="Ovládání dvojek">' +
            '<button class="ctl-btn up" type="button" data-dir="up" aria-label="Nahoru"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3h2v2h2v2h2v2h-2V8H9V6H7v2H5v2H3V8h2V6h2z" fill="currentColor"/></svg></button>' +
            '<button class="ctl-btn left" type="button" data-dir="left" aria-label="Vlevo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 7h2V5h2V3h2v2H7v2h6v2H7v2h2v2H7v-2H5V9H3z" fill="currentColor"/></svg></button>' +
            '<span class="dpad-center" aria-hidden="true"></span>' +
            '<button class="ctl-btn right" type="button" data-dir="right" aria-label="Vpravo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8h-2V6h-2V4H7v2h2v1H3v2h6v1H7v2h2v-2h2V9h2z" fill="currentColor"/></svg></button>' +
            '<button class="ctl-btn down" type="button" data-dir="down" aria-label="Dolů"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3H7v2H5v2H3v2h2V8h2v2h2v2h2v-2H9v-2h2V6H9z" fill="currentColor"/></svg></button>' +
          '</div>' +
        '</div>';
      ctx.stage.appendChild(root);

      const canvas = root.querySelector('canvas');
      const playEl = root.querySelector('.merge-play');
      const c = canvas.getContext('2d');
      const hud = {
        score: root.querySelector('[data-h="score"]'),
        max: root.querySelector('[data-h="max"]'),
        moves: root.querySelector('[data-h="moves"]')
      };
      let view = { w: 0, h: 0, dpr: 1 };

      let grid, prev, anim, dirVec, spawned, spawnT, mergedIdx, score, moves, bestTile, won, wonT;
      let overPending, shake, flash, time, particles, floaters;
      const board = { bx: 0, by: 0, cell: 0, gap: 0 };

      ctx.getScore = function () { return score; };

      function setScore(v) { score = v; hud.score.textContent = A.fmt(score); if (typeof ctx.setScore === 'function') ctx.setScore(score); }
      function updateHud() {
        hud.score.textContent = A.fmt(score);
        hud.max.textContent = A.fmt(bestTile);
        hud.moves.textContent = String(moves);
        if (typeof ctx.setScore === 'function') ctx.setScore(score);
      }

      function playing() {
        const st = ctx.state;
        return st.started && !st.paused && !st.over && !overPending;
      }

      function reset() {
        grid = new Array(N * N).fill(0);
        prev = grid.slice();
        anim = 0; dirVec = { x: 0, y: 0 }; spawned = -1; spawnT = 0; mergedIdx = [];
        score = 0; moves = 0; bestTile = 0; won = false; wonT = 0; overPending = 0; shake = 0; flash = 0; time = 0;
        particles = []; floaters = [];
        // dvě startovní kostky
        spawnTile(); spawnTile(); spawned = -1;
        bestTile = Math.max.apply(null, grid);
        updateHud();
      }

      function spawnTile() {
        const empty = [];
        for (let i = 0; i < N * N; i++) if (grid[i] === 0) empty.push(i);
        if (!empty.length) return;
        const idx = empty[Math.floor(Math.random() * empty.length)];
        grid[idx] = Math.random() < 0.9 ? 2 : 4;
        spawned = idx; spawnT = 0;
      }

      function movesLeft() {
        for (let i = 0; i < N * N; i++) if (grid[i] === 0) return true;
        for (let r = 0; r < N; r++) for (let cc = 0; cc < N; cc++) {
          const v = grid[r * N + cc];
          if (cc + 1 < N && grid[r * N + cc + 1] === v) return true;
          if (r + 1 < N && grid[(r + 1) * N + cc] === v) return true;
        }
        return false;
      }

      function cellPos(i) {
        const col = i % N, row = Math.floor(i / N);
        return { x: board.bx + col * (board.cell + board.gap), y: board.by + row * (board.cell + board.gap) };
      }

      function burst(px, py, color, n) {
        for (let i = 0; i < n; i++) particles.push({
          x: px, y: py, vx: rand(-90, 90), vy: rand(-130, -10), life: rand(0.3, 0.6), max: 0.6, color: i % 3 === 0 ? '#fff4d6' : color, size: rand(2, 5)
        });
      }

      function move(dir) {
        if (!playing() || anim > 0) return;
        const before = grid.slice();
        const next = new Array(N * N).fill(0);
        const merged = [];
        let gained = 0;
        lineIndices(dir).forEach(function (line) {
          const vals = line.map(function (i) { return before[i]; }).filter(function (v) { return v > 0; });
          const out = [];
          for (let i = 0; i < vals.length; i++) {
            if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
              out.push({ v: vals[i] * 2, merged: true });
              gained += vals[i] * 2;
              i++;
            } else out.push({ v: vals[i], merged: false });
          }
          for (let s = 0; s < N; s++) {
            if (s < out.length) {
              next[line[s]] = out[s].v;
              if (out[s].merged) merged.push(line[s]);
            }
          }
        });
        let moved = false;
        for (let i = 0; i < N * N; i++) if (next[i] !== before[i]) { moved = true; break; }
        if (!moved) {
          shake = 0.2;
          A.Sound.play('back');
          return;
        }
        prev = before; grid = next; dirVec = DIRV[dir]; anim = ANIM_T; mergedIdx = merged;
        moves++;
        spawned = -1;
        if (gained > 0) {
          score += gained;
          flash = 0.12;
          A.Sound.play(gained >= 64 ? 'line' : 'eat');
          if (merged.length) {
            const p = cellPos(merged[0]);
            floaters.push({ x: p.x + board.cell / 2, y: p.y + board.cell * 0.3, text: '+' + gained, life: 0.9, max: 0.9, color: '#ffd447' });
            burst(p.x + board.cell / 2, p.y + board.cell / 2, '#ffd447', 10);
          }
        } else {
          A.Sound.play('click');
        }
        spawnTile();
        const mx = Math.max.apply(null, grid);
        if (mx > bestTile) bestTile = mx;
        if (bestTile >= 2048 && !won) {
          won = true; wonT = 1.8;
          A.Sound.play('record');
        }
        updateHud();
        if (!movesLeft()) overPending = 0.45;
      }

      function update(dt) {
        time += dt;
        flash = Math.max(0, flash - dt);
        shake = Math.max(0, shake - dt);
        wonT = Math.max(0, wonT - dt);
        if (spawnT < 1) spawnT = Math.min(1, spawnT + dt * 7);
        if (anim > 0) anim = Math.max(0, anim - dt);
        particles.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 360 * dt; p.life -= dt; });
        particles = particles.filter(function (p) { return p.life > 0; });
        floaters.forEach(function (f) { f.y -= 38 * dt; f.life -= dt; });
        floaters = floaters.filter(function (f) { return f.life > 0; });
        if (overPending > 0) {
          overPending -= dt;
          if (overPending <= 0) {
            overPending = 0;
            if (!movesLeft()) {
              ctx.gameOver({
                score: score, title: 'DESKA JE PLNÁ',
                message: 'Už není kam posunout. Zkus to znovu a plánuj o pár tahů dopředu – rohy jsou tvoji kamarádi.',
                extra: [{ label: 'NEJVYŠŠÍ', value: String(bestTile) }, { label: 'TAHY', value: String(moves) }]
              });
            }
          }
        }
        draw();
      }

      function tileColors(v) {
        return TILE[v] || ['#2e2a4a', '#4a4478', '#fff4d6'];
      }

      function drawTile(px, py, s, v, scale) {
        if (v <= 0) return;
        const col = tileColors(v);
        let x = px, y = py, w = s, h = s;
        if (scale && scale !== 1) {
          const dw = s * scale;
          x = px + (s - dw) / 2; y = py + (s - dw) / 2; w = dw; h = dw;
        }
        const r = Math.max(3, Math.round(w * 0.12));
        c.fillStyle = 'rgba(5,4,15,.45)';
        fillRR(c, x + 2, y + 4, w, h, r, 'rgba(5,4,15,.45)');
        fillRR(c, x, y, w, h, r, col[0]);
        // horní lesk a spodní stín
        fillRR(c, x + w * 0.08, y + h * 0.06, w * 0.84, Math.max(2, h * 0.1), r * 0.5, col[1]);
        fillRR(c, x + w * 0.08, y + h * 0.84, w * 0.84, Math.max(2, h * 0.08), r * 0.5, 'rgba(5,4,15,.18)');
        const txt = String(v);
        const size = Math.round(w * (txt.length <= 2 ? 0.42 : txt.length === 3 ? 0.32 : 0.25));
        pixelText(c, txt, x + w / 2, y + h / 2 + 1, size, col[2], 'center');
      }

      function draw() {
        const w = view.w, h = view.h;
        if (!w || !h) return;
        const dpr = view.dpr || 1;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);

        // pozadí
        c.fillStyle = 'rgba(255,179,71,0.04)';
        for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 16) c.fillRect(x, y, 1, 1);

        const sx = shake > 0 ? Math.round(Math.sin(shake * 70) * 4 * shake) : 0;
        const cs = board.cell, gap = board.gap;
        const bw = cs * N + gap * (N - 1);

        // panel desky
        const pad = Math.max(5, Math.round(cs * 0.09));
        c.fillStyle = '#0d0a20';
        fillRR(c, board.bx - pad + 4, board.by - pad + 6, bw + pad * 2, bw + pad * 2, 8, 'rgba(0,0,0,.45)');
        fillRR(c, board.bx - pad + sx, board.by - pad, bw + pad * 2, bw + pad * 2, 8, '#120d2c');
        fillRR(c, board.bx - pad + 2 + sx, board.by - pad + 2, bw + pad * 2 - 4, bw + pad * 2 - 4, 6, '#241c4d');
        c.fillStyle = '#3a2f7a';
        c.fillRect(board.bx - pad + 6 + sx, board.by - pad, bw + pad * 2 - 12, 2);

        // prázdná políčka
        for (let i = 0; i < N * N; i++) {
          const p = cellPos(i);
          fillRR(c, p.x + sx, p.y, cs, cs, Math.max(3, Math.round(cs * 0.12)), '#1a1438');
        }

        // kostky
        const sliding = anim > 0 ? (anim / ANIM_T) : 0;
        const ease = sliding * sliding;
        for (let i = 0; i < N * N; i++) {
          const v = grid[i];
          if (v <= 0) continue;
          const p = cellPos(i);
          if (i === spawned && spawnT < 1) {
            const sc = 0.55 + 0.45 * (1 - Math.pow(1 - spawnT, 2)) + Math.sin(spawnT * Math.PI) * 0.1;
            drawTile(p.x + sx, p.y, cs, v, sc);
          } else if (anim > 0) {
            const off = (cs + gap) * ease;
            drawTile(p.x + sx + dirVec.x * off, p.y + dirVec.y * off, cs, v, 1);
          } else if (mergedIdx.indexOf(i) >= 0 && wonT > 0 && v >= 2048) {
            drawTile(p.x + sx, p.y, cs, v, 1 + 0.06 * Math.sin(time * 18));
          } else {
            drawTile(p.x + sx, p.y, cs, v, 1);
          }
        }

        // částice
        particles.forEach(function (p) {
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color;
          c.fillRect(Math.round(p.x), Math.round(p.y), Math.ceil(p.size), Math.ceil(p.size));
        });
        c.globalAlpha = 1;

        floaters.forEach(function (f) {
          c.globalAlpha = clamp(f.life / f.max, 0, 1);
          pixelText(c, f.text, f.x, f.y, Math.round(clamp(cs * 0.24, 9, 18)), f.color, 'center', '#1a1020');
        });
        c.globalAlpha = 1;

        // hlášení 2048
        if (wonT > 0) {
          const a = clamp(wonT / 0.4, 0, 1);
          c.globalAlpha = a;
          const ty = clamp(board.by - 2, 26, h - 26);
          c.fillStyle = '#120f26';
          fillRR(c, w / 2 - 88, ty - 16, 176, 30, 4, '#120f26');
          fillRR(c, w / 2 - 86, ty - 14, 172, 26, 3, '#ffd447');
          pixelText(c, 'KOSTKA 2048!', w / 2, ty, 9, '#120f26', 'center');
          c.globalAlpha = 1;
        }

        if (flash > 0) {
          c.fillStyle = 'rgba(255,240,200,' + clamp(flash * 1.2, 0, 0.25) + ')';
          c.fillRect(0, 0, w, h);
        }
      }

      /* ---------- vstup ---------- */
      function currentPlaying() { return playing(); }
      gridDpad(root, ctx, move, currentPlaying);

      let swipe = null;
      ctx.listen(playEl, 'pointerdown', function (ev) {
        if (!playing()) return;
        swipe = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
        try { playEl.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
      });
      ctx.listen(playEl, 'pointerup', function (ev) {
        if (!swipe || swipe.id !== ev.pointerId) { swipe = null; return; }
        const dx = ev.clientX - swipe.x, dy = ev.clientY - swipe.y;
        swipe = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
        if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
        else move(dy > 0 ? 'down' : 'up');
      });
      ctx.listen(playEl, 'pointercancel', function () { swipe = null; });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) {
        view = { w: w, h: h, dpr: dpr };
        const p = 12;
        const gap = clamp(Math.round(Math.min(w, h) * 0.024), 5, 10);
        const extra = Math.max(5, Math.round(Math.min(w, h) * 0.02));
        const cell = Math.floor(Math.min((w - p * 2 - extra * 2 - gap * (N - 1)) / N, (h - p * 2 - extra * 2 - gap * (N - 1)) / N));
        board.cell = Math.max(30, cell); board.gap = gap;
        const bw = board.cell * N + gap * (N - 1);
        board.bx = Math.floor((w - bw) / 2); board.by = Math.floor((h - bw) / 2);
        draw();
      });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); };
      ctx.frame(function (dt) { update(dt); });
    }
  });

  /* Společný pomocník pro čtyřsměrový dpad (používá Dvojky, Vesmír ne). */
  function gridDpad(root, ctx, onDir, canPlay) {
    root.querySelectorAll('.dpad [data-dir]').forEach(function (btn) {
      const name = btn.dataset.dir;
      ctx.listen(btn, 'pointerdown', function (ev) {
        ev.preventDefault();
        btn.classList.add('is-down');
        if (canPlay()) onDir(name);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) {
        ctx.listen(btn, t, function () { btn.classList.remove('is-down'); });
      });
    });
    const keyMap = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
    ctx.listen(window, 'keydown', function (ev) {
      const name = keyMap[ev.key];
      if (!name || !canPlay()) return;
      ev.preventDefault();
      if (ev.repeat) return;
      onDir(name);
    });
  }
})();

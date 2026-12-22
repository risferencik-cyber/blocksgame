/* 12 – PIŠKVORKY 3×3 (dva hráči na jednom telefonu) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, rand, pixelText, fillRR } = A;
  const TARGET = 3; // série na tři vyhraná kola
  const LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];
  const COL = { 1: '#ff5d73', 2: '#35d6c4' };
  const HI = { 1: '#ffb3be', 2: '#b8fff8' };
  const LO = { 1: '#9b2340', 2: '#146c72' };

  A.register({
    id: 'tictactoe',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root ttt-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell is-accent"><span>HRÁČ 1 ✕</span><strong data-h="r1">0</strong></div>' +
          '<div class="hud-cell"><span>KOLO</span><strong data-h="round">1</strong></div>' +
          '<div class="hud-cell"><span>HRÁČ 2 ○</span><strong data-h="r2">0</strong></div>' +
        '</div>' +
        '<div class="play-area ttt-play"><canvas></canvas></div>' +
        '<div class="ttt-bar"><span class="ttt-turn" data-h="turn">NA ŘADĚ: HRÁČ 1 ✕</span><span class="ttt-goal">NA ' + TARGET + ' VÝHRY</span></div>';
      ctx.stage.appendChild(root);

      const canvas = root.querySelector('canvas');
      const playEl = root.querySelector('.ttt-play');
      const c = canvas.getContext('2d');
      const hud = {
        r1: root.querySelector('[data-h="r1"]'),
        r2: root.querySelector('[data-h="r2"]'),
        round: root.querySelector('[data-h="round"]'),
        turn: root.querySelector('[data-h="turn"]')
      };
      let view = { w: 0, h: 0, dpr: 1 };

      let board, turn, startTurn, round, r1, r2, marks, state, winLine, winner, overT, time, flash, particles, anim;
      const geo = { bx: 0, by: 0, cell: 0, gap: 0 };
      let overReported = false;

      ctx.getScore = function () { return (r1 >= TARGET ? marks[1] : r2 >= TARGET ? marks[2] : 0) * 10; };

      function playing() {
        const st = ctx.state;
        return st.started && !st.paused && !st.over && state === 'play';
      }

      function updateHud() {
        hud.r1.textContent = String(r1);
        hud.r2.textContent = String(r2);
        hud.round.textContent = String(round);
        if (state === 'play') {
          hud.turn.textContent = 'NA ŘADĚ: HRÁČ ' + turn + (turn === 1 ? ' ✕' : ' ○');
          hud.turn.className = 'ttt-turn ' + (turn === 1 ? 'is-p1' : 'is-p2');
        } else if (state === 'won') {
          hud.turn.textContent = 'HRÁČ ' + winner + ' VYHRÁL KOLO!';
          hud.turn.className = 'ttt-turn ' + (winner === 1 ? 'is-p1' : 'is-p2');
        } else if (state === 'draw') {
          hud.turn.textContent = 'REMÍZA – KOLO BEZ VÍTĚZE';
          hud.turn.className = 'ttt-turn';
        }
        if (typeof ctx.setScore === 'function' && (r1 >= TARGET || r2 >= TARGET)) ctx.setScore(ctx.getScore());
      }

      function reset() {
        r1 = 0; r2 = 0; round = 1; startTurn = 1; marks = { 1: 0, 2: 0 };
        overReported = false;
        newRound(startTurn);
      }

      function newRound(first) {
        board = new Array(9).fill(0);
        anim = new Array(9).fill(1);
        turn = first || startTurn;
        state = 'play'; winLine = null; winner = 0; overT = 0; flash = 0; time = 0; particles = [];
        updateHud();
      }

      function burst(cx, cy, color, n) {
        for (let i = 0; i < n; i++) {
          const ang = rand(0, Math.PI * 2), sp = rand(30, 150);
          particles.push({ x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: rand(0.3, 0.7), max: 0.7, color: i % 3 === 0 ? '#fff4d6' : color, size: rand(2, 5) });
        }
      }

      function cellRect(i) {
        const col = i % 3, row = Math.floor(i / 3);
        return { x: geo.bx + col * (geo.cell + geo.gap), y: geo.by + row * (geo.cell + geo.gap), s: geo.cell };
      }

      function place(i) {
        if (!playing() || board[i] !== 0) return;
        board[i] = turn;
        marks[turn]++;
        anim[i] = 0;
        A.Sound.play(turn === 1 ? 'select' : 'coin');
        const r = cellRect(i);
        burst(r.x + r.s / 2, r.y + r.s / 2, COL[turn], 8);
        // kontrola výhry
        let line = null;
        for (let k = 0; k < LINES.length; k++) {
          const L = LINES[k];
          if (board[L[0]] === turn && board[L[1]] === turn && board[L[2]] === turn) { line = L; break; }
        }
        if (line) {
          state = 'won'; winner = turn; winLine = line; overT = 1.7; flash = 0.25;
          if (turn === 1) r1++; else r2++;
          A.Sound.play(r1 >= TARGET || r2 >= TARGET ? 'record' : 'level');
          line.forEach(function (idx) {
            const rr = cellRect(idx);
            burst(rr.x + rr.s / 2, rr.y + rr.s / 2, '#ffd447', 14);
          });
        } else if (board.every(function (v) { return v !== 0; })) {
          state = 'draw'; overT = 1.4;
          A.Sound.play('back');
        } else {
          turn = turn === 1 ? 2 : 1;
        }
        updateHud();
      }

      function nextRoundOrEnd() {
        if (r1 >= TARGET || r2 >= TARGET) {
          if (overReported) return;
          overReported = true;
          const w = r1 >= TARGET ? 1 : 2;
          ctx.gameOver({
            score: marks[w] * 10,
            title: 'VYHRÁL HRÁČ ' + w,
            message: 'Série skončila ' + r1 + ' : ' + r2 + '. Hráč ' + w + ' nasbíral ' + marks[w] + ' znaků. Chceš odvetu?',
            extra: [{ label: 'HRÁČ 1', value: String(r1) }, { label: 'HRÁČ 2', value: String(r2) }]
          });
        } else {
          round++;
          startTurn = startTurn === 1 ? 2 : 1;
          newRound(startTurn);
          A.Sound.play('start');
        }
      }

      function update(dt) {
        time += dt;
        flash = Math.max(0, flash - dt);
        for (let i = 0; i < 9; i++) if (anim[i] < 1) anim[i] = Math.min(1, anim[i] + dt * 6);
        particles.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; });
        particles = particles.filter(function (p) { return p.life > 0; });
        if (overT > 0) {
          overT -= dt;
          if (overT <= 0 && (state === 'won' || state === 'draw')) {
            overT = 0;
            nextRoundOrEnd();
          }
        }
        draw();
      }

      function drawX(x, y, len, t, col, hi) {
        const steps = 5;
        const span = len - t;
        for (let i = 0; i < steps; i++) {
          const f = i / (steps - 1);
          const bx = Math.round(x + span * f), by = Math.round(y + span * f);
          c.fillStyle = col;
          c.fillRect(bx, by, t, t);
          c.fillRect(Math.round(x + span * (1 - f)), by, t, t);
          c.fillStyle = hi;
          c.fillRect(bx, by, Math.max(2, Math.round(t * 0.42)), Math.max(2, Math.round(t * 0.3)));
        }
      }
      function drawO(x, y, len, t, col, hi) {
        const q = Math.round(t * 0.62);
        c.fillStyle = col;
        // horní a spodní strana
        c.fillRect(Math.round(x + q), Math.round(y), Math.round(len - q * 2), t);
        c.fillRect(Math.round(x + q), Math.round(y + len - t), Math.round(len - q * 2), t);
        // levé a pravé strany
        c.fillRect(Math.round(x), Math.round(y + q), t, Math.round(len - q * 2));
        c.fillRect(Math.round(x + len - t), Math.round(y + q), t, Math.round(len - q * 2));
        // zkosené rohy
        [[x + t - q, y + t - q], [x + len - t, y + t - q], [x + t - q, y + len - t], [x + len - t, y + len - t]].forEach(function (p) {
          c.fillRect(Math.round(p[0]), Math.round(p[1]), q, q);
        });
        // lesk
        c.fillStyle = hi;
        c.fillRect(Math.round(x + len * 0.3), Math.round(y), Math.max(3, Math.round(len * 0.22)), Math.max(2, Math.round(t * 0.36)));
        c.fillRect(Math.round(x), Math.round(y + len * 0.32), Math.max(2, Math.round(t * 0.36)), Math.max(3, Math.round(len * 0.2)));
      }

      function drawMark(v, x, y, s, scale, t) {
        if (scale !== 1) {
          const dw = s * scale;
          x += (s - dw) / 2; y += (s - dw) / 2; s = dw;
        }
        const inset = Math.round(s * 0.2);
        const len = s - inset * 2;
        const th = Math.max(5, Math.round(s * 0.2));
        // tmavý obrys
        c.save();
        c.globalAlpha = 1;
        const ox = x + inset, oy = y + inset;
        c.fillStyle = 'rgba(5,4,15,.55)';
        fillRR(c, ox + 3, oy + 4, len, len, 4, 'rgba(5,4,15,.4)');
        if (v === 1) drawX(ox, oy, len, th, LO[1], LO[1]);
        else drawO(ox, oy, len, th, LO[2], LO[2]);
        // hlavní barva
        const push = Math.max(2, Math.round(th * 0.16));
        if (v === 1) drawX(ox, oy, len, th - push, COL[1], HI[1]);
        else drawO(ox + push / 2, oy + push / 2, len - push, th - push, COL[2], HI[2]);
        c.restore();
      }

      function draw() {
        const w = view.w, h = view.h;
        if (!w || !h) return;
        const dpr = view.dpr || 1;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);

        c.fillStyle = 'rgba(139,108,255,.05)';
        for (let y = 0; y < h; y += 18) for (let x = (y / 18) % 2 ? 9 : 0; x < w; x += 18) c.fillRect(x, y, 2, 2);

        const cs = geo.cell, gap = geo.gap;
        const bs = cs * 3 + gap * 2;
        const pad = Math.max(7, Math.round(cs * 0.1));
        // panel
        c.fillStyle = 'rgba(0,0,0,.4)';
        fillRR(c, geo.bx - pad + 4, geo.by - pad + 6, bs + pad * 2, bs + pad * 2, 10, 'rgba(0,0,0,.4)');
        fillRR(c, geo.bx - pad, geo.by - pad, bs + pad * 2, bs + pad * 2, 10, '#0d0a20');
        fillRR(c, geo.bx - pad + 2, geo.by - pad + 2, bs + pad * 2 - 4, bs + pad * 2 - 4, 8, '#241c4d');
        c.fillStyle = '#4a3b99'; c.fillRect(geo.bx - pad + 8, geo.by - pad + 2, bs + pad * 2 - 16, 2);

        // políčka
        for (let i = 0; i < 9; i++) {
          const r = cellRect(i);
          const inWin = winLine && winLine.indexOf(i) >= 0;
          fillRR(c, r.x, r.y, cs, cs, Math.max(4, Math.round(cs * 0.1)), '#150f36');
          c.fillStyle = '#1d1547';
          c.fillRect(r.x, r.y, cs, 3);
          if (inWin) {
            const pulse = 0.55 + 0.45 * Math.sin(time * 12);
            c.fillStyle = 'rgba(255,212,71,' + (0.16 + pulse * 0.2) + ')';
            fillRR(c, r.x, r.y, cs, cs, Math.max(4, Math.round(cs * 0.1)), 'rgba(255,212,71,' + (0.14 + pulse * 0.18) + ')');
            fillRR(c, r.x + 2, r.y + 2, cs - 4, 4, 2, 'rgba(255,212,71,' + (0.5 + pulse * 0.5) + ')');
            fillRR(c, r.x + 2, r.y + cs - 6, cs - 4, 4, 2, 'rgba(255,212,71,' + (0.5 + pulse * 0.5) + ')');
            fillRR(c, r.x + 2, r.y + 2, 4, cs - 4, 2, 'rgba(255,212,71,' + (0.5 + pulse * 0.5) + ')');
            fillRR(c, r.x + cs - 6, r.y + 2, 4, cs - 4, 2, 'rgba(255,212,71,' + (0.5 + pulse * 0.5) + ')');
          }
        }

        // znaky
        for (let i = 0; i < 9; i++) {
          if (!board[i]) continue;
          const r = cellRect(i);
          const a = anim[i];
          const sc = a >= 1 ? 1 : 0.5 + 0.5 * (1 - Math.pow(1 - a, 2)) + Math.sin(a * Math.PI) * 0.08;
          drawMark(board[i], r.x, r.y, cs, sc, time);
        }

        // částice
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color;
          c.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
        }
        c.globalAlpha = 1;

        // nápis kola
        if (state !== 'play' && overT > 0) {
          const label = state === 'draw' ? 'REMÍZA!' : (winner === 1 ? 'HRÁČ 1 VYHRÁL!' : 'HRÁČ 2 VYHRÁL!');
          const col = state === 'draw' ? '#fff4d6' : COL[winner];
          const cy = clamp(geo.by - pad - 20, 26, h - 26);
          const tw = 168;
          c.fillStyle = '#120f26'; fillRR(c, w / 2 - tw / 2 - 2, cy - 16, tw + 4, 32, 4, '#120f26');
          c.fillStyle = col; fillRR(c, w / 2 - tw / 2, cy - 14, tw, 28, 3, col);
          pixelText(c, label, w / 2, cy, 9, '#120f26', 'center');
        } else if (state === 'play' && time < 1.6 && round === 1 && r1 === 0 && r2 === 0 && marks[1] + marks[2] === 0) {
          const cy = clamp(geo.by - pad - 20, 26, h - 26);
          const tw = 150;
          c.fillStyle = '#120f26'; fillRR(c, w / 2 - tw / 2 - 2, cy - 16, tw + 4, 32, 4, '#120f26');
          c.fillStyle = '#ffd447'; fillRR(c, w / 2 - tw / 2, cy - 14, tw, 28, 3, '#ffd447');
          pixelText(c, 'HRÁČ 1 ZAČÍNÁ', w / 2, cy, 7, '#120f26', 'center');
        }

        if (flash > 0) {
          c.fillStyle = 'rgba(255,244,214,' + clamp(flash * 1.2, 0, 0.3) + ')';
          c.fillRect(0, 0, w, h);
        }
      }

      /* ---------- vstup ---------- */
      function pick(ev) {
        if (ev) ev.preventDefault();
        if (!playing()) return;
        const rect = canvas.getBoundingClientRect();
        const px = ev.clientX - rect.left, py = ev.clientY - rect.top;
        for (let i = 0; i < 9; i++) {
          const r = cellRect(i);
          if (px >= r.x && px <= r.x + r.s && py >= r.y && py <= r.y + r.s) { place(i); return; }
        }
      }
      ctx.listen(playEl, 'pointerdown', pick);
      ctx.listen(playEl, 'contextmenu', function (ev) { ev.preventDefault(); });
      // klávesnice 1–9 pro rychlé tahy (1 = vlevo nahoře)
      ctx.listen(window, 'keydown', function (ev) {
        if (ev.key >= '1' && ev.key <= '9' && playing()) {
          ev.preventDefault();
          place(Number(ev.key) - 1);
        }
      });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) {
        view = { w: w, h: h, dpr: dpr };
        const pad = 16;
        const gap = clamp(Math.round(Math.min(w, h) * 0.03), 7, 12);
        const extra = Math.max(8, Math.round(Math.min(w, h) * 0.03));
        const cell = Math.floor(Math.min((w - pad * 2 - extra * 2 - gap * 2) / 3, (h - pad * 2 - extra * 2 - gap * 2) / 3));
        geo.cell = Math.max(40, cell); geo.gap = gap;
        const bs = geo.cell * 3 + gap * 2;
        geo.bx = Math.floor((w - bs) / 2); geo.by = Math.floor((h - bs) / 2);
        draw();
      });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); };
      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

/* 11 – PONG (dva hráči na jednom telefonu) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, rand, pixelText, fillRR } = A;

  const DW = 360, WIN = 7;
  const PW = 9, PH = 54, BALL_R = 5;
  const P1_X = 14, P2_X = DW - 14 - PW;
  const PADDLE_SPEED = 255, BASE_SPEED = 215, MAX_SPEED = 430;

  A.register({
    id: 'pong',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root pong-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell is-accent"><span>HRÁČ 1</span><strong data-h="s1">0</strong></div>' +
          '<div class="hud-cell"><span>VÝMĚNY</span><strong data-h="hits">0</strong></div>' +
          '<div class="hud-cell"><span>HRÁČ 2</span><strong data-h="s2">0</strong></div>' +
        '</div>' +
        '<div class="play-area pong-play"><canvas></canvas></div>' +
        '<div class="pong-controls">' +
          '<div class="pong-side pong-side--p1">' +
            '<span class="pong-label">HRÁČ 1 <i>W / S</i></span>' +
            '<div class="pong-pair">' +
              '<button class="ctl-btn pong-btn" type="button" data-p="1" data-d="up" aria-label="Hráč 1 nahoru"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3h2v2h2v2h2v2h-2V8H9V6H7v2H5v2H3V8h2V6h2z" fill="currentColor"/></svg></button>' +
              '<button class="ctl-btn pong-btn" type="button" data-p="1" data-d="down" aria-label="Hráč 1 dolů"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3H7v2H5v2H3v2h2V8h2v2h2v2h2v-2H9v-2h2V6H9z" fill="currentColor"/></svg></button>' +
            '</div>' +
          '</div>' +
          '<div class="pong-side pong-side--p2">' +
            '<span class="pong-label">HRÁČ 2 <i>↑ / ↓</i></span>' +
            '<div class="pong-pair">' +
              '<button class="ctl-btn pong-btn" type="button" data-p="2" data-d="up" aria-label="Hráč 2 nahoru"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3h2v2h2v2h2v2h-2V8H9V6H7v2H5v2H3V8h2V6h2z" fill="currentColor"/></svg></button>' +
              '<button class="ctl-btn pong-btn" type="button" data-p="2" data-d="down" aria-label="Hráč 2 dolů"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3H7v2H5v2H3v2h2V8h2v2h2v2h2v-2H9v-2h2V6H9z" fill="currentColor"/></svg></button>' +
            '</div>' +
          '</div>' +
        '</div>';
      ctx.stage.appendChild(root);

      const canvas = root.querySelector('canvas');
      const playEl = root.querySelector('.pong-play');
      const c = canvas.getContext('2d');
      const hud = {
        s1: root.querySelector('[data-h="s1"]'),
        s2: root.querySelector('[data-h="s2"]'),
        hits: root.querySelector('[data-h="hits"]')
      };
      let view = { w: 0, h: 0, dpr: 1 };
      let k = 1, DH = 600;

      let p1, p2, ball, score1, score2, hits, bestRally, rally, serveT, serveDir, overT, time, flash, particles, floaters, lastScorer;
      // vstup = klávesy (keyIn) + tlačítka na displeji (pad) zvlášť, aby se po uvolnění jednoho nezasekl druhý
      let input = { p1: 0, p2: 0 };
      const pad = { p1: 0, p2: 0 };
      const keyIn = { p1: 0, p2: 0 };

      ctx.getScore = function () { return hits; };

      function updateHud() {
        hud.s1.textContent = String(score1);
        hud.s2.textContent = String(score2);
        hud.hits.textContent = String(hits);
        if (typeof ctx.setScore === 'function') ctx.setScore(hits);
      }

      function playing() {
        const st = ctx.state;
        return st.started && !st.paused && !st.over && !overT;
      }

      function reset() {
        const pc = DH / 2 - PH / 2;
        p1 = { y: pc }; p2 = { y: pc };
        score1 = 0; score2 = 0; hits = 0; bestRally = 0; rally = 0;
        serveT = 1.0; serveDir = Math.random() < 0.5 ? -1 : 1;
        overT = 0; time = 0; flash = 0; particles = []; floaters = []; lastScorer = 0;
        input = { p1: 0, p2: 0 };
        pad.p1 = 0; pad.p2 = 0; keyIn.p1 = 0; keyIn.p2 = 0;
        ball = { x: DW / 2, y: DH / 2, vx: 0, vy: 0, speed: BASE_SPEED, trail: [] };
        updateHud();
      }

      function burst(x, y, color, n) {
        for (let i = 0; i < n; i++) {
          const ang = rand(0, Math.PI * 2), sp = rand(30, 150);
          particles.push({ x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: rand(0.25, 0.6), max: 0.6, color: i % 3 === 0 ? '#fff4d6' : color, size: rand(2, 4) });
        }
      }

      function serve() {
        ball.x = DW / 2; ball.y = DH / 2; ball.speed = BASE_SPEED; ball.trail = [];
        const ang = rand(-0.42, 0.42);
        ball.vx = Math.cos(ang) * ball.speed * serveDir;
        ball.vy = Math.sin(ang) * ball.speed;
        rally = 0;
        A.Sound.play('select');
      }

      function scorePoint(who) {
        lastScorer = who;
        if (who === 1) { score1++; burst(DW - 4, ball.y, '#35d6c4', 18); } else { score2++; burst(4, ball.y, '#ff5d73', 18); }
        if (rally > bestRally) bestRally = rally;
        flash = 0.22;
        updateHud();
        A.Sound.play('coin');
        if (score1 >= WIN || score2 >= WIN) {
          overT = 0.85;
          ball.vx = 0; ball.vy = 0;
        } else {
          serveT = 1.0;
          serveDir = who === 1 ? 1 : -1; // podává se směrem k tomu, kdo bod ztratil
          ball.x = DW / 2; ball.y = DH / 2; ball.vx = 0; ball.vy = 0; ball.trail = [];
        }
      }

      function bounceOffPaddle(pdl, px, dir) {
        // dir = +1 doprava (pálka hráče 1), -1 doleva (pálka hráče 2)
        const rel = clamp((ball.y - (pdl.y + PH / 2)) / (PH / 2), -1, 1);
        ball.speed = Math.min(MAX_SPEED, ball.speed * 1.055 + 6);
        const ang = rel * 0.95; // max ~54°
        ball.vx = dir * Math.cos(ang) * ball.speed;
        ball.vy = Math.sin(ang) * ball.speed;
        ball.x = dir > 0 ? px + PW + BALL_R + 0.5 : px - BALL_R - 0.5;
        rally++; hits++;
        updateHud();
        A.Sound.play('click');
        burst(ball.x, ball.y, dir > 0 ? '#ff5d73' : '#35d6c4', 8);
      }

      function update(dt) {
        time += dt;
        flash = Math.max(0, flash - dt);
        particles.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
        particles = particles.filter(function (p) { return p.life > 0; });
        floaters.forEach(function (f) { f.y -= 24 * dt; f.life -= dt; });
        floaters = floaters.filter(function (f) { return f.life > 0; });

        if (overT > 0) {
          overT -= dt;
          if (overT <= 0) {
            overT = 0;
            const w = score1 > score2 ? 1 : 2;
            ctx.gameOver({
              score: hits * 10 + bestRally * 5,
              title: 'VYHRÁL HRÁČ ' + w,
              message: 'Skóre ' + score1 + ' : ' + score2 + '. Nejdelší výměna měla ' + bestRally + ' odrazů. Odveta?',
              extra: [{ label: 'HRÁČ 1', value: String(score1) }, { label: 'HRÁČ 2', value: String(score2) }]
            });
          }
          draw();
          return;
        }

        // pálky
        if (input.p1) p1.y = clamp(p1.y + input.p1 * PADDLE_SPEED * dt, 6, DH - PH - 6);
        if (input.p2) p2.y = clamp(p2.y + input.p2 * PADDLE_SPEED * dt, 6, DH - PH - 6);

        if (serveT > 0) {
          serveT -= dt;
          ball.x = DW / 2; ball.y = DH / 2 + Math.sin(time * 6) * 4;
          if (serveT <= 0) { serveT = 0; serve(); }
          draw();
          return;
        }

        // míček
        const prevX = ball.x;
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        if (ball.y < BALL_R + 2) { ball.y = BALL_R + 2; ball.vy = Math.abs(ball.vy); A.Sound.play('chomp'); burst(ball.x, 2, '#fff4d6', 5); }
        if (ball.y > DH - BALL_R - 2) { ball.y = DH - BALL_R - 2; ball.vy = -Math.abs(ball.vy); A.Sound.play('chomp'); burst(ball.x, DH - 2, '#fff4d6', 5); }

        // pálka hráče 1 (vlevo)
        if (ball.vx < 0 && prevX - BALL_R >= P1_X + PW - 2 && ball.x - BALL_R <= P1_X + PW &&
            ball.y + BALL_R >= p1.y && ball.y - BALL_R <= p1.y + PH) {
          bounceOffPaddle(p1, P1_X, 1);
        }
        // pálka hráče 2 (vpravo)
        if (ball.vx > 0 && prevX + BALL_R <= P2_X + 2 && ball.x + BALL_R >= P2_X &&
            ball.y + BALL_R >= p2.y && ball.y - BALL_R <= p2.y + PH) {
          bounceOffPaddle(p2, P2_X + PW, -1);
        }

        // gól
        if (ball.x < -BALL_R - 6) scorePoint(2);
        else if (ball.x > DW + BALL_R + 6) scorePoint(1);

        ball.trail.push({ x: ball.x, y: ball.y, life: 0.22 });
        if (ball.trail.length > 8) ball.trail.shift();
        ball.trail.forEach(function (t) { t.life -= dt; });
        ball.trail = ball.trail.filter(function (t) { return t.life > 0; });

        draw();
      }

      function draw() {
        const w = view.w, h = view.h;
        if (!w || !h) return;
        const dpr = view.dpr || 1;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);

        c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
        // hřiště
        c.fillStyle = '#06142e'; c.fillRect(0, 0, DW, DH);
        c.fillStyle = 'rgba(53,214,196,.05)';
        for (let y = 0; y < DH; y += 24) c.fillRect(0, y, DW, 1);
        // okraje
        c.fillStyle = '#0a2148'; c.fillRect(0, 0, DW, 6); c.fillRect(0, DH - 6, DW, 6);
        c.fillStyle = '#35d6c4'; c.fillRect(0, 0, DW, 2); c.fillRect(0, DH - 2, DW, 2);
        // síť
        c.fillStyle = 'rgba(255,244,214,.35)';
        for (let y = 8; y < DH - 8; y += 18) c.fillRect(DW / 2 - 1, y, 2, 10);
        // velká skóre v pozadí
        c.globalAlpha = 0.16;
        pixelText(c, String(score1), DW * 0.28, DH * 0.3, Math.round(clamp(DH * 0.16, 36, 90)), '#ff5d73', 'center');
        pixelText(c, String(score2), DW * 0.72, DH * 0.3, Math.round(clamp(DH * 0.16, 36, 90)), '#35d6c4', 'center');
        c.globalAlpha = 1;

        // pálky
        function paddle(px, py, col, hi, lo, glow) {
          c.fillStyle = glow;
          fillRR(c, px - 3, py - 6, PW + 6, PH + 12, 8, glow);
          fillRR(c, px, py, PW, PH, 3, lo);
          fillRR(c, px + 1, py + 1, PW - 2, PH - 2, 2, col);
          c.fillStyle = hi;
          c.fillRect(px + 2, py + 3, 2, PH - 6);
          c.fillStyle = 'rgba(5,4,15,.25)';
          c.fillRect(px + PW - 3, py + 3, 2, PH - 6);
        }
        paddle(P1_X, p1.y, '#ff5d73', '#ffb3be', '#8f1f43', 'rgba(255,93,115,.14)');
        paddle(P2_X, p2.y, '#35d6c4', '#b8fff8', '#136f74', 'rgba(53,214,196,.14)');

        // stopa míčku
        for (let i = 0; i < ball.trail.length; i++) {
          const t = ball.trail[i];
          c.globalAlpha = clamp(t.life / 0.22, 0, 1) * 0.45;
          c.fillStyle = '#fff4d6';
          const s = Math.round(BALL_R * 1.2);
          c.fillRect(Math.round(t.x - s / 2), Math.round(t.y - s / 2), s, s);
        }
        c.globalAlpha = 1;

        // míček
        if (!(overT > 0)) {
          const bx = Math.round(ball.x), by = Math.round(ball.y);
          c.fillStyle = 'rgba(255,212,71,.22)';
          c.fillRect(bx - BALL_R - 5, by - BALL_R - 5, BALL_R * 2 + 10, BALL_R * 2 + 10);
          c.fillStyle = '#120f26'; c.fillRect(bx - BALL_R - 1, by - BALL_R - 1, BALL_R * 2 + 2, BALL_R * 2 + 2);
          c.fillStyle = '#ffd447'; c.fillRect(bx - BALL_R, by - BALL_R, BALL_R * 2, BALL_R * 2);
          c.fillStyle = '#fff6bf'; c.fillRect(bx - BALL_R, by - BALL_R, BALL_R, BALL_R);
        }

        // částice
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color;
          c.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
        }
        c.globalAlpha = 1;

        for (let i = 0; i < floaters.length; i++) {
          const f = floaters[i];
          c.globalAlpha = clamp(f.life / f.max, 0, 1);
          pixelText(c, f.text, f.x, f.y, 12, f.color, 'center', '#06142e');
        }
        c.globalAlpha = 1;

        // úvodní výzva
        if (serveT > 0) {
          const cy = DH * 0.66;
          c.fillStyle = '#120f26'; fillRR(c, DW / 2 - 108, cy - 16, 216, 32, 4, '#120f26');
          c.fillStyle = '#ffd447'; fillRR(c, DW / 2 - 106, cy - 14, 212, 28, 3, '#ffd447');
          pixelText(c, hits === 0 && score1 === 0 && score2 === 0 ? 'PŘIPRAVTE SE!' : 'NOVÝ MÍČ!', DW / 2, cy, 9, '#120f26', 'center');
        }

        if (flash > 0) {
          c.fillStyle = 'rgba(255,244,214,' + clamp(flash * 1.1, 0, 0.3) + ')';
          c.fillRect(0, 0, DW, DH);
        }
      }

      /* ---------- vstup ---------- */
      function bindPad(btn) {
        const player = btn.dataset.p === '1' ? 'p1' : 'p2';
        const dir = btn.dataset.d === 'up' ? -1 : 1;
        ctx.listen(btn, 'pointerdown', function (ev) {
          ev.preventDefault();
          btn.classList.add('is-down');
          try { btn.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
          pad[player] = dir;
          input[player] = dir;
        });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) {
          ctx.listen(btn, t, function () {
            btn.classList.remove('is-down');
            if (pad[player] === dir) pad[player] = 0;
            if (keyIn[player] === 0) input[player] = pad[player];
          });
        });
      }
      root.querySelectorAll('.pong-btn').forEach(bindPad);

      const keys = { w: ['p1', -1], W: ['p1', -1], s: ['p1', 1], S: ['p1', 1], ArrowUp: ['p2', -1], ArrowDown: ['p2', 1] };
      const down = {};
      function refreshKeys() {
        const k1 = (down.s || down.S ? 1 : 0) - (down.w || down.W ? 1 : 0);
        const k2 = (down.ArrowDown ? 1 : 0) - (down.ArrowUp ? 1 : 0);
        keyIn.p1 = clamp(k1, -1, 1); keyIn.p2 = clamp(k2, -1, 1);
        input.p1 = keyIn.p1 || pad.p1;
        input.p2 = keyIn.p2 || pad.p2;
      }
      ctx.listen(window, 'keydown', function (ev) {
        if (!keys[ev.key]) return;
        ev.preventDefault();
        down[ev.key] = true;
        refreshKeys();
      });
      ctx.listen(window, 'keyup', function (ev) {
        if (!keys[ev.key]) return;
        down[ev.key] = false;
        refreshKeys();
      });
      ctx.onCleanup(function () { pad.p1 = pad.p2 = 0; keyIn.p1 = keyIn.p2 = 0; input = { p1: 0, p2: 0 }; });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) {
        view = { w: w, h: h, dpr: dpr };
        k = w / DW; DH = h / k;
        draw();
      });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); };
      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

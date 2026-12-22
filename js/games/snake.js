/* 01 – HAD (Snake) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, fillRR, strokeRR, rand, pixelText, rr } = A;
  const N = 18;

  A.register({
    id: 'snake',
    getScore: function () { return 0; },
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root snake-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell"><span>SKÓRE</span><strong data-h="score">0</strong></div>' +
          '<div class="hud-cell is-accent"><span>DÉLKA</span><strong data-h="len">3</strong></div>' +
          '<div class="hud-cell"><span>TEMPO</span><strong data-h="speed">1×</strong></div>' +
        '</div>' +
        '<div class="play-area snake-play"><canvas></canvas></div>' +
        '<div class="snake-controls">' +
          '<div class="snake-tip"><b>TAHY PRSTEM</b><span>nebo šipky na klávesnici</span></div>' +
          '<div class="dpad" role="group" aria-label="Ovládání hada">' +
            '<button class="ctl-btn up" type="button" data-dir="up" aria-label="Nahoru"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3h2v2h2v2h2v2h-2V8H9V6H7v2H5v2H3V8h2V6h2z" fill="currentColor"/></svg></button>' +
            '<button class="ctl-btn left" type="button" data-dir="left" aria-label="Vlevo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 7h2V5h2V3h2v2H7v2h6v2H7v2h2v2H7v-2H5V9H3z" fill="currentColor"/></svg></button>' +
            '<span class="dpad-center" aria-hidden="true"></span>' +
            '<button class="ctl-btn right" type="button" data-dir="right" aria-label="Vpravo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8h-2V6h-2V4H7v2h2v1H3v2h6v1H7v2h2v-2h2V9h2z" fill="currentColor"/></svg></button>' +
            '<button class="ctl-btn down" type="button" data-dir="down" aria-label="Dolů"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3H7v2H5v2H3v2h2V8h2v2h2v2h2v-2H9v-2h2V6H9z" fill="currentColor"/></svg></button>' +
          '</div>' +
        '</div>';

      ctx.stage.appendChild(root);
      const canvas = root.querySelector('canvas');
      const playEl = root.querySelector('.snake-play');
      const c = canvas.getContext('2d');
      const hud = {
        score: root.querySelector('[data-h="score"]'),
        len: root.querySelector('[data-h="len"]'),
        speed: root.querySelector('[data-h="speed"]')
      };

      const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
      let snake = [], dir = DIRS.right, queue = [], food = { x: 12, y: 6, gold: false, t: 0 };
      let score = 0, eaten = 0, growth = 0, stepAcc = 0, speed = 6.2;
      let particles = [], floaters = [], flash = 0, time = 0;
      let view = { w: 0, h: 0 };
      ctx.getScore = function () { return score; };

      function setScore(v) {
        score = v;
        if (typeof ctx.setScore === 'function') ctx.setScore(score);
        hud.score.textContent = A.fmt(score);
      }
      function reset() {
        const cy = Math.floor(N / 2);
        snake = [{ x: 6, y: cy }, { x: 5, y: cy }, { x: 4, y: cy }];
        dir = DIRS.right; queue = [];
        score = 0; eaten = 0; growth = 0; stepAcc = 0; speed = 6.2;
        particles = []; floaters = []; flash = 0;
        hud.score.textContent = '0'; hud.len.textContent = '3'; hud.speed.textContent = '1×';
        if (typeof ctx.setScore === 'function') ctx.setScore(0);
        spawnFood();
      }

      function spawnFood() {
        const free = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          if (!snake.some(s => s.x === x && s.y === y)) free.push({ x, y });
        }
        if (!free.length) { food = null; return; }
        const p = free[Math.floor(Math.random() * free.length)];
        const gold = (eaten + 1) % 5 === 0;
        food = { x: p.x, y: p.y, gold: gold, t: gold ? 7 : 0 };
      }

      function queueDir(name) {
        const d = DIRS[name];
        const st = ctx.state;
        if (!d || !st.started || st.paused || st.over) return;
        if (queue.length >= 2) return;
        const last = queue.length ? queue[queue.length - 1] : dir;
        if (d.x === last.x && d.y === last.y) return;
        if (d.x === -last.x && d.y === -last.y) return;
        queue.push(d);
      }

      function burst(gx, gy, color, n) {
        for (let i = 0; i < n; i++) {
          particles.push({
            x: gx + 0.5, y: gy + 0.5, vx: rand(-3.2, 3.2), vy: rand(-3.8, -0.6),
            life: rand(0.3, 0.65), max: 0.65, color: color, size: rand(0.12, 0.3)
          });
        }
      }
      function floatText(gx, gy, text, color) {
        floaters.push({ x: gx + 0.5, y: gy, text: text, color: color, life: 0.8, max: 0.8 });
      }

      function die() {
        if (ctx.state.over) return;
        SoundHit();
        ctx.gameOver({
          score: score, title: 'HAD ZKOLABOVAL',
          message: 'Narazil jsi do vlastního těla. Příště toč včas a nech si odstup!',
          extra: [{ label: 'DÉLKA', value: snake.length + ' dílců' }, { label: 'JABLEK', value: String(eaten) }]
        });
      }
      function SoundHit() { A.Sound.play('hit'); }

      function step() {
        if (queue.length) {
          const nd = queue.shift();
          if (!(nd.x === -dir.x && nd.y === -dir.y)) dir = nd;
        }
        const head = snake[0];
        const nh = { x: (head.x + dir.x + N) % N, y: (head.y + dir.y + N) % N };
        const willGrow = growth > 0;
        const limit = willGrow ? snake.length : snake.length - 1;
        for (let i = 0; i < limit; i++) {
          if (snake[i].x === nh.x && snake[i].y === nh.y) { die(); return; }
        }
        snake.unshift(nh);
        if (willGrow) growth--; else snake.pop();

        if (food && nh.x === food.x && nh.y === food.y) {
          const wasGold = food.gold;
          setScore(score + (wasGold ? 3 : 1));
          eaten++;
          growth += wasGold ? 2 : 1;
          burst(food.x, food.y, wasGold ? '#ffd447' : '#ff5d73', wasGold ? 18 : 11);
          floatText(food.x, food.y - 0.4, wasGold ? '+3' : '+1', wasGold ? '#ffd447' : '#fff4d6');
          A.Sound.play(wasGold ? 'power' : 'eat');
          flash = 0.12;
          speed = Math.min(13.2, 6.2 + Math.floor(eaten / 3) * 0.55 + eaten * 0.12);
          spawnFood();
          hud.len.textContent = String(snake.length);
          hud.speed.textContent = (1 + Math.floor(eaten / 3)) + '×';
          if (snake.length >= N * N) {
            setScore(score + 1000);
            ctx.gameOver({ score: score, title: 'DOKONALÝ HAD', message: 'Vyplnil jsi celou plochu! To se vidí jednou za život.', extra: [{ label: 'DÉLKA', value: N * N + ' dílců' }] });
          }
        }
      }

      function update(dt) {
        time += dt;
        flash = Math.max(0, flash - dt);
        if (food && food.gold) {
          food.t -= dt;
          if (food.t <= 0) { food.gold = false; }
        }
        particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 9 * dt; p.life -= dt; });
        particles = particles.filter(p => p.life > 0);
        floaters.forEach(f => { f.y -= 0.9 * dt; f.life -= dt; });
        floaters = floaters.filter(f => f.life > 0);

        const stepTime = 1 / speed;
        stepAcc += dt;
        let guard = 0;
        while (stepAcc >= stepTime && guard++ < 4 && !ctx.state.over) {
          stepAcc -= stepTime;
          step();
        }
        if (food) food.bob = Math.sin(time * 5) * 0.08;
        draw();
      }

      function boardMetrics(w, h) {
        const pad = Math.max(8, Math.min(w, h) * 0.025);
        const size = Math.floor(Math.min(w, h) - pad * 2);
        const cell = Math.floor(size / N);
        const bw = cell * N;
        return { cell, bw, bx: Math.floor((w - bw) / 2), by: Math.floor((h - bw) / 2) };
      }

      function draw() {
        const w = view.w, h = view.h;
        if (!w || !h) return;
        const dpr = view.dpr || 1;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);

        const m = boardMetrics(w, h);
        // jemný rastr pozadí
        c.fillStyle = 'rgba(139,224,90,0.035)';
        for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 16) c.fillRect(x, y, 1, 1);

        // stín a rámeček plochy
        c.fillStyle = '#030b08';
        c.fillRect(m.bx - 3, m.by + 4, m.bw + 10, m.bw + 6);
        c.fillStyle = '#143d2d';
        c.fillRect(m.bx - 5, m.by - 5, m.bw + 10, m.bw + 10);
        c.fillStyle = '#1f5d45';
        c.fillRect(m.bx - 5, m.by - 5, m.bw + 10, 2);
        c.fillStyle = '#0b241a';
        c.fillRect(m.bx - 5, m.by + m.bw + 3, m.bw + 10, 2);
        c.fillStyle = flash > 0 ? '#173e2c' : '#0a1f18';
        c.fillRect(m.bx, m.by, m.bw, m.bw);

        // šachovnice
        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            if ((x + y) % 2 === 0) {
              c.fillStyle = 'rgba(139,224,90,0.045)';
              c.fillRect(m.bx + x * m.cell, m.by + y * m.cell, m.cell, m.cell);
            }
          }
        }

        // jablko
        if (food) {
          const fx = m.bx + food.x * m.cell;
          const fy = m.by + food.y * m.cell + (food.bob || 0) * m.cell;
          const cs = m.cell;
          const goldPulse = food.gold ? 0.5 + 0.5 * Math.sin(time * 12) : 0;
          const main = food.gold ? '#ffd447' : '#ff4d6a';
          const dark = food.gold ? '#b57518' : '#9f1f3f';
          const light = food.gold ? '#fff4b0' : '#ffb3c0';
          if (food.gold) {
            c.fillStyle = 'rgba(255,212,71,' + (0.12 + goldPulse * 0.16) + ')';
            c.fillRect(fx - cs * 0.25, fy - cs * 0.25, cs * 1.5, cs * 1.5);
          }
          // stín
          c.fillStyle = 'rgba(0,0,0,.35)';
          c.fillRect(fx + cs * 0.16, fy + cs * 0.78, cs * 0.7, cs * 0.14);
          // tělo jablka z pixelových bloků
          fillRR(c, fx + cs * 0.13, fy + cs * 0.22, cs * 0.74, cs * 0.64, cs * 0.22, dark);
          fillRR(c, fx + cs * 0.19, fy + cs * 0.18, cs * 0.62, cs * 0.58, cs * 0.2, main);
          c.fillStyle = dark; c.fillRect(fx + cs * 0.27, fy + cs * 0.34, cs * 0.17, cs * 0.17);
          c.fillStyle = light; c.fillRect(fx + cs * 0.27, fy + cs * 0.34, cs * 0.1, cs * 0.1);
          // stopka a lístek
          c.fillStyle = '#f7e8c6'; c.fillRect(fx + cs * 0.47, fy + cs * 0.04, cs * 0.09, cs * 0.2);
          c.fillStyle = '#8be05a'; c.fillRect(fx + cs * 0.56, fy + cs * 0.06, cs * 0.2, cs * 0.1);
          if (food.gold) {
            const sp = Math.sin(time * 8 + food.x) * cs * 0.1;
            c.fillStyle = '#fff7cc';
            c.fillRect(fx - cs * 0.18 + sp, fy - cs * 0.08, Math.max(2, cs * 0.1), Math.max(2, cs * 0.1));
            c.fillRect(fx + cs * 1.04 - sp, fy + cs * 0.1, Math.max(2, cs * 0.08), Math.max(2, cs * 0.08));
          }
        }

        // had – nejdřív obrysy, pak tělo
        for (let i = snake.length - 1; i >= 0; i--) {
          const s = snake[i];
          const x = m.bx + s.x * m.cell + 1, y = m.by + s.y * m.cell + 1, ww = m.cell - 2, hh = m.cell - 2;
          fillRR(c, x, y, ww, hh, Math.max(2, m.cell * 0.2), i === 0 ? '#0c402b' : '#0b3826');
        }
        for (let i = snake.length - 1; i >= 0; i--) {
          const s = snake[i];
          const x = m.bx + s.x * m.cell + 2, y = m.by + s.y * m.cell + 2, ww = m.cell - 4, hh = m.cell - 4;
          const head = i === 0;
          const body = head ? '#8cf05a' : (i % 2 ? '#5fdb55' : '#52d15a');
          fillRR(c, x, y, ww, hh, Math.max(2, m.cell * 0.18), body);
          // horní lesk
          c.fillStyle = head ? '#d2ff8a' : 'rgba(200,255,140,.42)';
          c.fillRect(x + Math.max(2, m.cell * 0.14), y + Math.max(2, m.cell * 0.1), ww - Math.max(4, m.cell * 0.3), Math.max(2, m.cell * 0.1));
          if (!head) {
            c.fillStyle = 'rgba(8,60,38,.3)';
            c.fillRect(x + Math.max(2, m.cell * 0.14), y + hh - Math.max(2, m.cell * 0.16), ww - Math.max(4, m.cell * 0.3), Math.max(2, m.cell * 0.08));
          }
        }
        // hlava – oči podle směru
        if (snake.length) {
          const s = snake[0];
          const hx = m.bx + s.x * m.cell, hy = m.by + s.y * m.cell, cs = m.cell;
          const es = Math.max(3, Math.round(cs * 0.2));
          const dx = dir.x, dy = dir.y;
          let e1, e2;
          if (dx !== 0) {
            e1 = { x: hx + cs * 0.5 + dx * cs * 0.14, y: hy + cs * 0.26 };
            e2 = { x: hx + cs * 0.5 + dx * cs * 0.14, y: hy + cs * 0.62 };
          } else {
            e1 = { x: hx + cs * 0.26, y: hy + cs * 0.5 + dy * cs * 0.14 };
            e2 = { x: hx + cs * 0.62, y: hy + cs * 0.5 + dy * cs * 0.14 };
          }
          [e1, e2].forEach(function (e) {
            c.fillStyle = '#fffdf2';
            c.fillRect(e.x - es / 2, e.y - es / 2, es, es);
            c.fillStyle = '#0a1f18';
            c.fillRect(e.x - es / 2 + (dx > 0 ? es * 0.3 : (dx < 0 ? es * 0.1 : es * 0.25)), e.y - es / 2 + (dy > 0 ? es * 0.3 : (dy < 0 ? es * 0.1 : es * 0.25)), Math.max(2, es * 0.5), Math.max(2, es * 0.5));
          });
          // růžový jazýček
          if (time % 1.4 < 0.22) {
            c.fillStyle = '#ff5d73';
            const tx = hx + cs * 0.5 + dx * cs * 0.46 - (dx === 0 ? cs * 0.05 : 0);
            const ty = hy + cs * 0.5 + dy * cs * 0.46 - (dy === 0 ? cs * 0.05 : 0);
            c.fillRect(tx, ty, Math.max(2, cs * (dx !== 0 ? 0.2 : 0.1)), Math.max(2, cs * (dy !== 0 ? 0.2 : 0.1)));
          }
        }

        // částice
        particles.forEach(p => {
          const px = m.bx + p.x * m.cell, py = m.by + p.y * m.cell;
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color;
          const ps = Math.max(2, p.size * m.cell);
          c.fillRect(px, py, ps, ps);
        });
        c.globalAlpha = 1;

        // plovoucí čísla
        floaters.forEach(f => {
          c.globalAlpha = clamp(f.life / f.max, 0, 1);
          pixelText(c, f.text, m.bx + f.x * m.cell, m.by + f.y * m.cell, Math.max(8, Math.round(m.cell * 0.55)), f.color, 'center', '#06140f');
        });
        c.globalAlpha = 1;
      }

      /* ---------- vstup ---------- */
      root.querySelectorAll('[data-dir]').forEach(function (btn) {
        const name = btn.dataset.dir;
        ctx.listen(btn, 'pointerdown', function (ev) {
          ev.preventDefault();
          btn.classList.add('is-down');
          queueDir(name);
        });
        ctx.listen(btn, 'pointerup', function () { btn.classList.remove('is-down'); });
        ctx.listen(btn, 'pointercancel', function () { btn.classList.remove('is-down'); });
        ctx.listen(btn, 'pointerleave', function () { btn.classList.remove('is-down'); });
        ctx.listen(btn, 'click', function (ev) { if (ev.detail === 0) queueDir(name); });
      });

      const keyMap = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
      ctx.listen(window, 'keydown', function (ev) {
        const name = keyMap[ev.key];
        if (!name || !currentPlaying()) return;
        ev.preventDefault();
        queueDir(name);
      });
      function currentPlaying() {
        const st = ctx.state;
        return st.started && !st.paused && !st.over;
      }

      // tahy prstem
      let swipe = null;
      ctx.listen(playEl, 'pointerdown', function (ev) {
        if (!currentPlaying()) return;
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

      /* ---------- velikost a start ---------- */
      reset();
      const fit = ctx.fitCanvas(canvas, function (w, h, dpr) { view = { w: w, h: h, dpr: dpr }; draw(); });
      ctx.redraw = function () { draw(); };

      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

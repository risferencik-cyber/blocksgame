/* 10 – VESMÍR (střílečka jako Space Invaders) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, rand, pixelText, hexA } = A;

  const DW = 360, COLS = 7, ROWS = 4;
  const AW = 16, AH = 12, COLW = 25, ROWH = 22, PX = 2;
  const FLEET_W = (COLS - 1) * COLW + AW;
  const SHIP_W = 22, SHIP_H = 14;

  const ALIEN_MAPS = [
    [ // 30 bodů – nahoře
      ['..a..a..', '...aa...', '..aaaa..', '.aa..aa.', 'aaaaaaaa', 'a.a..a.a'],
      ['..a..a..', '...aa...', '..aaaa..', '.aa..aa.', 'aaaaaaaa', '..a..a..']
    ],
    [ // 20 bodů – uprostřed
      ['..a..a..', 'a..aa..a', 'a.aaaa.a', 'aaaaaaaa', '..a..a..', '.a.a.a.a'],
      ['..a..a..', 'a..aa..a', 'a.aaaa.a', 'aaaaaaaa', '.a.aa.a.', 'a.a..a.a']
    ],
    [ // 10 bodů – dole
      ['...aa...', '..aaaa..', '.aaaaaa.', 'aa.aa.aa', 'aaaaaaaa', 'a.a..a.a'],
      ['...aa...', '..aaaa..', '.aaaaaa.', 'aa.aa.aa', 'aaaaaaaa', '.aa..aa.']
    ]
  ];
  const ROW_TYPE = [0, 1, 1, 2];
  const TYPE_COLOR = ['#ff76c8', '#ffd447', '#8be05a'];
  const TYPE_POINTS = [30, 20, 10];

  const SHIP = [
    '.....a.....',
    '....aaa....',
    '....aba....',
    '.aaaaaaaaa.',
    'aaaaaaaaaaa',
    'aa.aaaaa.aa',
    'a...a.a...a'
  ];

  function drawMap(c, rows, pal, x, y, px) {
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let i = 0; i < row.length; i++) {
        const ch = row.charAt(i);
        if (ch === '.') continue;
        c.fillStyle = pal[ch];
        c.fillRect(x + i * px, y + r * px, px, px);
      }
    }
  }

  A.register({
    id: 'space',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root space-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell"><span>SKÓRE</span><strong data-h="score">0</strong></div>' +
          '<div class="hud-cell is-accent"><span>VLNA</span><strong data-h="wave">1</strong></div>' +
          '<div class="hud-cell"><span>ŽIVOTY</span><strong data-h="lives">3</strong></div>' +
        '</div>' +
        '<div class="play-area space-play"><canvas></canvas></div>' +
        '<div class="space-controls">' +
          '<div class="space-move">' +
            '<button class="ctl-btn" type="button" data-k="left" aria-label="Doleva"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 7h2V5h2V3h2v2H7v2h6v2H7v2h2v2H7v-2H5V9H3z" fill="currentColor"/></svg></button>' +
            '<button class="ctl-btn" type="button" data-k="right" aria-label="Doprava"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8h-2V6h-2V4H7v2h2v1H3v2h6v1H7v2h2v-2h2V9h2z" fill="currentColor"/></svg></button>' +
          '</div>' +
          '<button class="ctl-btn space-fire" type="button" data-k="fire" aria-label="Pál">PÁL</button>' +
        '</div>';
      ctx.stage.appendChild(root);

      const canvas = root.querySelector('canvas');
      const playEl = root.querySelector('.space-play');
      const c = canvas.getContext('2d');
      const hud = {
        score: root.querySelector('[data-h="score"]'),
        wave: root.querySelector('[data-h="wave"]'),
        lives: root.querySelector('[data-h="lives"]')
      };
      let view = { w: 0, h: 0, dpr: 1 };
      let k = 1, DH = 600; // měřítko design -> CSS px a výška plochy v design jednotkách

      let aliens, fleet, ship, bullets, bombs, particles, floaters, stars;
      let score, wave, lives, aliveCount, kills, invuln, fireCd, bombT, waveT, overT, time, flash, hintT;
      let input = { left: false, right: false, fire: false };

      ctx.getScore = function () { return score; };

      function setScore(v) { score = v; hud.score.textContent = A.fmt(score); if (typeof ctx.setScore === 'function') ctx.setScore(score); }
      function updateHud() {
        hud.score.textContent = A.fmt(score);
        hud.wave.textContent = String(wave);
        hud.lives.textContent = String(Math.max(0, lives));
        if (typeof ctx.setScore === 'function') ctx.setScore(score);
      }

      function playing() {
        const st = ctx.state;
        return st.started && !st.paused && !st.over && !overT;
      }

      function makeStars() {
        stars = [];
        for (let i = 0; i < 46; i++) stars.push({ x: rand(0, DW), y: rand(0, 1), s: Math.random() < 0.25 ? 2 : 1, sp: rand(4, 16), ph: rand(0, 6.28) });
      }

      function makeFleet() {
        aliens = [];
        for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
          aliens.push({ col: col, row: r, alive: true, type: ROW_TYPE[r] });
        }
        aliveCount = aliens.length;
        fleet = { x: Math.round((DW - FLEET_W) / 2), y: 46, dir: 1, stepT: 0, frame: 0 };
      }

      function resetShip() {
        ship = { x: DW / 2, y: DH - 26, dead: false };
      }

      function reset() {
        makeStars();
        score = 0; wave = 1; lives = 3; kills = 0; invuln = 0; fireCd = 0; bombT = 2.2; waveT = 0; overT = 0; time = 0; flash = 0; hintT = 2.2;
        bullets = []; bombs = []; particles = []; floaters = [];
        input = { left: false, right: false, fire: false };
        makeFleet(); resetShip();
        updateHud();
      }

      function stepTime() {
        const dead = ROWS * COLS - aliveCount;
        return 0.52 / (1 + dead * 0.035 + (wave - 1) * 0.22);
      }

      function fleetDown() {
        for (let i = 0; i < aliens.length; i++) {
          const a = aliens[i];
          if (a.alive && fleet.y + a.row * ROWH + AH >= ship.y - 4) return true;
        }
        return false;
      }

      function alienRect(a) {
        return { x: fleet.x + a.col * COLW, y: fleet.y + a.row * ROWH, w: AW, h: AH };
      }

      function burst(x, y, color, n, power) {
        for (let i = 0; i < n; i++) {
          const ang = rand(0, Math.PI * 2), sp = rand(20, power || 110);
          particles.push({ x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: rand(0.25, 0.6), max: 0.6, color: i % 3 === 0 ? '#fff4d6' : color, size: rand(2, 4) });
        }
      }

      function shoot() {
        if (fireCd > 0 || bullets.length > 0) return;
        bullets.push({ x: ship.x, y: ship.y - 8 });
        fireCd = 0.16;
        A.Sound.play('shoot');
      }

      function hitShip() {
        if (invuln > 0 || ship.dead) return;
        lives--;
        invuln = 1.7;
        flash = 0.35;
        burst(ship.x, ship.y, '#35d6c4', 26, 150);
        A.Sound.play('explode');
        bombs = [];
        updateHud();
        if (lives <= 0) {
          ship.dead = true;
          overT = 0.9;
        }
      }

      function killAlien(a, idx) {
        a.alive = false;
        aliveCount--;
        kills++;
        const r = alienRect(a);
        const pts = TYPE_POINTS[a.type];
        setScore(score + pts);
        burst(r.x + AW / 2, r.y + AH / 2, TYPE_COLOR[a.type], 12, 120);
        floaters.push({ x: r.x + AW / 2, y: r.y, text: '+' + pts, life: 0.7, max: 0.7, color: TYPE_COLOR[a.type] });
        A.Sound.play(aliveCount === 0 ? 'level' : 'hit');
        if (aliveCount <= 0) {
          // vlna vyčištěna
          const bonus = 50 * wave;
          setScore(score + bonus);
          floaters.push({ x: DW / 2, y: DH * 0.42, text: 'VLNA ' + (wave + 1), life: 1.3, max: 1.3, color: '#ffd447' });
          floaters.push({ x: DW / 2, y: DH * 0.42 + 18, text: '+' + bonus, life: 1.3, max: 1.3, color: '#35d6c4' });
          waveT = 1.35;
          bombs = []; bullets = [];
        }
      }

      function update(dt) {
        time += dt;
        flash = Math.max(0, flash - dt);
        hintT = Math.max(0, hintT - dt);
        if (invuln > 0) invuln = Math.max(0, invuln - dt);
        if (fireCd > 0) fireCd -= dt;
        particles.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
        particles = particles.filter(function (p) { return p.life > 0; });
        floaters.forEach(function (f) { f.y -= 22 * dt; f.life -= dt; });
        floaters = floaters.filter(function (f) { return f.life > 0; });

        if (overT > 0) {
          overT -= dt;
          if (overT <= 0) {
            overT = 0;
            ctx.gameOver({
              score: score, title: 'LOĎ JE NA ŠROT',
              message: 'Mimozemšťané tě dostali. Zkus to znovu – nejdřív ukliď spodní řady, míří přesněji!',
              extra: [{ label: 'VLNA', value: String(wave) }, { label: 'SESTŘELENO', value: String(kills) }]
            });
          }
          draw();
          return;
        }

        // čekání na novou vlnu
        if (waveT > 0) {
          waveT -= dt;
          if (waveT <= 0) {
            waveT = 0; wave++;
            makeFleet(); bombs = []; bullets = [];
            bombT = 1.8; invuln = Math.max(invuln, 1.0);
            updateHud();
          }
          draw();
          return;
        }

        // hráč
        const mv = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (mv !== 0 && !ship.dead) ship.x = clamp(ship.x + mv * 185 * dt, SHIP_W / 2 + 4, DW - SHIP_W / 2 - 4);
        if (input.fire) shoot();

        // střela hráče
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.y -= 270 * dt;
          if (b.y < -8) { bullets.splice(i, 1); continue; }
          for (let j = 0; j < aliens.length; j++) {
            const a = aliens[j];
            if (!a.alive) continue;
            const r = alienRect(a);
            if (b.x + 1 >= r.x && b.x - 1 <= r.x + r.w && b.y <= r.y + r.h && b.y >= r.y - 2) {
              bullets.splice(i, 1);
              killAlien(a, j);
              break;
            }
          }
        }

        if (waveT <= 0) {
          // pochod flotily
          fleet.stepT += dt;
          const st = stepTime();
          while (fleet.stepT >= st) {
            fleet.stepT -= st;
            const nx = fleet.x + fleet.dir * 5;
            if (nx < 8 || nx > DW - 8 - FLEET_W) {
              fleet.dir *= -1;
              fleet.y += 9;
            } else {
              fleet.x = nx;
            }
            fleet.frame = fleet.frame ? 0 : 1;
            if (fleetDown()) {
              // mimozemšťané přistáli
              lives = 0; updateHud();
              ctx.gameOver({
                score: score, title: 'MIMOZEMŠŤANÉ PŘISTÁLI',
                message: 'Flotila se dostala až k tvé lodi. Pal rychleji a nenech je sestoupit!',
                extra: [{ label: 'VLNA', value: String(wave) }, { label: 'SESTŘELENO', value: String(kills) }]
              });
              return;
            }
          }

          // bombardování
          bombT -= dt * (1 + (wave - 1) * 0.15 + (ROWS * COLS - aliveCount) * 0.02);
          if (bombT <= 0) {
            bombT = rand(0.9, 2.1);
            const shooters = [];
            for (let col = 0; col < COLS; col++) {
              let best = null;
              for (let j = 0; j < aliens.length; j++) {
                const a = aliens[j];
                if (a.alive && a.col === col && (!best || a.row > best.row)) best = a;
              }
              if (best) shooters.push(best);
            }
            if (shooters.length) {
              const a = shooters[Math.floor(Math.random() * shooters.length)];
              const r = alienRect(a);
              bombs.push({ x: r.x + AW / 2, y: r.y + AH, ph: rand(0, 6.28) });
            }
          }
        }

        // bomby
        for (let i = bombs.length - 1; i >= 0; i--) {
          const b = bombs[i];
          b.y += (105 + (wave - 1) * 12) * dt;
          if (b.y > DH + 10) { bombs.splice(i, 1); continue; }
          if (!ship.dead && invuln <= 0 &&
              b.x + 3 >= ship.x - SHIP_W / 2 && b.x - 3 <= ship.x + SHIP_W / 2 &&
              b.y + 6 >= ship.y && b.y <= ship.y + SHIP_H) {
            bombs.splice(i, 1);
            hitShip();
          }
        }

        draw();
      }

      function draw() {
        const w = view.w, h = view.h;
        if (!w || !h) return;
        const dpr = view.dpr || 1;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);

        c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
        // pozadí
        c.fillStyle = '#050b1e';
        c.fillRect(0, 0, DW, DH);
        c.fillStyle = 'rgba(52,86,160,.12)';
        c.fillRect(0, DH - 18, DW, 18);
        // hvězdy
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2 + s.ph));
          c.fillStyle = 'rgba(255,244,214,' + a.toFixed(2) + ')';
          c.fillRect(Math.round(s.x), Math.round((s.y * DH + time * s.sp) % DH), s.s, s.s);
        }

        // mimozemšťané
        for (let j = 0; j < aliens.length; j++) {
          const a = aliens[j];
          if (!a.alive) continue;
          const ax = fleet.x + a.col * COLW, ay = fleet.y + a.row * ROWH;
          const frames = ALIEN_MAPS[a.type];
          const rows = frames[fleet.frame % frames.length];
          const col = TYPE_COLOR[a.type];
          // jemná záře
          c.fillStyle = hexA(col, 0.1);
          c.fillRect(ax - 2, ay - 2, AW + 4, AH + 4);
          drawMap(c, rows, { a: col }, ax, ay, PX);
        }

        // střela hráče
        for (let i = 0; i < bullets.length; i++) {
          const b = bullets[i];
          c.fillStyle = 'rgba(255,212,71,.28)';
          c.fillRect(Math.round(b.x) - 3, Math.round(b.y) - 4, 6, 14);
          c.fillStyle = '#ffd447';
          c.fillRect(Math.round(b.x) - 1, Math.round(b.y), 2, 8);
          c.fillStyle = '#fff7d1';
          c.fillRect(Math.round(b.x) - 1, Math.round(b.y), 1, 4);
        }

        // bomby
        for (let i = 0; i < bombs.length; i++) {
          const b = bombs[i];
          const bx = Math.round(b.x), by = Math.round(b.y);
          c.fillStyle = '#ff5d73';
          c.fillRect(bx - 1, by, 3, 3);
          c.fillRect(bx - 2 + (Math.sin(time * 22 + b.ph) > 0 ? 1 : 0), by + 3, 3, 3);
          c.fillRect(bx - 3, by + 6, 2, 2);
          c.fillStyle = '#fff4d6';
          c.fillRect(bx - 1, by, 1, 2);
        }

        // loď
        if (!ship.dead && (invuln <= 0 || Math.floor(time * 14) % 2 === 0)) {
          const sx = Math.round(ship.x - SHIP_W / 2), sy = Math.round(ship.y);
          c.fillStyle = 'rgba(53,214,196,.12)';
          c.fillRect(sx - 4, sy - 4, SHIP_W + 8, SHIP_H + 10);
          drawMap(c, SHIP, { a: '#35d6c4', b: '#fff4d6' }, sx, sy, 2);
          // plamen motoru
          const fl = 2 + Math.floor(Math.abs(Math.sin(time * 26)) * 5);
          c.fillStyle = '#ffd447';
          c.fillRect(Math.round(ship.x) - 3, sy + SHIP_H, 2, fl);
          c.fillRect(Math.round(ship.x) + 1, sy + SHIP_H, 2, fl);
          c.fillStyle = '#ff8b3d';
          c.fillRect(Math.round(ship.x) - 3, sy + SHIP_H + fl - 2, 2, 2);
          c.fillRect(Math.round(ship.x) + 1, sy + SHIP_H + fl - 2, 2, 2);
        }

        // částice
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color;
          c.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
        }
        c.globalAlpha = 1;

        // plovoucí texty
        for (let i = 0; i < floaters.length; i++) {
          const f = floaters[i];
          c.globalAlpha = clamp(f.life / f.max, 0, 1);
          pixelText(c, f.text, f.x, f.y, 10, f.color, 'center', '#050b1e');
        }
        c.globalAlpha = 1;

        // nápověda na začátku
        if (hintT > 0) {
          c.globalAlpha = clamp(hintT / 0.5, 0, 1) * 0.95;
          c.fillStyle = '#120f26';
          c.fillRect(DW / 2 - 96, DH * 0.56 - 12, 192, 24);
          c.fillStyle = '#8be05a';
          c.fillRect(DW / 2 - 94, DH * 0.56 - 10, 188, 20);
          pixelText(c, 'PÁL A UHÝBEJ SE', DW / 2, DH * 0.56, 7, '#102a1c', 'center');
          c.globalAlpha = 1;
        }

        if (flash > 0) {
          c.fillStyle = 'rgba(255,120,140,' + clamp(flash * 1.2, 0, 0.4) + ')';
          c.fillRect(0, 0, DW, DH);
        }
      }

      /* ---------- vstup ---------- */
      function holdBtn(btn, key) {
        ctx.listen(btn, 'pointerdown', function (ev) {
          ev.preventDefault();
          btn.classList.add('is-down');
          try { btn.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
          input[key] = true;
          if (key === 'fire') { A.Sound.unlock(); if (playing()) { fireCd = 0; shoot(); } }
        });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) {
          ctx.listen(btn, t, function () { btn.classList.remove('is-down'); input[key] = false; });
        });
        ctx.listen(btn, 'click', function (ev) { if (ev.detail === 0 && key === 'fire') { fireCd = 0; shoot(); } });
      }
      holdBtn(root.querySelector('[data-k="left"]'), 'left');
      holdBtn(root.querySelector('[data-k="right"]'), 'right');
      holdBtn(root.querySelector('[data-k="fire"]'), 'fire');

      const keyState = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ' ': 'fire', ArrowUp: 'fire', w: 'fire', W: 'fire' };
      ctx.listen(window, 'keydown', function (ev) {
        const key = keyState[ev.key];
        if (!key || !playing()) return;
        ev.preventDefault();
        input[key] = true;
        if (key === 'fire' && !ev.repeat) { fireCd = 0; shoot(); }
      });
      ctx.listen(window, 'keyup', function (ev) {
        const key = keyState[ev.key];
        if (key) input[key] = false;
      });
      ctx.onCleanup(function () { input = { left: false, right: false, fire: false }; });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) {
        view = { w: w, h: h, dpr: dpr };
        k = w / DW; DH = h / k;
        if (ship) ship.y = DH - 26;
        draw();
      });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); };
      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

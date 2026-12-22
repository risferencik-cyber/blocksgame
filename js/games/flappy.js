/* 03 – PTÁČEK (flappy styl) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, pixelText, rand, fillRR } = A;

  const BIRD_DOWN = [
    '...KKKK....',
    '..KYYYYK...',
    '.KYWWKYYK..',
    '.KYWWKYYKK.',
    'KYYYYYYYYOO',
    'KWWYYYYYYOO',
    '.KYYYYYYK..',
    '..KKKKKK...'
  ];
  const BIRD_UP = [
    '...KKKK....',
    '..KYYYYK...',
    '.KYWWKYYK..',
    '.KYWWKYYKK.',
    'KWWYYYYYYOO',
    'KYYYYYYYYOO',
    '.KYYYYYYK..',
    '..KKKKKK...'
  ];
  const BIRD_COL = { K: '#120f26', Y: '#ffd447', W: '#fff4d6', O: '#ff9640' };

  A.register({
    id: 'flappy',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root flappy-root';
      root.innerHTML =
        '<div class="play-area flappy-play">' +
          '<canvas></canvas>' +
          '<div class="flappy-tap-hint" data-hint>KLEPNI = MÁVNUTÍ</div>' +
        '</div>' +
        '<div class="flappy-bottom">' +
          '<button class="flappy-tap-btn" type="button" data-flap>KLEPNI A MÁVNI</button>' +
          '<small>KLEPNOUT MŮŽEŠ KAMKOLI NA SCÉNU · MEZERNÍK TAKY FUNGUJE</small>' +
        '</div>';
      ctx.stage.appendChild(root);
      const playEl = root.querySelector('.flappy-play');
      const canvas = root.querySelector('canvas');
      const hintEl = root.querySelector('[data-hint]');
      const tapBtn = root.querySelector('[data-flap]');
      const c = canvas.getContext('2d');
      let view = { w: 0, h: 0, dpr: 1 };

      let bird, pipes, clouds, score, dead, deathTimer, started, time, speed, gap, groundY, S, shake, flash, particles, floaters, wingTimer, worldX, hintTimer;

      function getScore() { return score; }
      ctx.getScore = getScore;

      function cloudList() {
        clouds = [];
        for (let i = 0; i < 7; i++) {
          clouds.push({ x: Math.random(), y: rand(0.06, 0.42), s: rand(0.55, 1.15), v: rand(0.008, 0.02) });
        }
      }

      function reset() {
        view = { w: view.w || 360, h: view.h || 600, dpr: view.dpr || 1 };
        updateScale();
        bird = { x: 0, y: view.h * 0.42, vy: 0 };
        bird.x = view.w * 0.28;
        pipes = []; score = 0; dead = false; deathTimer = 0; started = false;
        time = 0; shake = 0; flash = 0; particles = []; floaters = []; wingTimer = 0; worldX = 0;
        speed = 155 * S; gap = 178 * S;
        hintTimer = 4;
        cloudList();
      }

      function updateScale() {
        S = clamp(view.h / 620, 0.72, 1.45);
        groundY = view.h - Math.max(52, view.h * 0.125);
      }

      function birdSize() { return { px: Math.max(2.4, 3.25 * S), w: 11 * Math.max(2.4, 3.25 * S), h: 8 * Math.max(2.4, 3.25 * S) }; }

      function spawnPipe() {
        const bs = birdSize();
        const last = pipes.length ? pipes[pipes.length - 1] : null;
        const x = last ? last.x + Math.max(190 * S, gap * 1.1) : view.w + 70 * S;
        const margin = 54 * S;
        const minGapY = margin;
        const maxGapY = groundY - gap - margin - 26 * S;
        let gy;
        if (last) {
          const lo = Math.max(minGapY, last.gapY - 95 * S);
          const hi = Math.min(maxGapY, last.gapY + 95 * S);
          gy = rand(lo, hi);
        } else {
          gy = rand(minGapY + (maxGapY - minGapY) * 0.15, maxGapY - (maxGapY - minGapY) * 0.15);
        }
        pipes.push({ x: x, gapY: gy, passed: false, wob: Math.random() * 6 });
      }

      function flap() {
        const st = ctx.state;
        if (!st.started || st.paused || st.over || dead) return;
        started = true;
        bird.vy = -425 * S;
        wingTimer = 0.13;
        A.Sound.play('flap');
        boostParticles(3);
      }

      function boostParticles(n) {
        const bs = birdSize();
        for (let i = 0; i < n; i++) {
          particles.push({
            x: bird.x - bs.w * 0.2, y: bird.y + rand(-4, 8) * S,
            vx: rand(-120, -30) * S, vy: rand(-40, 60) * S,
            life: rand(0.25, 0.5), max: 0.5, color: i % 2 ? '#fff4d6' : '#ffd447', size: rand(2, 4) * S
          });
        }
      }
      function burstFeathers() {
        const bs = birdSize();
        for (let i = 0; i < 14; i++) {
          particles.push({
            x: bird.x + rand(-8, 8) * S, y: bird.y + rand(-8, 8) * S,
            vx: rand(-160, 160) * S, vy: rand(-220, 40) * S,
            life: rand(0.35, 0.8), max: 0.8, color: i % 3 === 0 ? '#ff9640' : (i % 3 === 1 ? '#ffd447' : '#fff4d6'), size: rand(2, 5) * S
          });
        }
      }

      function die(reason) {
        if (dead) return;
        dead = true; deathTimer = 0.62; shake = 0.32; flash = 0.3;
        A.Sound.play('hit');
        burstFeathers();
        if (bird.y > groundY - 6 * S) bird.y = groundY - 6 * S;
        bird.vy = Math.max(bird.vy, -100 * S);
        deathReason = reason;
      }
      let deathReason = 'pipe';

      function finishDeath() {
        let title = 'PTÁČEK SPADL';
        let msg = 'První trubka je vždycky nejtěžší. Klepni o kousek dřív, ať ptáček nepadá moc rychle.';
        if (score >= 30) { title = 'LETECKÉ ESO'; msg = 'Třicet trubek! To už není náhoda, to je umění. Rekord držíš právem.'; }
        else if (score >= 15) { title = 'ZKUŠENÝ PILOT'; msg = 'Patnáct trubek za tebou! Ještě kousek a bude z tebe legendární eso.'; }
        else if (score >= 6) { title = 'PTAČÍ BUDÍK'; msg = 'Pěkný let! V dalším kole zkus kratší, rychlejší ťuknutí.'; }
        else if (deathReason === 'ground') { msg = 'Ptáček spadl na zem. Klepej častěji – každé ťuknutí ho nadzvedne.'; }
        else if (deathReason === 'ceiling') { msg = 'Až moc vysoko! Ptáček nemá rád strop, nech ho kousek popadnout.'; }
        ctx.gameOver({
          score: score, title: title, message: msg,
          extra: [{ label: 'TRUBKY', value: String(score) }, { label: 'ÚSPĚŠNOST', value: score >= 10 ? 'SKVĚLÁ' : (score >= 4 ? 'DOBRÁ' : 'NA STARTU') }]
        });
      }

      function update(dt) {
        time += dt;
        shake = Math.max(0, shake - dt);
        flash = Math.max(0, flash - dt);
        wingTimer = Math.max(0, wingTimer - dt);
        hintTimer -= dt;
        if (hintEl) hintEl.style.display = (hintTimer > 0 && !dead) ? '' : 'none';

        const bs = birdSize();
        const activeSpeed = (155 + Math.min(score * 4.2, 105)) * S;
        gap = Math.max(136 * S, (180 - score * 1.6) * S);
        speed = activeSpeed;
        worldX += activeSpeed * dt;

        // mraky
        clouds.forEach(cl => { cl.x -= (cl.v * dt * (0.7 + activeSpeed / 300)); if (cl.x < -0.15) { cl.x = 1.12; cl.y = rand(0.05, 0.4); cl.s = rand(0.55, 1.15); } });

        if (!dead) {
          bird.vy += 1500 * S * dt;
          if (bird.vy > 760 * S) bird.vy = 760 * S;
          bird.y += bird.vy * dt;
          // strop
          if (bird.y < bs.h * 0.42) {
            bird.y = bs.h * 0.42;
            if (bird.vy < 0) bird.vy = 0;
          }
          // trubky
          if (!pipes.length || pipes[pipes.length - 1].x < view.w - Math.max(190 * S, gap * 1.05)) spawnPipe();
          const r = bs.w * 0.29;
          const cx = bird.x, cy = bird.y;
          for (let i = 0; i < pipes.length; i++) {
            const p = pipes[i];
            p.x -= activeSpeed * dt;
            const pw = Math.max(52 * S, 62 * S);
            if (cx + r * 0.86 > p.x && cx - r * 0.86 < p.x + pw) {
              if (cy - r * 0.8 < p.gapY || cy + r * 0.8 > p.gapY + gap) { die('pipe'); break; }
            }
            if (!p.passed && p.x + pw < cx - r * 0.2) {
              p.passed = true;
              score++;
              A.Sound.play('coin');
              flash = 0.1;
              floaters.push({ x: cx, y: cy - bs.h, text: '+1', life: 0.65, max: 0.65, color: '#fff4d6' });
              for (let k = 0; k < 6; k++) particles.push({ x: cx + rand(-12, 16) * S, y: cy + rand(-12, 12) * S, vx: rand(20, 90) * S, vy: rand(-60, 20) * S, life: rand(0.25, 0.5), max: 0.5, color: '#ffd447', size: rand(2, 4) * S });
            }
          }
          while (pipes.length && pipes[0].x < -90 * S) pipes.shift();
          if (bird.y + bs.h * 0.3 >= groundY) { bird.y = groundY - bs.h * 0.3; die('ground'); }
        } else {
          // po smrti už jen doPadá
          bird.vy += 1600 * S * dt;
          bird.y += bird.vy * dt;
          const floor = groundY - bs.h * 0.3;
          if (bird.y > floor) { bird.y = floor; bird.vy = 0; }
          deathTimer -= dt;
          if (deathTimer <= 0) { finishDeath(); return; }
        }

        particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 360 * S * dt; p.life -= dt; });
        particles = particles.filter(p => p.life > 0);
        floaters.forEach(f => { f.y -= 38 * S * dt; f.life -= dt; });
        floaters = floaters.filter(f => f.life > 0);

        draw();
      }

      function drawPixelBird(g, cx, cy, scalePx, flapUp, rot) {
        const map = flapUp ? BIRD_UP : BIRD_DOWN;
        g.save();
        g.translate(cx, cy);
        g.rotate(rot);
        const w = 11 * scalePx, h = 8 * scalePx;
        g.translate(-w / 2, -h / 2);
        for (let y = 0; y < map.length; y++) {
          for (let x = 0; x < map[y].length; x++) {
            const ch = map[y][x];
            if (ch === '.') continue;
            g.fillStyle = BIRD_COL[ch];
            g.fillRect(Math.round(x * scalePx), Math.round(y * scalePx), Math.ceil(scalePx), Math.ceil(scalePx));
          }
        }
        g.restore();
        return { w: w, h: h };
      }

      function drawPixelSun(g, cx, cy, r, color) {
        const px = Math.max(3, Math.round(r / 7));
        g.fillStyle = color;
        for (let dy = -r; dy <= r; dy += px) {
          const half = Math.sqrt(Math.max(0, r * r - dy * dy));
          const q = Math.round(half / px) * px;
          if (q > 0) g.fillRect(Math.round(cx - q), Math.round(cy + dy), q * 2, px);
        }
      }

      function drawCloud(g, x, y, s) {
        const w = 46 * s * S, h = 11 * s * S;
        g.fillStyle = '#8fcbe2';
        g.fillRect(x + w * 0.08, y + h * 0.55, w, h * 0.38);
        g.fillRect(x + w * 0.25, y + h * 0.18, w * 0.45, h * 0.55);
        g.fillStyle = '#c8ecf9';
        g.fillRect(x + w * 0.12, y + h * 0.32, w * 0.68, h * 0.38);
        g.fillRect(x + w * 0.3, y, w * 0.3, h * 0.4);
        g.fillStyle = '#f0fbff';
        g.fillRect(x + w * 0.34, y + h * 0.08, w * 0.2, h * 0.2);
      }

      function drawPipe(g, p, pw) {
        const topEnd = Math.round(p.gapY), botStart = Math.round(p.gapY + gap);
        const capH = Math.max(13, 17 * S), capOver = Math.max(5, 6 * S);
        function tube(x, y, w, h, isCap) {
          if (h <= 0) return;
          // obrys
          g.fillStyle = '#0b3d2a'; g.fillRect(x, y, w, h);
          // tělo
          const inset = Math.max(2, 3 * S);
          g.fillStyle = '#2ea55b'; g.fillRect(x + inset, y, w - inset * 2, h);
          // levý světlý pruh
          g.fillStyle = '#57d77f'; g.fillRect(x + inset, y, Math.max(3, w * 0.14), h);
          g.fillStyle = '#9af2b3'; g.fillRect(x + inset + Math.max(1, w * 0.03), y, Math.max(2, w * 0.05), h);
          // pravý stín
          g.fillStyle = '#146b3c'; g.fillRect(x + w - inset - Math.max(4, w * 0.16), y, Math.max(4, w * 0.16), h);
          // pixelové švy
          g.fillStyle = 'rgba(11,61,42,.45)';
          const step = Math.max(14, 18 * S);
          for (let yy = y + step; yy < y + h - 2; yy += step) g.fillRect(x + w * 0.3, Math.round(yy), w * 0.38, Math.max(2, 2 * S));
          if (isCap) {
            g.fillStyle = '#b9ffd0'; g.fillRect(x + 2, y + 1, w - 4, Math.max(2, 2 * S));
          }
        }
        // horní trubka
        if (topEnd > capH) tube(p.x, -4, pw, topEnd - capH + 4, false);
        tube(p.x - capOver, topEnd - capH, pw + capOver * 2, capH, true);
        // spodní trubka
        tube(p.x - capOver, botStart, pw + capOver * 2, capH, true);
        tube(p.x, botStart + capH - 1, pw, groundY - (botStart + capH) + 3, false);
      }

      function draw() {
        const w = view.w, h = view.h;
        if (!w || !h) return;
        c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        c.clearRect(0, 0, w, h);
        c.save();
        if (shake > 0) c.translate(rand(-1, 1) * shake * 14, rand(-1, 1) * shake * 10);
        updateScale();

        // obloha – pruhy jako na staré arkádě
        const bands = [
          [0, 0.26, '#0f4166'], [0.26, 0.44, '#165b80'], [0.44, 0.62, '#1d7c94'],
          [0.62, 0.78, '#d97c62'], [0.78, 0.9, '#f5a85b'], [0.9, 1, '#ffc56b']
        ];
        bands.forEach(function (b) { c.fillStyle = b[2]; c.fillRect(0, Math.round(b[0] * h), w, Math.ceil((b[1] - b[0]) * h) + 1); });
        // dither přechody
        const ditherCols = ['#165b80', '#1d7c94', '#d97c62', '#f5a85b', '#ffc56b'];
        [0.26, 0.44, 0.62, 0.78, 0.9].forEach(function (fy, bi) {
          const y0 = Math.round(fy * h);
          const stepPx = Math.max(4, Math.round(5 * S));
          c.fillStyle = ditherCols[bi];
          for (let row = 0; row < 2; row++) {
            for (let x = (row % 2) * stepPx; x < w; x += stepPx * 2) {
              c.fillRect(x, y0 + row * stepPx, stepPx, Math.min(stepPx, Math.round(stepPx * 0.5)));
            }
          }
        });

        // slunce
        const sunX = w * 0.78, sunY = h * 0.2, sunR = 30 * S;
        c.fillStyle = 'rgba(255,212,71,.12)';
        drawPixelSun(c, sunX, sunY, sunR * 1.5, 'rgba(255,212,71,.12)');
        drawPixelSun(c, sunX, sunY, sunR, '#ffd447');
        drawPixelSun(c, sunX - sunR * 0.18, sunY - sunR * 0.18, sunR * 0.55, '#fff0a8');

        // mraky
        clouds.forEach(cl => drawCloud(c, cl.x * w, cl.y * groundY, cl.s));

        // vzdálené město
        const cityBase = groundY + 2;
        const scroll = worldX * 0.16;
        const bw = Math.max(20, 26 * S), gapB = Math.max(5, 7 * S);
        const total = bw + gapB, startIdx = Math.floor(scroll / total) - 1;
        for (let i = 0; i < Math.ceil(w / total) + 3; i++) {
          const idx = startIdx + i;
          const bh = (26 + ((idx * 37) % 5) * 11 + (idx % 3) * 6) * S;
          const x = Math.round(idx * total - scroll);
          c.fillStyle = '#16405b';
          c.fillRect(x, cityBase - bh, bw, bh);
          c.fillStyle = '#10324a';
          c.fillRect(x, cityBase - bh, Math.max(3, bw * 0.16), bh);
          c.fillStyle = '#ffd447';
          for (let wy = cityBase - bh + 6 * S; wy < cityBase - 8 * S; wy += 10 * S) {
            for (let wx = x + 5 * S; wx < x + bw - 5 * S; wx += 8 * S) {
              if (((Math.floor(wx) + Math.floor(wy)) % 3) !== 0) c.fillRect(Math.round(wx), Math.round(wy), Math.max(2, 2 * S), Math.max(2, 2.5 * S));
            }
          }
        }

        // trubky
        const pw = Math.max(52 * S, 62 * S);
        pipes.forEach(p => drawPipe(c, p, pw));

        // země
        const gy = Math.round(groundY);
        const gh = h - gy;
        c.fillStyle = '#071f1a'; c.fillRect(0, gy, w, gh);
        c.fillStyle = '#146b3c'; c.fillRect(0, gy, w, Math.max(3, 4 * S));
        c.fillStyle = '#57d77f'; c.fillRect(0, gy, w, Math.max(2, 2.5 * S));
        c.fillStyle = '#2ea55b'; c.fillRect(0, gy + Math.max(3, 4 * S), w, gh * 0.45);
        c.fillStyle = '#ffd447'; c.fillRect(0, gy + Math.max(3, 4 * S), w, Math.max(2, 3 * S));
        c.fillStyle = '#0b3d2a'; c.fillRect(0, gy + Math.max(6, 8 * S), w, Math.max(2, 2.5 * S));
        // šachovnice na zemi
        const px = Math.max(8, Math.round(11 * S));
        const off = -((worldX * 1.05) % (px * 2));
        c.fillStyle = 'rgba(7,31,26,.55)';
        const yFloor = gy + Math.max(10, 13 * S);
        for (let row = 0, y = yFloor; y < h; y += px, row++) {
          for (let x = off + (row % 2 ? px : 0); x < w; x += px * 2) {
            c.fillRect(Math.round(x), Math.round(y), px, px);
          }
        }
        // tráva
        c.fillStyle = '#8be05a';
        const goff = -((worldX * 1.05) % (px * 3));
        for (let x = goff; x < w; x += px * 3) c.fillRect(Math.round(x), gy + Math.max(2, 3 * S), Math.max(2, 3 * S), Math.max(2, 2.5 * S));

        // ptáček
        const bs = birdSize();
        const rot = dead ? clamp((deathTimer - 0.3) * 2.6, -0.2, 1.35) : clamp(bird.vy / (850 * S), -0.5, 1.15);
        drawPixelBird(c, bird.x, bird.y, bs.px, wingTimer > 0, rot);

        // částice
        particles.forEach(p => {
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color;
          c.fillRect(Math.round(p.x), Math.round(p.y), Math.max(2, p.size), Math.max(2, p.size));
        });
        c.globalAlpha = 1;
        floaters.forEach(f => {
          c.globalAlpha = clamp(f.life / f.max, 0, 1);
          pixelText(c, f.text, f.x, f.y, Math.round(10 * S), f.color, 'center', '#0b2a3d');
        });
        c.globalAlpha = 1;

        // skóre
        const scoreSize = Math.round(clamp(w * 0.085, 26, 40));
        pixelText(c, String(score), w / 2 + 3, Math.max(52, 58 * S) + 3, scoreSize, '#0b2a3d', 'center');
        pixelText(c, String(score), w / 2, Math.max(52, 58 * S), scoreSize, '#fff4d6', 'center');
        if (score > 0) pixelText(c, 'REKORD ' + A.fmt(Math.max(ctx.best(), score)), w / 2, Math.max(52, 58 * S) + scoreSize * 0.95 + 8, Math.max(6, 7 * S), '#ffe9bb', 'center', '#0b2a3d');

        c.restore();

        if (flash > 0) {
          c.fillStyle = 'rgba(255,244,214,' + clamp(flash * 1.6, 0, 0.5) + ')';
          c.fillRect(0, 0, w, h);
        }
      }

      /* ---------- vstup ---------- */
      function tapInput(ev) {
        const st = ctx.state;
        if (!st.started || st.paused || st.over) return;
        ev.preventDefault();
        flap();
      }
      ctx.listen(playEl, 'pointerdown', tapInput);
      ctx.listen(tapBtn, 'pointerdown', function (ev) { tapBtn.classList.add('is-down'); tapInput(ev); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { ctx.listen(tapBtn, t, function () { tapBtn.classList.remove('is-down'); }); });
      ctx.listen(tapBtn, 'click', function (ev) { if (ev.detail === 0) { ev.preventDefault(); flap(); } });
      ctx.listen(window, 'keydown', function (ev) {
        if (ev.key !== ' ' && ev.key !== 'ArrowUp' && ev.key !== 'Enter') return;
        const st = ctx.state;
        if (!st.started || st.paused || st.over) return;
        ev.preventDefault();
        if (!ev.repeat) flap();
      });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) { view = { w: w, h: h, dpr: dpr }; if (bird) { bird.x = w * 0.28; if (bird.y > h) bird.y = h * 0.4; } updateScale(); draw(); });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); flap(); };
      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

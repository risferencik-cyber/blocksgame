/* 07 – KVÁDR (rytmický auto-runner na motivy Geometry Dash) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, rand, pixelText, fillRR } = A;

  const T = 16, CUBE = 16, GROUND = 152, CEIL = 22;
  const BASE_SPEED = 150, MAX_SPEED = 265, JUMP_V = -330, GRAVITY = 940;

  A.register({
    id: 'dash',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root dash-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell"><span>SKÓRE</span><strong data-h="score">0</strong></div>' +
          '<div class="hud-cell is-accent"><span>VZDÁLENOST</span><strong data-h="dist">0 m</strong></div>' +
          '<div class="hud-cell"><span>RYCHLOST</span><strong data-h="speed">1.0×</strong></div>' +
        '</div>' +
        '<div class="play-area dash-play"><canvas></canvas></div>' +
        '<div class="dash-controls" role="group" aria-label="Ovládání kvádru">' +
          '<div class="dash-legend"><b>KLEPNI</b> = SKOK<br><b>PŘESKOČ</b> HROTY<br><b>PŘISTAŇ</b> NA PLOŠINU</div>' +
          '<button class="ctl-btn jump" type="button" data-k="jump" aria-label="Skok">SKOČ!</button>' +
        '</div>';
      ctx.stage.appendChild(root);
      const canvas = root.querySelector('canvas');
      const playEl = root.querySelector('.dash-play');
      const jumpBtn = root.querySelector('[data-k="jump"]');
      const c = canvas.getContext('2d');
      const hud = {
        score: root.querySelector('[data-h="score"]'),
        dist: root.querySelector('[data-h="dist"]'),
        speed: root.querySelector('[data-h="speed"]')
      };

      let view = { w: 0, h: 0, dpr: 1, vw: 300, vh: 200, scale: 1 };
      let player, solids, spikes, debris, trail, camX, dist, speed, score, time, genCol, lastPattern;
      let onGround, jumps, deathTimer, dead, shake, flash, bestDist, started, hintText, hintT, combo, patternCount;

      function getScore() { return score; }
      ctx.getScore = getScore;

      /* ---------- vzory překážek ---------- */
      function addSpikes(col, n) {
        for (let i = 0; i < n; i++) spikes.push({ col: col + i, x: (col + i) * T + 4, w: T - 8, h: 11 });
      }
      function addBlock(col, w, h) { solids.push({ col: col, x: col * T, w: w * T, h: h * T }); }

      // minDist = od kolika metrů se vzor odemyká (metr = jeden sloupec = 16 jednotek).
      const PATTERNS = [
        { id: 's1', minDist: 0, weight: 2, end: 1, gap: 6, build: function (c0) { addSpikes(c0, 1); } },
        { id: 's2', minDist: 16, weight: 2, end: 2, gap: 6, build: function (c0) { addSpikes(c0, 2); } },
        { id: 'p2', minDist: 30, weight: 2, end: 2, gap: 6, build: function (c0) { addBlock(c0, 2, 2); } },
        { id: 'ps', minDist: 46, weight: 2, end: 3, gap: 6, build: function (c0) { addSpikes(c0, 1); addBlock(c0 + 2, 2, 2); } },
        { id: 's3', minDist: 62, weight: 2, end: 3, gap: 6, build: function (c0) { addSpikes(c0, 3); } },
        { id: 'p2s', minDist: 80, weight: 2, end: 5, gap: 6, build: function (c0) { addBlock(c0, 2, 2); addSpikes(c0 + 4, 2); } },
        { id: 's1p', minDist: 100, weight: 2, end: 4, gap: 6, build: function (c0) { addSpikes(c0, 1); addSpikes(c0 + 3, 1); } },
        { id: 'p3', minDist: 120, weight: 1, end: 6, gap: 6, build: function (c0) { addBlock(c0, 2, 2); addBlock(c0 + 3, 3, 3); } },
        { id: 's4', minDist: 145, weight: 2, end: 4, gap: 7, build: function (c0) { addSpikes(c0, 4); } },
        { id: 'p2s1', minDist: 170, weight: 2, end: 6, gap: 6, build: function (c0) { addBlock(c0, 2, 2); addSpikes(c0 + 4, 1); addSpikes(c0 + 6, 1); } }
      ];

      function pickPattern(metres) {
        const open = PATTERNS.filter(function (p) { return p.minDist <= metres; });
        let pool = open.filter(function (p) { return p.id !== lastPattern; });
        if (!pool.length) pool = open.length ? open : [PATTERNS[0]];
        let total = 0;
        pool.forEach(function (p) { total += p.weight; });
        let roll = Math.random() * total;
        for (let i = 0; i < pool.length; i++) { roll -= pool[i].weight; if (roll <= 0) return pool[i]; }
        return pool[pool.length - 1];
      }

      function generateAhead() {
        const need = Math.floor((camX + view.vw) / T) + 30;
        const metres = Math.floor(dist / T);
        let guard = 0;
        while (genCol < need && guard++ < 16) {
          const pat = pickPattern(metres);
          pat.build(genCol);
          genCol += pat.end + pat.gap;
          lastPattern = pat.id;
          patternCount++;
        }
      }

      /* ---------- stav hry ---------- */
      function updateHud() {
        hud.score.textContent = A.fmt(score);
        hud.dist.textContent = Math.floor(dist / T) + ' m';
        hud.speed.textContent = (speed / BASE_SPEED).toFixed(1).replace('.', ',') + '×';
        if (typeof ctx.setScore === 'function') ctx.setScore(score);
      }

      function reset() {
        player = { x: 0, y: GROUND - CUBE, vy: 0, w: CUBE, h: CUBE, rot: 0, targetRot: 0 };
        solids = []; spikes = []; debris = []; trail = [];
        camX = player.x - view.vw * 0.24; dist = 0; speed = BASE_SPEED; score = 0; time = 0;
        genCol = 13; lastPattern = ''; patternCount = 0;
        onGround = true; jumps = 0; deathTimer = 0; dead = false; shake = 0; flash = 0;
        bestDist = 0; started = false; hintText = 'KLEPNI = SKOK'; hintT = 3.2; combo = 0;
        generateAhead();
        updateHud();
        draw();
      }

      function burst(x, y, colors, n, power) {
        for (let i = 0; i < n; i++) {
          debris.push({
            x: x + rand(-6, 6), y: y + rand(-6, 6), vx: rand(-power, power * 0.4), vy: rand(-power, power * 0.2),
            life: rand(0.3, 0.8), max: 0.8, color: colors[i % colors.length], size: rand(2, 5)
          });
        }
      }
      function floatText(x, y, text, color) {
        debris.push({ text: text, x: x, y: y, vx: 0, vy: -28, life: 0.8, max: 0.8, color: color, size: 0, float: true });
      }

      function doJump() {
        if (dead || !onGround) return;
        player.vy = JUMP_V; onGround = false; jumps++;
        player.targetRot += Math.PI / 2;
        A.Sound.play('jump');
        burst(player.x + CUBE / 2, GROUND, ['#ff76c8', '#35d6c4', '#ffd447'], 5, 70);
      }

      function die() {
        if (dead) return;
        dead = true; deathTimer = 0.8; shake = 0.35; flash = 0.35;
        A.Sound.play('hit');
        burst(player.x + 8, player.y + 8, ['#ff76c8', '#ffd447', '#35d6c4', '#fff4d6'], 30, 190);
      }
      function finishDeath() {
        ctx.gameOver({
          score: score, title: 'KVÁDR NARAZIL',
          message: 'Tvrdý dopad! Hroty se přeskakují ťuknutím o kus dřív a na plošinu se přistává shora. Zkus to znovu, tempo tě tentokrát nezaskočí.',
          extra: [{ label: 'VZDÁLENOST', value: Math.floor(bestDist / T) + ' m' }, { label: 'SKOKŮ', value: String(jumps) }]
        });
      }

      function stepPhysics(dt) {
        const p = player;
        p.x += speed * dt;
        dist += speed * dt;
        if (dist > bestDist) bestDist = dist;
        speed = BASE_SPEED + Math.min(MAX_SPEED - BASE_SPEED, dist * 0.05);
        score = Math.floor(dist / T) * 10 + Math.max(0, jumps - 0) * 5 + combo * 50;

        // svislý pohyb
        const prevBottom = p.y + p.h;
        p.vy += GRAVITY * dt;
        if (p.vy > 520) p.vy = 520;
        p.y += p.vy * dt;
        const wasGround = onGround;
        onGround = false;

        // země
        if (p.y + p.h >= GROUND) { p.y = GROUND - p.h; p.vy = 0; onGround = true; }

        // plošiny (jen zespodu a z boku – přeskočení nad plošinou je v pořádku)
        for (let i = 0; i < solids.length; i++) {
          const s = solids[i];
          if (s.x > p.x + p.w + 40) break;
          if (s.x + s.w < p.x - 40) continue;
          const top = GROUND - s.h;
          const overlapX = p.x + p.w > s.x + 0.01 && p.x < s.x + s.w - 0.01;
          if (!overlapX) continue;
          const bottom = p.y + p.h;
          if (prevBottom <= top + 0.6 && bottom >= top) {
            // přistání shora
            p.y = top - p.h; p.vy = 0; onGround = true;
            if (!wasGround) { burst(p.x + 8, p.y + p.h, ['#35d6c4', '#fff4d6'], 6, 60); A.Sound.play('blip'); }
          } else if (bottom > top + 0.6 && p.y < GROUND) {
            // náraz do boku
            die(); return;
          }
        }
        // strop
        if (p.y < CEIL) { p.y = CEIL; if (p.vy < 0) p.vy = 0; }

        // hroty – trojúhelník, rozhoduje střední část
        for (let i = 0; i < spikes.length; i++) {
          const s = spikes[i];
          if (s.x > p.x + p.w) break;
          if (s.x + s.w < p.x) continue;
          const sy = GROUND - s.h;
          if (p.x + p.w - 2 > s.x + 1 && p.x + 2 < s.x + s.w - 1 && p.y + p.h - 2 > sy + 2) {
            die(); return;
          }
        }
        if (p.x + p.w > camX + view.vw + 80) {
          // neočekávané – jen pojistka proti pádu mimo svět
        }
      }

      function update(dt) {
        time += dt;
        shake = Math.max(0, shake - dt);
        flash = Math.max(0, flash - dt);
        hintT = Math.max(0, hintT - dt);

        if (dead) {
          deathTimer -= dt;
          debris.forEach(function (d) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += (d.float ? 0 : 520) * dt; d.life -= dt; });
          debris = debris.filter(function (d) { return d.life > 0; });
          trail.forEach(function (t) { t.life -= dt; });
          trail = trail.filter(function (t) { return t.life > 0; });
          if (deathTimer <= 0 && !ctx.state.over) finishDeath();
          draw(); return;
        }

        // fyzika po menších krocích, ať při vysoké rychlosti nic neproletí
        const p = player;
        const step = Math.min(dt, 0.02);
        let left = dt;
        while (left > 1e-5 && !dead) {
          const use = Math.min(step, left); left -= use;
          const pxBefore = p.x;
          stepPhysics(use);
          // stopy
          if (Math.random() < 0.5) trail.push({ x: pxBefore + 2, y: p.y + rand(3, 13), life: rand(0.18, 0.42), max: 0.42, col: Math.random() < 0.5 ? '#ff76c8' : '#35d6c4' });
          // skóre za skok nad hrotem
 
        }
        if (dead) { draw(); return; }

        // rotace krychle ve vzduchu
        if (!onGround) { p.rot += dt * 8.2; if (p.rot > p.targetRot) p.rot = p.targetRot; }
        else { p.rot = Math.round(p.rot / (Math.PI / 2)) * (Math.PI / 2); if (Math.abs(p.rot - p.targetRot) > 0.01) p.targetRot = p.rot + Math.PI / 2; }

        // kamera
        camX = p.x - view.vw * 0.24;
        generateAhead();
        // úklid starých překážek
        while (spikes.length && spikes[0].x + T < camX - 60) spikes.shift();
        while (solids.length && solids[0].x + solids[0].w < camX - 60) solids.shift();

        // částice a stopy
        debris.forEach(function (d) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += (d.float ? 0 : 520) * dt; d.life -= dt; });
        debris = debris.filter(function (d) { return d.life > 0; });
        trail.forEach(function (t) { t.x -= 0; t.life -= dt; });
        trail = trail.filter(function (t) { return t.life > 0; });
        if (trail.length > 70) trail.splice(0, trail.length - 70);

        // práh pro odemčení dalších vzorů
        if (score !== lastScore) { lastScore = score; updateHud(); }
        draw();
      }
      let lastScore = -1;

      /* ---------- kreslení ---------- */
      function drawPixelSun(g, cx, cy, r, color, bgCut) {
        const step = 3;
        for (let dy = -r; dy < r; dy += step) {
          if (bgCut && dy > 2 && Math.floor((dy - 2) / 5) % 2 === 0) continue;
          const half = Math.sqrt(Math.max(0, r * r - dy * dy));
          const q = Math.round(half / step) * step;
          if (q <= 0) continue;
          g.fillStyle = color;
          g.fillRect(Math.round(cx - q), Math.round(cy + dy), q * 2, step);
        }
      }

      function draw() {
        const vw = view.vw, vh = view.vh;
        if (!view.w || !player) return;
        const dpr = view.dpr, sc = view.scale;
        // Pozadí se kreslí v CSS pixelech obrazovky (SW × SH), svět pak škálovaně přes sc.
        const SW = view.w, SH = view.h;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, SW, SH);

        // nebe
        const grd = c.createLinearGradient(0, 0, 0, SH);
        grd.addColorStop(0, '#120827'); grd.addColorStop(0.4, '#2a0f4f'); grd.addColorStop(0.78, '#5a1975'); grd.addColorStop(1, '#8a2486');
        c.fillStyle = grd; c.fillRect(0, 0, SW, SH);

        // hvězdy
        const starH = Math.max(120, SH * 0.62);
        for (let i = 0; i < 46; i++) {
          const sx = (i * 97 + 13) % SW, sy = (i * 53 + 7) % starH;
          const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.7 + i));
          c.fillStyle = i % 5 === 0 ? 'rgba(53,214,196,' + tw + ')' : 'rgba(255,224,246,' + (tw * 0.8) + ')';
          const ss = i % 4 === 0 ? 3 : 2;
          c.fillRect(sx, sy, ss, ss);
        }

        // čára země na obrazovce (72 % výšky) a z ní odvozená kamera světa
        const G = Math.round(SH * 0.72);
        const camY = GROUND - G / sc;
        const worldBottom = camY + vh + 40;

        // slunce
        const sunX = SW * 0.72, sunY = Math.max(96, G - Math.round(SH * 0.26)), sunR = Math.round(Math.min(SW, SH) * 0.115);
        drawPixelSun(c, sunX, sunY, Math.round(sunR * 1.45), 'rgba(255,118,200,.14)', false);
        drawPixelSun(c, sunX, sunY, sunR, '#ff76c8', true);
        drawPixelSun(c, sunX, sunY, Math.round(sunR * 0.62), '#ffb347', true);
        drawPixelSun(c, sunX, sunY, Math.round(sunR * 0.3), '#fff0a8', false);

        // hory (dvě vrstvy parallax)
        for (let layer = 0; layer < 2; layer++) {
          const par = layer === 0 ? 0.14 : 0.28, span = 210, base = G + 2;
          const col = layer === 0 ? '#34115c' : '#220b45';
          const off = ((camX * par * sc) % span + span) % span;
          for (let k = -1; k < Math.ceil(SW / span) + 2; k++) {
            const cx = k * span - off + layer * 84, hgt = 92 + (((k + layer * 3 + 9) % 3 + 3) % 3) * 34, hw = 120;
            for (let dx = -hw; dx < hw; dx += 8) {
              const hh = Math.round((1 - Math.abs(dx + 4) / hw) * hgt / 8) * 8;
              if (hh > 0) { c.fillStyle = col; c.fillRect(Math.round(cx + dx), base - hh, 8, hh + 2); }
            }
          }
        }

        // světové souřadnice
        const shx = shake > 0 ? (Math.random() - 0.5) * shake * 26 : 0;
        const shy = shake > 0 ? (Math.random() - 0.5) * shake * 20 : 0;
        c.setTransform(dpr * sc, 0, 0, dpr * sc, (-camX + shx) * sc * dpr, (-camY + shy) * sc * dpr);

        // země
        const groundH = worldBottom - GROUND;
        c.fillStyle = '#0b0620'; c.fillRect(camX - 10, GROUND, vw + 40, groundH);
        c.fillStyle = '#ff76c8'; c.fillRect(camX - 10, GROUND, vw + 40, 3);
        c.fillStyle = '#7a2394'; c.fillRect(camX - 10, GROUND + 3, vw + 40, 3);
        // mřížka na zemi
        const gx0 = Math.floor((camX - 20) / 32) * 32;
        c.fillStyle = 'rgba(255,118,200,.2)';
        for (let x = gx0; x < camX + vw + 40; x += 32) {
          for (let y = GROUND + 12; y < worldBottom; y += 40) {
            c.fillRect(Math.round(x + ((y - GROUND) % 16)), Math.round(y), 2, 12);
          }
        }
        c.fillStyle = 'rgba(53,214,196,.18)';
        for (let y = GROUND + 22; y < worldBottom; y += 22) {
          const grow = (y - GROUND) / 22;
          c.globalAlpha = clamp(1 - grow / 9, 0.15, 1);
          c.fillRect(camX - 10, Math.round(y), vw + 40, 2);
        }
        c.globalAlpha = 1;

        // plošiny
        for (let i = 0; i < solids.length; i++) {
          const s = solids[i];
          if (s.x > camX + vw + 30 || s.x + s.w < camX - 30) continue;
          const top = GROUND - s.h;
          c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(s.x + 5, GROUND - 3, s.w, 5);
          c.fillStyle = '#06202a'; c.fillRect(s.x - 2, top - 2, s.w + 4, s.h + 2);
          c.fillStyle = '#1b8f96'; c.fillRect(s.x, top, s.w, s.h);
          c.fillStyle = '#35d6c4'; c.fillRect(s.x, top, s.w, 6);
          c.fillStyle = '#b8fff8'; c.fillRect(s.x, top, s.w, 2);
          c.fillStyle = '#7af0e4'; c.fillRect(s.x, top, 2, s.h);
          c.fillStyle = '#0e5f6f'; c.fillRect(s.x + s.w - 3, top + 2, 3, s.h - 2);
          c.fillStyle = 'rgba(6,32,42,.5)';
          for (let x = s.x + T; x < s.x + s.w; x += T) c.fillRect(x, top + 6, 1, s.h - 6);
          for (let y = top + 6 + T; y < GROUND - 2; y += T) c.fillRect(s.x, y, s.w, 1);
          c.fillStyle = '#7a2394'; c.fillRect(s.x, GROUND - 4, s.w, 4);
          // drobné jiskry na hraně
          const sp = 0.5 + 0.5 * Math.sin(time * 6 + s.x);
          c.fillStyle = 'rgba(255,240,250,' + (0.3 + sp * 0.5) + ')';
          c.fillRect(s.x + 2, top + 2, 3, 1);
        }

        // hroty
        for (let i = 0; i < spikes.length; i++) {
          const s = spikes[i];
          if (s.x > camX + vw + 30 || s.x + s.w < camX - 30) continue;
          const cx = s.x + s.w / 2;
          c.fillStyle = 'rgba(255,118,200,.12)';
          c.fillRect(Math.round(cx - 9), GROUND - 20, 18, 20);
          for (let k = 0; k < 8; k++) {
            const hw = 1.5 + k * 0.95;
            const y = GROUND - (8 - k) * 2;
            c.fillStyle = '#3a0b3f'; c.fillRect(Math.round(cx - hw - 1), y, Math.round(hw * 2 + 2), 2);
            c.fillStyle = k < 2 ? '#fff0fa' : '#ff76c8'; c.fillRect(Math.round(cx - hw), y, Math.round(hw * 2), 2);
            c.fillStyle = k < 2 ? '#ffffff' : '#ffd0ec'; c.fillRect(Math.round(cx - hw), y, Math.max(1, Math.round(hw * 0.7)), 2);
            c.fillStyle = '#b3308f'; c.fillRect(Math.round(cx + hw * 0.3), y, Math.round(hw * 0.7), 2);
          }
        }

        // stopy za kvádrem
        for (let i = 0; i < trail.length; i++) {
          const t = trail[i];
          c.globalAlpha = clamp(t.life / t.max, 0, 1) * 0.8;
          c.fillStyle = t.col;
          c.fillRect(Math.round(t.x), Math.round(t.y), 3, 3);
        }
        c.globalAlpha = 1;

        // kvádr
        if (!dead) {
          const p = player;
          const cx = p.x + CUBE / 2, cy = p.y + CUBE / 2;
          c.fillStyle = 'rgba(255,118,200,.14)';
          c.fillRect(Math.round(p.x - 5), Math.round(p.y - 5), CUBE + 10, CUBE + 10);
          c.save();
          c.translate(cx, cy);
          c.rotate(p.rot);
          c.fillStyle = '#3a0b3f'; c.fillRect(-9, -9, 18, 18);
          c.fillStyle = '#ffd447'; c.fillRect(-8, -8, 16, 16);
          c.fillStyle = '#fff6bf'; c.fillRect(-8, -8, 16, 2); c.fillRect(-8, -8, 2, 16);
          c.fillStyle = '#d89a21'; c.fillRect(-8, 6, 16, 2); c.fillRect(6, -6, 2, 14);
          c.fillStyle = '#120f26';
          c.fillRect(-4, -4, 2, 3); c.fillRect(2, -4, 2, 3);
          c.fillRect(-2, 1, 4, 2); c.fillRect(-4, 0, 2, 2); c.fillRect(2, 0, 2, 2);
          c.fillStyle = '#ff76c8'; c.fillRect(-6, 3, 1, 1); c.fillRect(5, 3, 1, 1);
          c.restore();
        }

        // částice a čísla
        for (let i = 0; i < debris.length; i++) {
          const d = debris[i];
          c.globalAlpha = clamp(d.life / d.max, 0, 1);
          if (d.float) { pixelText(c, d.text, d.x, d.y, 7, d.color, 'center', '#1a0833'); }
          else { c.fillStyle = d.color; c.fillRect(Math.round(d.x), Math.round(d.y), Math.ceil(d.size), Math.ceil(d.size)); }
        }
        c.globalAlpha = 1;

        // rychlostní linky nad zemí
        if (speed > BASE_SPEED + 12) {
          const a = clamp((speed - BASE_SPEED) / 90, 0, 1);
          c.fillStyle = 'rgba(255,208,236,' + (a * 0.35) + ')';
          for (let i = 0; i < 7; i++) {
            const ly = GROUND - 14 - ((i * 29) % 110);
            const lx = camX + vw - ((time * speed * 3.2 + i * 61) % (vw + 80));
            c.fillRect(Math.round(lx), ly, 14 + i * 2, 1);
          }
        }

        // návrat do obrazovkových souřadnic
        c.setTransform(dpr, 0, 0, dpr, 0, 0);

        // nápověda při startu
        if (hintT > 0 && !dead) {
          const p = player;
          const hx = clamp((p.x + 8 - camX) * sc, 72, SW - 72);
          const hy = clamp((p.y - camY) * sc - Math.round(SH * 0.075), 60, SH - 40);
          c.globalAlpha = clamp(hintT * 1.8, 0, 1);
          c.fillStyle = '#120f26'; c.fillRect(hx - 57, hy - 11, 114, 22);
          c.fillStyle = '#ff76c8'; c.fillRect(hx - 55, hy - 9, 110, 18);
          pixelText(c, 'KLEPNI = SKOK', hx, hy, 7, '#120f26', 'center');
          c.globalAlpha = 1;
        }

        if (flash > 0) {
          c.fillStyle = 'rgba(255,220,245,' + clamp(flash * 1.4, 0, 0.5) + ')';
          c.fillRect(0, 0, view.w, view.h);
        }
        // vinětace
        const vg = c.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.35, view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.72);
        vg.addColorStop(0, 'rgba(5,2,14,0)'); vg.addColorStop(1, 'rgba(5,2,14,.5)');
        c.fillStyle = vg; c.fillRect(0, 0, view.w, view.h);
      }

      /* ---------- vstup ---------- */
      function playing() {
        const st = ctx.state;
        return st.started && !st.paused && !st.over && !dead;
      }
      function tap(ev) {
        if (ev) ev.preventDefault();
        if (!playing()) return;
        doJump();
      }
      ctx.listen(playEl, 'pointerdown', tap);
      ctx.listen(playEl, 'contextmenu', function (ev) { ev.preventDefault(); });
      ctx.listen(jumpBtn, 'pointerdown', function (ev) {
        jumpBtn.classList.add('is-down');
        tap(ev);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) {
        ctx.listen(jumpBtn, t, function () { jumpBtn.classList.remove('is-down'); });
      });
      ctx.listen(jumpBtn, 'click', function (ev) { if (ev.detail === 0) tap(ev); });
      ctx.listen(window, 'keydown', function (ev) {
        if (ev.key !== ' ' && ev.key !== 'ArrowUp' && ev.key !== 'w' && ev.key !== 'W') return;
        if (!playing()) return;
        ev.preventDefault();
        if (ev.repeat) return;
        doJump();
      });
      ctx.onCleanup(function () { jumpBtn.classList.remove('is-down'); });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) {
        view.w = w; view.h = h; view.dpr = dpr;
        // Na výšku je vidět zhruba 15 sloupců překážek dopředu; poměr stran dopočítá zbytek.
        view.vw = clamp(Math.round(225 * w / h), 250, 440);
        view.vh = view.vw * h / w;
        view.scale = w / view.vw;
        draw();
      });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); };
      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

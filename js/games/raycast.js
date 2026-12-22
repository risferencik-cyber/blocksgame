/* 05 – TEMNÝ HRAD (raycast 3D střílečka) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, rand, randInt, pixelText } = A;
  const MW = 17, MH = 17, TS = 16;

  /* ---------- procedurální textury zdí 16×16 ---------- */
  const tex = [null];
  (function buildTextures() {
    for (let t = 1; t <= 4; t++) {
      const arr = new Uint8Array(TS * TS * 3);
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        let r, g, b;
        const n = ((x * 37 + y * 91 + t * 53) % 17) - 8;
        if (t === 1) { // cihly
          const row = Math.floor(y / 4);
          const mortar = (y % 4 === 3) || ((x + (row % 2) * 4) % 8 === 0);
          if (mortar) { r = 36 + n; g = 16 + n / 2; b = 30 + n / 2; }
          else { r = 132 + n * 2; g = 48 + n; b = 70 + n; if (y % 4 === 0) { r += 28; g += 16; b += 16; } }
        } else if (t === 2) { // kámen
          r = 62 + n * 2; g = 55 + n * 2; b = 94 + n * 2;
          if ((x * 3 + y * 5) % 23 === 0) { r -= 24; g -= 22; b -= 28; }
          if (y === 0 || x === 0) { r += 18; g += 18; b += 22; }
        } else if (t === 3) { // technika
          const line = (x % 8 === 0) || (y % 8 === 0);
          r = line ? 30 : 24 + n; g = line ? 170 : 64 + n; b = line ? 170 : 80 + n;
          if (x % 8 === 4 && y % 8 === 4) { r = 255; g = 212; b = 71; }
        } else { // peklo
          const crack = ((x * 5 + y * 3 + (x * y) % 7) % 13) < 2;
          if (crack) { r = 255; g = 150 + n * 3; b = 64; }
          else { r = 134 + n * 2; g = 42 + n; b = 30 + n; }
          if (y === 0) { r -= 30; g -= 12; b -= 8; }
        }
        const i = (y * TS + x) * 3;
        arr[i] = clamp(r, 0, 255); arr[i + 1] = clamp(g, 0, 255); arr[i + 2] = clamp(b, 0, 255);
      }
      tex.push(arr);
    }
  })();

  /* ---------- billboard sprity ---------- */
  const SPRITES = {
    imp: {
      rows: ['..h...h..', '.hhh.hhh.', '.hhhhhhh.', 'hhRhhhRhh', 'hhhHHHhhh', '.hhhhhhh.', '..h.h.h..', '.hh.h.hh.'], flipRows: true,
      colors: { h: [224, 74, 94], H: [112, 28, 48], R: [255, 212, 71] }, h: 8, w: 0.82, lift: 0.0
    },
    brute: {
      rows: ['..h.....h..', '.hhh...hhh.', '.hhhhhhhhh.', 'hhRhhhhhRhh', 'hhhHhhhHhhh', 'hhhhHHHhhhh', '.hhhhhhhhh.', '.hh.hhh.hh.', 'hh..h.h..hh', 'h...h.h...h'], flipRows: true,
      colors: { h: [154, 58, 198], H: [76, 26, 112], R: [255, 212, 71] }, h: 10, w: 1.02, lift: 0.0
    },
    portal: {
      rows: ['..ooooo..', '.occcco.', 'occyyycco', 'occyYycco', 'occyYycco', 'occyYycco', 'occyyycco', '.occcco.', '..ooooo..'],
      colors: { o: [255, 150, 64], c: [53, 214, 196], y: [255, 212, 71], Y: [255, 244, 214] }, h: 9, w: 0.9, lift: 0.15
    },
    ammo: {
      rows: ['.ooooo.', 'oYYYYYo', 'oYkkkYo', 'oYYYYYo', 'oYkkkYo', '.ooooo.'],
      colors: { o: [18, 15, 38], Y: [255, 212, 71], k: [74, 38, 20] }, h: 6, w: 0.48, lift: 0.0
    },
    med: {
      rows: ['.ooooo.', 'oWWWWWo', 'oWWrWWo', 'oWrrrWo', 'oWWrWWo', '.ooooo.'],
      colors: { o: [18, 15, 38], W: [255, 244, 214], r: [255, 93, 115] }, h: 6, w: 0.48, lift: 0.0
    }
  };

  function hasLOS(map, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.ceil(dist / 0.16);
    for (let i = 1; i < steps; i++) {
      const x = Math.floor(x0 + dx * i / steps), y = Math.floor(y0 + dy * i / steps);
      if (x < 0 || y < 0 || x >= MW || y >= MH || map[y][x] > 0) return false;
    }
    return true;
  }

  A.register({
    id: 'raycast',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root ray-root';
      root.innerHTML =
        '<div class="play-area ray-play"><canvas></canvas></div>' +
        '<div class="ray-controls" role="group" aria-label="Ovládání střílečky">' +
          '<div class="ray-group">' +
            '<button class="ctl-btn" type="button" data-k="left" aria-label="Otočit vlevo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8h-2V6h-2V4H7v2h2v1H3v2h6v1H7v2h2v-2h2V9h2z" fill="currentColor"/></svg></button>' +
            '<button class="ctl-btn" type="button" data-k="right" aria-label="Otočit vpravo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h2V6h2V4h2v2H7v1h6v2H7v1h2v2H7v-2H5V9H3z" fill="currentColor"/></svg></button>' +
          '</div>' +
          '<button class="ctl-btn fire" type="button" data-k="fire" aria-label="Střílet">PÁL!</button>' +
          '<div class="ray-group">' +
            '<button class="ctl-btn" type="button" data-k="forward" aria-label="Jít vpřed"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3h2v2h2v2h2v2h-2V8H9V6H7v2H5v2H3V8h2V6h2z" fill="currentColor"/></svg></button>' +
            '<button class="ctl-btn" type="button" data-k="back" aria-label="Jít vzad"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3H7v2H5v2H3v2h2V8h2v2h2v2h2v-2H9v-2h2V6H9z" fill="currentColor"/></svg></button>' +
          '</div>' +
        '</div>';
      ctx.stage.appendChild(root);
      const playEl = root.querySelector('.ray-play');
      const canvas = root.querySelector('canvas');
      const c = canvas.getContext('2d');
      const low = document.createElement('canvas');
      const lctx = low.getContext('2d');
      let view = { w: 0, h: 0, dpr: 1 };
      let rw = 160, rh = 120, img = null, buf = null, zbuf = null;

      let map, distMap, player, enemies, pickups, portal;
      let level, score, kills, health, ammo, time, fireCd, muzzle, damageFlash, shake, bob, moveAmt, msg, msgT, transition, ended, firing;
      const keys = { left: false, right: false, forward: false, back: false, fire: false };
      const FOV = 0.68;

      function getScore() { return score; }
      ctx.getScore = getScore;

      /* ---------- generování patra ---------- */
      function generateMap() {
        const g = [];
        for (let y = 0; y < MH; y++) g.push(new Array(MW).fill(1));
        const CW = 8, CH = 8, vis = [];
        for (let y = 0; y < CH; y++) vis.push(new Array(CW).fill(false));
        const stack = [{ x: 0, y: 0 }];
        vis[0][0] = true; g[1][1] = 0;
        while (stack.length) {
          const cur = stack[stack.length - 1], opts = [];
          [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (d) {
            const nx = cur.x + d[0], ny = cur.y + d[1];
            if (nx >= 0 && nx < CW && ny >= 0 && ny < CH && !vis[ny][nx]) opts.push({ x: nx, y: ny, dx: d[0], dy: d[1] });
          });
          if (!opts.length) { stack.pop(); continue; }
          const o = opts[Math.floor(Math.random() * opts.length)];
          vis[o.y][o.x] = true;
          g[1 + cur.y * 2 + o.dy][1 + cur.x * 2 + o.dx] = 0;
          g[1 + o.y * 2][1 + o.x * 2] = 0;
          stack.push({ x: o.x, y: o.y });
        }
        // prolomení části zdí pro větší sály a smyčky
        for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
          if (g[y][x] !== 1) continue;
          if (Math.random() > 0.27) continue;
          const l = g[y][x - 1] === 0, r = g[y][x + 1] === 0, u = g[y - 1][x] === 0, d = g[y + 1][x] === 0;
          if ((l && r && !u && !d) || (u && d && !l && !r) || (l + r + u + d >= 3)) g[y][x] = 0;
        }
        // centrální síň
        for (let y = 7; y <= 9; y++) for (let x = 7; x <= 9; x++) g[y][x] = 0;
        g[1][1] = 0;
        // typy zdí
        for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
          if (g[y][x] === 1) g[y][x] = ((x * 7 + y * 11 + level * 3) % 4) + 1;
        }
        return g;
      }

      function bfs(g, sx, sy) {
        const dist = [];
        for (let y = 0; y < MH; y++) dist.push(new Array(MW).fill(-1));
        dist[sy][sx] = 0;
        const q = [{ x: sx, y: sy }];
        while (q.length) {
          const p = q.shift();
          [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (d) {
            const nx = p.x + d[0], ny = p.y + d[1];
            if (nx >= 0 && ny >= 0 && nx < MW && ny < MH && g[ny][nx] === 0 && dist[ny][nx] < 0) {
              dist[ny][nx] = dist[p.y][p.x] + 1; q.push({ x: nx, y: ny });
            }
          });
        }
        return dist;
      }

      function setupLevel() {
        map = generateMap();
        distMap = bfs(map, 1, 1);
        const startX = 1.5, startY = 1.5;
        let exit = { x: 15, y: 15, d: -1 };
        const floors = [];
        for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
          if (map[y][x] !== 0) continue;
          const d = distMap[y][x];
          if (d < 0) continue;
          floors.push({ x: x, y: y, d: d, taken: false });
          if (d > exit.d && !(x === 1 && y === 1)) exit = { x: x, y: y, d: d };
        }
        portal = { x: exit.x + 0.5, y: exit.y + 0.5 };

        // hráč
        let ang = 0;
        if (map[1][2] === 0) ang = 0; else if (map[2][1] === 0) ang = Math.PI / 2;
        player = { x: startX, y: startY, ang: ang, dirX: Math.cos(ang), dirY: Math.sin(ang) };

        // démoni
        enemies = [];
        const count = Math.min(10, 4 + level);
        const cand = floors.filter(f => f.d >= 5 && !(f.x === exit.x && f.y === exit.y));
        for (let i = 0; i < count && cand.length; i++) {
          const idx = Math.floor(Math.random() * cand.length);
          const t = cand.splice(idx, 1)[0];
          const brute = (i % 4 === 3) || Math.random() < 0.22;
          enemies.push({
            x: t.x + 0.5, y: t.y + 0.5, type: brute ? 'brute' : 'imp', hp: brute ? 4 : 2,
            speed: brute ? 0.86 + level * 0.04 : 1.25 + level * 0.07, atk: rand(0.4, 1.1), hurt: 0, wob: Math.random() * 6.28, alive: true
          });
        }
        // předměty
        pickups = [];
        const pcand = floors.filter(f => f.d >= 3 && !(f.x === exit.x && f.y === exit.y));
        function addPickup(kind, n) {
          for (let i = 0; i < n && pcand.length; i++) {
            const idx = Math.floor(Math.random() * pcand.length), t = pcand.splice(idx, 1)[0];
            pickups.push({ x: t.x + 0.5, y: t.y + 0.5, kind: kind });
          }
        }
        addPickup('ammo', 4);
        addPickup('med', 3);

        transition = false; ended = false; firing = false; fireCd = 0.2; muzzle = 0; damageFlash = 0; shake = 0; bob = 0; moveAmt = 0;
        msg = 'NAJDI SVÍTÍCÍ BRÁNU'; msgT = 3;
        for (const k in keys) keys[k] = false;
      }

      function reset() {
        level = 1; score = 0; kills = 0; health = 100; ammo = 30; time = 0;
        setupLevel();
      }

      /* ---------- pohyb a souboj ---------- */
      function canStand(x, y) {
        const r = 0.23;
        const pts = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
        for (let i = 0; i < 4; i++) {
          const tx = Math.floor(pts[i][0]), ty = Math.floor(pts[i][1]);
          if (tx < 0 || ty < 0 || tx >= MW || ty >= MH || map[ty][tx] > 0) return false;
        }
        return true;
      }

      function syncVectors() {
        const cs = Math.cos(player.ang), sn = Math.sin(player.ang);
        player.dirX = cs; player.dirY = sn;
      }

      function shoot() {
        if (fireCd > 0 || transition || ended) return;
        if (ammo <= 0) {
          fireCd = 0.3; A.Sound.play('back'); msg = 'NÁBOJE DOŠLY! HLEDEJ BEDNY'; msgT = 1.3; return;
        }
        ammo--; fireCd = 0.3; muzzle = 0.09; shake = Math.max(shake, 0.1);
        A.Sound.play('shoot');
        let best = null, bestDiff = 0.2, bestDist = 99;
        const dx0 = player.dirX, dy0 = player.dirY;
        enemies.forEach(function (e) {
          if (!e.alive) return;
          const ex = e.x - player.x, ey = e.y - player.y;
          const dist = Math.hypot(ex, ey);
          if (dist > 10) return;
          const dot = dx0 * ex / dist + dy0 * ey / dist;
          if (dot <= 0) return;
          const diff = Math.abs(Math.atan2(dx0 * ey - dy0 * ex, dot));
          const allow = Math.max(0.085, 0.22 / Math.max(1, dist * 0.55));
          if (diff < Math.min(bestDiff, allow) && hasLOS(map, player.x, player.y, e.x, e.y)) {
            if (dist < bestDist) { bestDist = dist; best = e; bestDiff = allow; }
          }
        });
        if (best) {
          best.hp -= 2; best.hurt = 0.16;
          if (best.hp <= 0) {
            best.alive = false;
            const pts = best.type === 'brute' ? 260 : 130;
            score += pts; kills++; ammo = Math.min(60, ammo + 2);
            A.Sound.play('explode');
            msg = (best.type === 'brute' ? 'TĚŽKÝ DÉMON ZABIT! +' : 'DÉMON ZABIT! +') + pts; msgT = 1.4;
          } else {
            A.Sound.play('hit');
          }
        }
      }

      function hitPlayer(dmg) {
        health -= dmg; damageFlash = 0.4; shake = 0.35;
        A.Sound.play('hurt');
        if (health <= 0) {
          health = 0; ended = true;
          ctx.gameOver({
            score: score, title: 'PADL JSI V HRADĚ',
            message: 'Démoni byli rychlejší. Zkus to znovu – hrad se mění každým průchodem!',
            extra: [{ label: 'PATRO', value: String(level) }, { label: 'ZABITÍ', value: String(kills) }]
          });
        }
      }

      function levelComplete() {
        if (transition || ended) return;
        transition = true;
        score += 300 + level * 50;
        A.Sound.play('portal');
        ctx.showOverlay({
          variant: 'transition', tone: '#ff9640', art: 'raycast', tag: 'PATRO DOBYTO', title: 'BRÁNA OTEVŘENA',
          text: 'Prošel jsi temným hradem až k zářící bráně. Za ní čeká další, ještě horší patro. Pokračuj?',
          stats: [{ label: 'SKÓRE', value: A.fmt(score) }, { label: 'PATRO', value: String(level) }, { label: 'ZABITÍ', value: String(kills) }],
          actions: [{ id: 'next', label: 'DALŠÍ PATRO', primary: true }, { id: 'end', label: 'UKONČIT VÝPRAVU', ghost: true }],
          onAction: function (action) {
            if (action === 'next') {
              level++;
              health = Math.min(100, health + 20);
              ammo = Math.min(60, ammo + 12);
              setupLevel();
              ctx.hideOverlay();
              A.Sound.play('start');
            } else {
              ctx.gameOver({
                score: score, title: 'VÝPRAVA DOKONČENA',
                message: 'Sám proti hradu jsi došel až sem. Klobouk dolů, lovče démonů!',
                extra: [{ label: 'PATRO', value: String(level) }, { label: 'ZABITÍ', value: String(kills) }]
              });
            }
          }
        });
      }

      function update(dt) {
        time += dt;
        fireCd = Math.max(0, fireCd - dt); muzzle = Math.max(0, muzzle - dt);
        damageFlash = Math.max(0, damageFlash - dt); shake = Math.max(0, shake - dt);
        msgT -= dt;
        if (msgT <= 0) { msg = ''; msgT = 0; }
        if (transition || ended) return;

        // otáčení
        const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (turn) player.ang += turn * 2.55 * dt;
        syncVectors();

        // pohyb
        const fwd = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0);
        if (fwd) {
          const spd = (fwd > 0 ? 2.45 : 1.7) * dt;
          const nx = player.x + player.dirX * spd * fwd, ny = player.y + player.dirY * spd * fwd;
          if (canStand(nx, ny)) { player.x = nx; player.y = ny; }
          else if (canStand(nx, player.y)) { player.x = nx; }
          else if (canStand(player.x, ny)) { player.y = ny; }
          bob += dt * 9; moveAmt = 1;
        } else { moveAmt = 0; bob += dt * 1.8; }

        // palba (držením i ťuknutím)
        if (keys.fire && fireCd <= 0) shoot();

        // démoni
        for (let i = 0; i < enemies.length; i++) {
          const e = enemies[i];
          if (!e.alive) continue;
          e.hurt = Math.max(0, e.hurt - dt); e.atk = Math.max(0, e.atk - dt); e.wob += dt * 5;
          const dx = player.x - e.x, dy = player.y - e.y, dist = Math.hypot(dx, dy) || 0.001;
          if (dist < 8.5 && dist > 0.62) {
            const spd = e.speed * dt;
            const nx = e.x + dx / dist * spd, ny = e.y + dy / dist * spd;
            let ok = false;
            if (canStand(nx, ny)) { e.x = nx; e.y = ny; ok = true; }
            else if (canStand(nx, e.y)) { e.x = nx; ok = true; }
            else if (canStand(e.x, ny)) { e.y = ny; ok = true; }
            // odpudit od ostatních démonů
            for (let j = 0; j < enemies.length; j++) {
              if (j === i || !enemies[j].alive) continue;
              const ox = e.x - enemies[j].x, oy = e.y - enemies[j].y, od = Math.hypot(ox, oy);
              if (od > 0.001 && od < 0.5) { e.x += ox / od * (0.5 - od) * 0.5; e.y += oy / od * (0.5 - od) * 0.5; }
            }
          }
          if (dist < 0.7 && e.atk <= 0) {
            e.atk = e.type === 'brute' ? 1.15 : 0.9;
            hitPlayer(randInt(e.type === 'brute' ? 12 : 7, e.type === 'brute' ? 17 : 11));
            if (ended) return;
          }
        }

        // předměty
        for (let i = pickups.length - 1; i >= 0; i--) {
          const p = pickups[i];
          if (Math.hypot(p.x - player.x, p.y - player.y) < 0.55) {
            if (p.kind === 'ammo') { ammo = Math.min(60, ammo + 8); msg = 'NÁBOJE +8'; A.Sound.play('coin'); }
            else { health = Math.min(100, health + 25); msg = 'ZDRAVÍ +25'; A.Sound.play('power'); }
            msgT = 1.2; pickups.splice(i, 1);
          }
        }

        // portál
        if (Math.hypot(portal.x - player.x, portal.y - player.y) < 0.6) levelComplete();
      }

      /* ---------- vykreslení 3D scény do malého bufferu ---------- */
      function resizeLow(w, h) {
        rw = clamp(Math.round(w / 3), 110, 240);
        rh = Math.round(rw * h / w);
        if (rh > 210) { const f = 210 / rh; rh = 210; rw = Math.round(rw * f); }
        if (rh < 80) { const f = 80 / rh; rh = 80; rw = Math.round(rw * f); }
        low.width = rw; low.height = rh;
        img = lctx.createImageData(rw, rh);
        buf = img.data; zbuf = new Float32Array(rw);
        for (let i = 3; i < buf.length; i += 4) buf[i] = 255;
      }

      function renderWorld() {
        if (!img) return;
        const data = buf, dirX = player.dirX, dirY = player.dirY;
        const planeX = -dirY * FOV, planeY = dirX * FOV;
        const horizon = Math.round(rh * 0.5 + Math.sin(bob) * (moveAmt ? 2.2 : 0.7) + muzzle * 10);
        const proj = 0.82;
        const px = player.x, py = player.y;

        for (let x = 0; x < rw; x++) {
          const cameraX = 2 * x / rw - 1;
          const rayX = dirX + planeX * cameraX, rayY = dirY + planeY * cameraX;
          let mapX = Math.floor(px), mapY = Math.floor(py);
          const dDX = rayX === 0 ? 1e30 : Math.abs(1 / rayX);
          const dDY = rayY === 0 ? 1e30 : Math.abs(1 / rayY);
          let stepX, stepY, sideDX, sideDY;
          if (rayX < 0) { stepX = -1; sideDX = (px - mapX) * dDX; } else { stepX = 1; sideDX = (mapX + 1 - px) * dDX; }
          if (rayY < 0) { stepY = -1; sideDY = (py - mapY) * dDY; } else { stepY = 1; sideDY = (mapY + 1 - py) * dDY; }
          let hit = 0, side = 0, guard = 0;
          while (!hit && guard++ < 60) {
            if (sideDX < sideDY) { sideDX += dDX; mapX += stepX; side = 0; } else { sideDY += dDY; mapY += stepY; side = 1; }
            if (mapX < 0 || mapY < 0 || mapX >= MW || mapY >= MH) { hit = 2; break; }
            const v = map[mapY][mapX];
            if (v > 0) { hit = v; break; }
          }
          const perp = side === 0 ? (mapX - px + (1 - stepX) / 2) / rayX : (mapY - py + (1 - stepY) / 2) / rayY;
          const dist = Math.max(0.05, perp);
          zbuf[x] = dist;
          const lineH = Math.floor(rh * proj / dist);
          const topF = horizon - lineH / 2, botF = horizon + lineH / 2;
          const drawStart = Math.max(0, Math.floor(topF)), drawEnd = Math.min(rh - 1, Math.floor(botF));

          // strop
          for (let y = 0; y < drawStart; y++) {
            const t = y / Math.max(1, drawStart);
            const i = (y * rw + x) * 4;
            data[i] = Math.floor(8 + t * 22); data[i + 1] = Math.floor(5 + t * 12); data[i + 2] = Math.floor(18 + t * 34);
          }
          // zeď
          if (hit > 0 && hit <= 4) {
            const t = tex[hit];
            let wallX = side === 0 ? py + perp * rayY : px + perp * rayX;
            wallX -= Math.floor(wallX);
            let texX = Math.floor(wallX * TS);
            if ((side === 0 && rayX < 0) || (side === 1 && rayY > 0)) texX = TS - 1 - texX;
            const fog = clamp(1 - dist / 16, 0.25, 1);
            const shade = (side === 1 ? 0.72 : 1) * fog * (0.72 + 0.28 * (1 - Math.abs(cameraX)));
            const span = Math.max(1, botF - topF);
            for (let y = drawStart; y <= drawEnd; y++) {
              let ty = Math.floor((y - topF) / span * TS);
              if (ty < 0) ty = 0; else if (ty >= TS) ty = TS - 1;
              const ti = (ty * TS + texX) * 3;
              const i = (y * rw + x) * 4;
              data[i] = t[ti] * shade; data[i + 1] = t[ti + 1] * shade; data[i + 2] = t[ti + 2] * shade;
            }
          }
          // podlaha s perspektivou
          for (let y = Math.max(drawEnd + 1, horizon + 1); y < rh; y++) {
            const rowDist = (0.5 * rh * proj) / (y - horizon);
            const fx = px + rayX * rowDist, fy = py + rayY * rowDist;
            const cellX = Math.floor(fx), cellY = Math.floor(fy);
            const fracX = fx - cellX, fracY = fy - cellY;
            const fog = clamp(1 - rowDist / 17, 0.22, 1);
            const i = (y * rw + x) * 4;
            let r, g, b;
            if (fracX < 0.06 || fracY < 0.06) { r = 116; g = 46; b = 42; }
            else if ((cellX + cellY) & 1) { r = 68; g = 42; b = 68; }
            else { r = 52; g = 33; b = 58; }
            if ((cellX * 3 + cellY * 5) % 11 === 0 && fracX > 0.3 && fracX < 0.7 && fracY > 0.3 && fracY < 0.7) { r += 14; g += 10; b += 16; }
            data[i] = r * fog; data[i + 1] = g * fog; data[i + 2] = b * fog;
          }
        }

        // sprity (od nejvzdálenějšího)
        const list = [];
        enemies.forEach(function (e) { if (e.alive) list.push({ kind: e.type, x: e.x, y: e.y, e: e, size: SPRITES[e.type].w }); });
        pickups.forEach(function (p) { list.push({ kind: p.kind, x: p.x, y: p.y, size: SPRITES[p.kind].w }); });
        list.push({ kind: 'portal', x: portal.x, y: portal.y, size: SPRITES.portal.w, portal: true });
        list.forEach(function (it) { const dx = it.x - px, dy = it.y - py; it.d2 = dx * dx + dy * dy; });
        list.sort(function (a, b) { return b.d2 - a.d2; });

        const invDet = 1 / (planeX * dirY - dirX * planeY);
        for (let n = 0; n < list.length; n++) {
          const it = list[n], sp = SPRITES[it.kind];
          const relX = it.x - px, relY = it.y - py;
          const trX = invDet * (dirY * relX - dirX * relY);
          const trY = invDet * (-planeY * relX + planeX * relY);
          if (trY <= 0.18) continue;
          if (it.portal) {
            if (!hasLOS(map, px, py, it.x, it.y) && it.d2 > 1.2) continue;
          } else if (it.d2 > 110) continue;
          const screenX = Math.round((rw / 2) * (1 + trX / trY));
          const worldH = (rh * proj / trY);
          let pixel = Math.round(worldH * it.size / sp.w);
          if (pixel < 1) pixel = 1;
          if (pixel > 22) pixel = 22;
          const cols = sp.rows[0].length, rowsN = sp.rows.length;
          const totalW = cols * pixel, totalH = rowsN * pixel;
          const left = screenX - Math.floor(totalW / 2);
          const feet = horizon + worldH * 0.5 - pixel * (it.portal ? 0.1 : 0.06);
          const top = Math.round(feet - totalH + (it.portal ? -worldH * 0.08 : 0));
          for (let sy = 0; sy < rowsN; sy++) {
            const rowStr = sp.rows[sp.flipRows && it.e && !it.portal ? rowsN - 1 - sy : sy];
            for (let sx = 0; sx < cols; sx++) {
              const ch = rowStr[sx];
              if (ch === '.') continue;
              const col = sp.colors[ch];
              if (!col) continue;
              const bx = left + sx * pixel;
              for (let py2 = 0; py2 < pixel; py2++) {
                const yy = top + sy * pixel + py2;
                if (yy < 0 || yy >= rh) continue;
                for (let px2 = 0; px2 < pixel; px2++) {
                  const xx = bx + px2;
                  if (xx < 0 || xx >= rw || zbuf[xx] <= trY) continue;
                  let cr = col[0], cg = col[1], cb = col[2];
                  if (it.e && it.e.hurt > 0) { cr = 255; cg = 240; cb = 220; }
                  const fog = clamp(1 - trY / 14, 0.35, 1);
                  const idx = (yy * rw + xx) * 4;
                  data[idx] = cr * fog; data[idx + 1] = cg * fog; data[idx + 2] = cb * fog;
                }
              }
            }
          }
        }
        lctx.putImageData(img, 0, 0);
      }

      function drawHud() {
        const w = view.w, h = view.h, dpr = view.dpr;
        // horní lišta
        c.fillStyle = 'rgba(8,4,16,.82)'; c.fillRect(0, 0, w, 42);
        c.fillStyle = '#3c1c32'; c.fillRect(0, 42, w, 2);
        const hp = clamp(health / 100, 0, 1);
        const barW = Math.round(clamp(w * 0.28, 86, 130));
        pixelText(c, 'ZDRAVÍ', 12, 12, 6, '#d8b9a8', 'left');
        c.fillStyle = '#1a0d1c'; c.fillRect(11, 20, barW + 2, 12);
        c.fillStyle = '#4a2038'; c.fillRect(12, 21, barW, 10);
        const hpCol = hp > 0.5 ? '#ff5d73' : (hp > 0.25 ? '#ff9640' : '#ffd447');
        c.fillStyle = hpCol; c.fillRect(12, 21, Math.round(barW * hp), 10);
        c.fillStyle = 'rgba(255,255,255,.32)'; c.fillRect(12, 21, Math.round(barW * hp), 2);
        // segmenty
        c.fillStyle = 'rgba(8,4,16,.55)';
        for (let i = 1; i < 5; i++) c.fillRect(12 + Math.round(barW * i / 5), 21, 1, 10);

        pixelText(c, A.fmt(score), w / 2, 14, Math.min(13, Math.max(9, Math.round(w * 0.03))), '#fff4d6', 'center', '#05030b');
        pixelText(c, 'PATRO ' + level, w / 2, 31, 6.5, '#ff9640', 'center');

        pixelText(c, 'NÁBOJE', w - 12, 12, 6, '#d8b9a8', 'right');
        pixelText(c, String(ammo), w - 12, 27, 11, ammo <= 5 ? '#ff5d73' : '#ffd447', 'right', '#05030b');

        // mířidlo
        const cx = Math.round(w / 2), cy = Math.round(h / 2);
        const gap = 4 + Math.round(muzzle * 55);
        c.fillStyle = 'rgba(5,3,11,.85)';
        c.fillRect(cx - gap - 9, cy - 2, 9, 4); c.fillRect(cx + gap, cy - 2, 9, 4);
        c.fillRect(cx - 2, cy - gap - 9, 4, 9); c.fillRect(cx - 2, cy + gap, 4, 9);
        c.fillStyle = '#fff4d6';
        c.fillRect(cx - gap - 8, cy - 1, 7, 2); c.fillRect(cx + gap + 1, cy - 1, 7, 2);
        c.fillRect(cx - 1, cy - gap - 8, 2, 7); c.fillRect(cx - 1, cy + gap + 1, 2, 7);
        c.fillRect(cx - 1, cy - 1, 2, 2);

        // hláška
        if (msg) {
          const a = clamp(msgT * 2, 0, 1);
          c.globalAlpha = a;
          const fs = Math.round(clamp(w * 0.028, 7, 10));
          const tw = msg.length * fs * 1.05 + 18;
          A.fillRR(c, w / 2 - tw / 2, h - 34, tw, fs + 14, 0, 'rgba(8,4,16,.82)');
          pixelText(c, msg, w / 2, h - 27 + fs / 2, fs, '#ffd447', 'center', '#05030b');
          c.globalAlpha = 1;
        }

        // červený záblesk po zásahu
        if (damageFlash > 0) {
          c.fillStyle = 'rgba(255,40,70,' + clamp(damageFlash * 0.85, 0, 0.42) + ')';
          c.fillRect(0, 0, w, h);
        }
        if (muzzle > 0) {
          c.fillStyle = 'rgba(255,190,90,' + clamp(muzzle * 0.9, 0, 0.16) + ')';
          c.fillRect(0, 0, w, h);
        }
      }

      function draw() {
        const w = view.w, h = view.h;
        if (!w || !h || !player) return;
        c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        c.clearRect(0, 0, w, h);
        renderWorld();
        c.imageSmoothingEnabled = false;
        c.drawImage(low, 0, 0, w, h);
        drawHud();
      }

      /* ---------- vstup ---------- */
      function setKey(k, v) {
        if (k === 'fire') {
          if (v && !keys.fire) { keys.fire = true; shoot(); }
          else if (!v) keys.fire = false;
        } else keys[k] = v;
      }
      root.querySelectorAll('[data-k]').forEach(function (btn) {
        const k = btn.dataset.k;
        ctx.listen(btn, 'pointerdown', function (ev) {
          ev.preventDefault();
          try { btn.setPointerCapture(ev.pointerId); } catch (err) {}
          btn.classList.add('is-down');
          const st = ctx.state;
          if (st.started && !st.paused && !st.over) setKey(k, true);
        });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) {
          ctx.listen(btn, t, function () { btn.classList.remove('is-down'); setKey(k, false); });
        });
      });
      const keyMap = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'forward', w: 'forward', W: 'forward', ArrowDown: 'back', s: 'back', S: 'back', ' ': 'fire', j: 'fire', J: 'fire' };
      ctx.listen(window, 'keydown', function (ev) {
        const k = keyMap[ev.key];
        if (!k) return;
        const st = ctx.state;
        if (!st.started || st.paused || st.over) return;
        ev.preventDefault();
        if (!ev.repeat) setKey(k, true);
      });
      ctx.listen(window, 'keyup', function (ev) { const k = keyMap[ev.key]; if (k) setKey(k, false); });
      ctx.onCleanup(function () { for (const k in keys) keys[k] = false; });

      // tažení prstem = otáčení
      let drag = null;
      ctx.listen(playEl, 'pointerdown', function (ev) {
        const st = ctx.state;
        if (!st.started || st.paused || st.over || transition) return;
        drag = { id: ev.pointerId, x: ev.clientX };
        try { playEl.setPointerCapture(ev.pointerId); } catch (err) {}
      });
      ctx.listen(playEl, 'pointermove', function (ev) {
        if (!drag || drag.id !== ev.pointerId || transition) return;
        const dx = ev.clientX - drag.x; drag.x = ev.clientX;
        player.ang += dx * 0.0065;
        syncVectors();
      });
      ctx.listen(playEl, 'pointerup', function (ev) { if (drag && drag.id === ev.pointerId) drag = null; });
      ctx.listen(playEl, 'pointercancel', function () { drag = null; });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) { view = { w: w, h: h, dpr: dpr }; resizeLow(w, h); draw(); });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); };
      ctx.frame(function (dt) { update(dt); if (!ended) draw(); });
    }
  });
})();

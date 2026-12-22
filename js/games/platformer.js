/* 06 – SKOKAN (plošinovka na motivy Maria) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, rand, randInt, pixelText, hexA } = A;

  const COLS = 190, ROWS = 15, T = 16, LW = COLS * T, LH = ROWS * T, GROUND = 12;
  const SEGS = [[0, 28], [31, 56], [59, 90], [93, 122], [125, 154], [157, 189]];
  const CHECKPOINT_COL = 78, FLAG_COL = 182;

  A.register({
    id: 'platformer',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root plat-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell"><span>SKÓRE</span><strong data-h="score">0</strong></div>' +
          '<div class="hud-cell is-accent"><span>MINCE</span><strong data-h="coins">0</strong></div>' +
          '<div class="hud-cell"><span>ŽIVOTY</span><strong data-h="lives">3</strong></div>' +
        '</div>' +
        '<div class="play-area plat-play"><canvas></canvas></div>' +
        '<div class="plat-controls" role="group" aria-label="Ovládání skokana">' +
          '<button class="ctl-btn" type="button" data-k="left" aria-label="Doleva"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 7h2V5h2V3h2v2H7v2h6v2H7v2h2v2H7v-2H5V9H3z" fill="currentColor"/></svg></button>' +
          '<button class="ctl-btn" type="button" data-k="right" aria-label="Doprava"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8h-2V6h-2V4H7v2h2v1H3v2h6v1H7v2h2v-2h2V9h2z" fill="currentColor"/></svg></button>' +
          '<div class="plat-legend"><b>DUPNI</b> NA HLAVU<br><b>SBÍREJ</b> MINCE<br><b>DOJDI</b> K VLAJCE</div>' +
          '<button class="ctl-btn jump" type="button" data-k="jump" aria-label="Skok">SKOK</button>' +
        '</div>';
      ctx.stage.appendChild(root);
      const canvas = root.querySelector('canvas');
      const c = canvas.getContext('2d');
      const hud = {
        score: root.querySelector('[data-h="score"]'),
        coins: root.querySelector('[data-h="coins"]'),
        lives: root.querySelector('[data-h="lives"]')
      };
      const keys = { left: false, right: false, jump: false };

      let view = { w: 0, h: 0, dpr: 1, vw: 240, vh: 200, scale: 1 };
      let map, coins, enemies, bumps;
      let player, camX = 0, camY = 0, time = 0, score = 0, coinCount = 0, lives = 3;
      let checkpoint = CHECKPOINT_COL * T, respawnTimer = 0, invuln = 0, winTimer = -1;
      let jumpBuffer = 0, coyote = 0, wasGround = false, particles = [], floaters = [];
      let shake = 0, flash = 0, hint = 0;

      function getScore() { return score; }
      ctx.getScore = getScore;

      /* ---------- stavba levelu ---------- */
      function setT(col, row, v) {
        if (col >= 0 && col < COLS && row >= 0 && row < ROWS) map[row][col] = v;
      }
      function fillT(c0, c1, r0, r1, v) {
        for (let r = r0; r <= r1; r++) for (let col = c0; col <= c1; col++) setT(col, r, v);
      }
      function solidAt(col, row) {
        if (col < 0 || col >= COLS) return true;
        if (row < 0 || row >= ROWS) return false;
        return map[row][col] > 0;
      }
      function groundRowAt(col) {
        for (let r = 0; r < ROWS; r++) if (solidAt(col, r)) return r;
        return ROWS;
      }
      function addCoin(col, row) { coins.push({ x: col * T + 3, y: row * T + 3, taken: false, phase: Math.random() * 6.28 }); }
      function addCoinArc(c0, n, row) {
        for (let i = 0; i < n; i++) {
          const lift = n > 1 ? Math.round(Math.sin((i + 0.5) / n * Math.PI) * 2) : 0;
          addCoin(c0 + i, row - lift);
        }
      }
      function addPipe(col, height) { fillT(col, col + 1, GROUND - height, GROUND - 1, 5); }
      function addBrickRow(col, row, pattern) {
        for (let i = 0; i < pattern.length; i++) {
          if (pattern[i] === 'b') setT(col + i, row, 2);
          else if (pattern[i] === '?') setT(col + i, row, 3);
        }
      }

      function buildLevel() {
        map = []; coins = []; enemies = []; bumps = [];
        for (let r = 0; r < ROWS; r++) map.push(new Array(COLS).fill(0));
        SEGS.forEach(function (s) { fillT(s[0], s[1], GROUND, ROWS - 1, 1); });

        // úsek 1 – úvodní bloky a mince
        addBrickRow(9, 8, 'bb?b?');
        addCoin(10, 7); addCoin(11, 6); addCoin(12, 7); addCoin(11, 5);
        addPipe(23, 2);
        addCoinArc(29, 2, 7); addCoinArc(57, 2, 7);

        // úsek 2 – trubka a druhá řada cihel
        addBrickRow(36, 8, 'bb?bb');
        addCoin(37, 7); addCoin(38, 6); addCoin(39, 7);
        addCoin(44, 10); addCoin(45, 9); addCoin(46, 10);
        addPipe(49, 2);
        addCoin(52, 9);

        // úsek 3 – vysoká trubka, checkpoint
        addBrickRow(63, 8, 'b?b?');
        addCoin(64, 7); addCoin(66, 6); addCoin(68, 7);
        addCoinArc(72, 4, 9);
        addPipe(83, 3);
        addCoinArc(83, 3, 8);
        addCoin(87, 9);

        // úsek 4 – visutá plošinka s mincemi
        addBrickRow(98, 7, 'bbbbb');
        addCoinArc(98, 5, 5);
        addBrickRow(108, 8, 'b?b?');
        addCoin(109, 6); addCoin(111, 6);
        addPipe(116, 2);
        addCoin(119, 9); addCoin(120, 8);

        // úsek 5 – dlouhý pozemek s třetí řadou bloků
        addBrickRow(132, 8, 'b?bb?b');
        for (let i = 0; i < 6; i++) if (i !== 1 && i !== 4) addCoin(132 + i, 6);
        addCoin(139, 6); addCoin(140, 6); addCoin(141, 6);
        addPipe(146, 2);
        addCoinArc(143, 3, 9);

        // úsek 6 – schody a vlajka
        fillT(164, 165, 11, 11, 6);
        fillT(166, 167, 10, 11, 6);
        fillT(168, 169, 9, 11, 6);
        fillT(170, 171, 8, 11, 6);
        addCoin(165, 9); addCoin(167, 8); addCoin(169, 7); addCoin(171, 6);
        addCoinArc(176, 4, 10);

        // protivníci
        [16, 34, 42, 53, 69, 76, 87, 104, 113, 120, 129, 140, 151, 160, 177].forEach(function (col) {
          const gr = groundRowAt(col);
          if (gr >= ROWS) return;
          enemies.push({
            x: col * T + 2, y: gr * T - 12, w: 12, h: 12, vx: -26, vy: 0,
            alive: true, squash: 0, wob: Math.random() * 6.28
          });
        });
      }

      /* ---------- pomocné efekty ---------- */
      function updateHud() {
        hud.score.textContent = A.fmt(score);
        hud.coins.textContent = String(coinCount);
        hud.lives.textContent = String(Math.max(0, lives));
        if (typeof ctx.setScore === 'function') ctx.setScore(score);
      }
      function burst(x, y, color, n) {
        for (let i = 0; i < n; i++) particles.push({
          x: x, y: y, vx: rand(-70, 70), vy: rand(-130, -20), life: rand(0.25, 0.6), max: 0.6,
          color: color, size: rand(2, 4)
        });
      }
      function floatText(x, y, text, color) {
        floaters.push({ x: x, y: y, text: text, color: color, life: 0.8, max: 0.8 });
      }
      function addScore(points) { score += points; updateHud(); }

      function resetPlayer() {
        player = {
          x: checkpoint, y: 3 * T - 16, w: 11, h: 15, vx: 0, vy: 0,
          onGround: false, facing: 1, anim: 0, cook: 0
        };
        camX = clamp(player.x - view.vw * 0.36, 0, Math.max(0, LW - view.vw));
        jumpBuffer = 0; coyote = 0; wasGround = false;
      }
      function reset() {
        buildLevel();
        score = 0; coinCount = 0; lives = 3; time = 0; checkpoint = 0;
        respawnTimer = 0; invuln = 0; winTimer = -1; particles = []; floaters = [];
        shake = 0; flash = 0; hint = 2.4;
        for (const k in keys) keys[k] = false;
        resetPlayer();
        updateHud();
        draw();
      }

      function loseLife() {
        if (respawning() || invuln > 0 || winTimer >= 0) return;
        lives--; updateHud();
        A.Sound.play('hurt');
        if (lives <= 0) {
          respawnTimer = 0;
          ctx.gameOver({
            score: score, title: 'SKOKAN TO NEZVLÁDL',
            message: 'Došly ti životy. Zkus to znovu – mince i bloky jsou pořád na svém místě a čekají na tebe!',
            extra: [{ label: 'MINCE', value: String(coinCount) }, { label: 'VZDÁLENOST', value: Math.round(clamp(player.x / LW, 0, 1) * 100) + ' %' }]
          });
        } else {
          respawnTimer = 0.85; shake = 0.3; flash = 0.25;
          player.vy = -190; player.vx = 0;
          burst(player.x + player.w / 2, player.y + player.h / 2, '#ff5d73', 14);
        }
      }
      function respawning() { return respawnTimer > 0; }

      /* ---------- hráč ---------- */
      function hitBlock(col, row) {
        const type = map[row][col];
        if (type !== 2 && type !== 3) return;
        bumps.push({ col: col, row: row, t: 0 });
        if (type === 3) {
          setT(col, row, 4);
          coinCount++; addScore(100);
          A.Sound.play('coin');
          burst(col * T + 8, row * T, '#ffd447', 9);
          floatText(col * T + 8, row * T - 4, '+100', '#ffd447');
        } else {
          A.Sound.play('blip');
          burst(col * T + 8, row * T, '#ff9640', 4);
        }
      }

      function movePlayer(dt) {
        const p = player;
        const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        const maxV = 84;
        if (dir) {
          p.vx += dir * 640 * dt;
          if (p.vx > maxV) p.vx = maxV;
          if (p.vx < -maxV) p.vx = -maxV;
          p.facing = dir;
        } else {
          const fr = 820 * dt;
          if (Math.abs(p.vx) <= fr) p.vx = 0; else p.vx -= Math.sign(p.vx) * fr;
        }

        // odraz od země / hlavy
        if (jumpBuffer > 0 && (p.onGround || coyote > 0)) {
          p.vy = -340; p.onGround = false; coyote = 0; jumpBuffer = 0;
          A.Sound.play('jump');
          burst(p.x + p.w / 2, p.y + p.h, '#fff4d6', 5);
        }
        if (!keys.jump && p.vy < -120) p.vy = -120;
        p.vy += 880 * dt;
        if (p.vy > 430) p.vy = 430;

        // horizontální pohyb
        p.x += p.vx * dt;
        const r0 = Math.floor((p.y + 0.01) / T), r1 = Math.floor((p.y + p.h - 0.01) / T);
        if (p.vx > 0) {
          const col = Math.floor((p.x + p.w - 0.01) / T);
          for (let r = r0; r <= r1; r++) if (solidAt(col, r)) { p.x = col * T - p.w; p.vx = 0; break; }
        } else if (p.vx < 0) {
          const col = Math.floor(p.x / T);
          for (let r = r0; r <= r1; r++) if (solidAt(col, r)) { p.x = (col + 1) * T; p.vx = 0; break; }
        }
        if (p.x < 0) { p.x = 0; p.vx = 0; }
        if (p.x > LW - p.w - T) { p.x = LW - p.w - T; p.vx = 0; }

        // vertikální pohyb
        const c0 = Math.floor((p.x + 1) / T), c1 = Math.floor((p.x + p.w - 1.01) / T);
        p.onGround = false;
        p.y += p.vy * dt;
        if (p.vy >= 0) {
          const row = Math.floor((p.y + p.h - 0.01) / T);
          for (let col = c0; col <= c1; col++) {
            if (solidAt(col, row)) { p.y = row * T - p.h; p.vy = 0; p.onGround = true; break; }
          }
        } else {
          const row = Math.floor(p.y / T);
          for (let col = c0; col <= c1; col++) {
            if (solidAt(col, row)) { hitBlock(col, row); p.y = (row + 1) * T; p.vy = 0; break; }
          }
        }

        if (p.onGround) { coyote = 0.085; p.anim += Math.abs(p.vx) * dt * 0.11; }
        else { coyote = Math.max(0, coyote - dt); }
        if (p.onGround) p.cook = 0.09;
        else p.cook = Math.max(0, p.cook - dt);

        // checkpoint
        const cpTrigger = (CHECKPOINT_COL + 2) * T;
        if (checkpoint < cpTrigger && p.x + p.w > cpTrigger) {
          checkpoint = cpTrigger;
          A.Sound.play('level');
          floatText(p.x + p.w / 2, p.y - 8, 'KONTROLA!', '#ffd447');
          burst(p.x + p.w / 2, p.y, '#35d6c4', 14);
        }
      }

      function collectCoins() {
        const p = player;
        for (let i = 0; i < coins.length; i++) {
          const co = coins[i];
          if (co.taken) continue;
          if (p.x < co.x + 10 && p.x + p.w > co.x - 2 && p.y < co.y + 10 && p.y + p.h > co.y - 2) {
            co.taken = true; coinCount++; addScore(50);
            A.Sound.play('coin');
            burst(co.x + 4, co.y + 4, '#ffd447', 7);
            floatText(co.x + 4, co.y - 4, '+50', '#ffd447');
          }
        }
      }

      function updateEnemies(dt) {
        for (let i = 0; i < enemies.length; i++) {
          const e = enemies[i];
          if (!e.alive) continue;
          if (e.squash > 0) { e.squash -= dt; if (e.squash <= 0) e.alive = false; continue; }
          e.wob += dt * 9;
          e.vy += 880 * dt; if (e.vy > 400) e.vy = 400;
          const dir = e.vx >= 0 ? 1 : -1;
          let nx = e.x + e.vx * dt;
          // zeď před sebou
          const frontCol = Math.floor((nx + (dir > 0 ? e.w : 0)) / T);
          if (solidAt(frontCol, Math.floor((e.y + e.h / 2) / T))) { e.vx = -e.vx; nx = e.x; }
          // krajina pod nohama
          const probeX = dir > 0 ? nx + e.w + 1 : nx - 1;
          const footCol = Math.floor(probeX / T), footRow = Math.floor((e.y + e.h + 2) / T);
          if (e.vy >= 0 && !solidAt(footCol, footRow)) { e.vx = -e.vx; nx = e.x; }
          e.x = nx;
          // gravitace
          const ny = e.y + e.vy * dt;
          const rr = Math.floor((ny + e.h - 0.01) / T);
          const cc0 = Math.floor((e.x + 1) / T), cc1 = Math.floor((e.x + e.w - 1.01) / T);
          let landed = false;
          if (e.vy >= 0) for (let col = cc0; col <= cc1; col++) if (solidAt(col, rr)) { e.y = rr * T - e.h; e.vy = 0; landed = true; break; }
          if (!landed) e.y = ny;
          if (e.y > LH + 40) e.alive = false;
        }
      }

      function collideEnemies() {
        const p = player;
        if (respawnTimer > 0 || invuln > 0 || winTimer >= 0) return;
        for (let i = 0; i < enemies.length; i++) {
          const e = enemies[i];
          if (!e.alive || e.squash > 0) continue;
          if (p.x + 1 < e.x + e.w && p.x + p.w - 1 > e.x && p.y + 2 < e.y + e.h && p.y + p.h > e.y + 1) {
            if (p.vy > 25 && (p.y + p.h) - e.y < 11) {
              e.squash = 0.4; p.vy = -235; addScore(200);
              A.Sound.play('stomp');
              burst(e.x + e.w / 2, e.y + 4, '#b86a34', 8);
              floatText(e.x + e.w / 2, e.y - 6, '+200', '#fff4d6');
            } else {
              loseLife();
              if (respawnTimer > 0 || ctx.state.over) return;
            }
          }
        }
      }

      function triggerWin() {
        if (winTimer >= 0) return;
        winTimer = 1.6;
        keys.left = false; keys.right = false;
        const bonus = 1000 + Math.max(0, lives) * 200;
        addScore(bonus);
        A.Sound.play('level');
        burst(player.x + 6, player.y + 4, '#ffd447', 26);
        burst(player.x + 6, player.y + 4, '#35d6c4', 18);
      }
      function finishWin() {
        winTimer = -2;
        ctx.gameOver({
          score: score, title: 'CÍL! SKOKAN DOBĚHL',
          message: 'Vlajka je tvoje! Prošel jsi válce, hroty i všechny potvory. Bonus za zbylé životy je v rekordU.',
          extra: [{ label: 'MINCE', value: String(coinCount) }, { label: 'ŽIVOTY', value: String(Math.max(0, lives)) }]
        });
      }

      function updateCamera(dt, snap) {
        const maxX = Math.max(0, LW - view.vw), maxY = Math.max(0, LH - view.vh);
        const tx = clamp(player.x + player.w / 2 - view.vw * 0.4, 0, maxX);
        const ty = view.vh >= LH ? LH - view.vh : clamp(player.y - view.vh * 0.56, 0, maxY);
        if (snap) { camX = tx; camY = ty; }
        else { camX += (tx - camX) * Math.min(1, dt * 9); camY += (ty - camY) * Math.min(1, dt * 7); }
      }

      function update(dt) {
        time += dt;
        invuln = Math.max(0, invuln - dt);
        shake = Math.max(0, shake - dt);
        flash = Math.max(0, flash - dt);
        hint = Math.max(0, hint - dt);
        jumpBuffer = Math.max(0, jumpBuffer - dt);

        for (let i = bumps.length - 1; i >= 0; i--) { bumps[i].t += dt; if (bumps[i].t > 0.22) bumps.splice(i, 1); }
        particles.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.life -= dt; });
        particles = particles.filter(function (p) { return p.life > 0; });
        floaters.forEach(function (f) { f.y -= 26 * dt; f.life -= dt; });
        floaters = floaters.filter(function (f) { return f.life > 0; });

        if (winTimer >= 0) {
          winTimer -= dt;
          if (winTimer <= 0) finishWin();
          draw(); return;
        }
        if (respawnTimer > 0) {
          respawnTimer -= dt;
          player.vy += 880 * dt; player.y += player.vy * dt;
          if (respawnTimer <= 0) {
            resetPlayer(); invuln = 1.6;
            floatText(player.x + 6, player.y - 10, 'DO TOHO!', '#35d6c4');
          }
          updateCamera(dt, false); draw(); return;
        }

        movePlayer(dt);
        if (respawnTimer > 0) { updateCamera(dt, false); draw(); return; }
        collectCoins();
        updateEnemies(dt);
        collideEnemies();
        if (respawnTimer > 0 || ctx.state.over) { draw(); return; }

        if (player.y > LH + 28) loseLife();
        if (respawnTimer > 0 || ctx.state.over) { draw(); return; }

        if (player.x + player.w > FLAG_COL * T + 7) triggerWin();
        updateCamera(dt, false);
        draw();
      }

      /* ---------- kreslení ---------- */
      const HERO_COL = {
        red: '#e33b4a', dred: '#9c1f35', hi: '#ff6a72', skin: '#ffc18f', dskin: '#cf8a5a',
        blue: '#2f62e0', dblue: '#1c3c9c', shoe: '#5a3520', yel: '#ffd447', hair: '#3b2318', eye: '#2a1830'
      };

      function drawHero(g, p) {
        const x = Math.round(p.x) - 1, y = Math.round(p.y) - 2;
        const f = p.facing;
        const moving = Math.abs(p.vx) > 6;
        const phase = moving && p.onGround ? (Math.floor(p.anim) % 2) : 0;
        const air = !p.onGround;
        function R(dx, dy, w, h, col) { g.fillStyle = col; g.fillRect(x + dx, y + dy, w, h); }
        // nohy a boty
        if (air) {
          R(4, 12, 2, 3, HERO_COL.blue); R(8, 13, 2, 2, HERO_COL.blue);
          R(3, 15, 3, 2, HERO_COL.shoe); R(8, 15, 4, 2, HERO_COL.shoe);
        } else {
          const off = phase ? 1 : 0;
          R(4, 13, 2, 2, HERO_COL.blue); R(7, 13, 2, 2, HERO_COL.blue);
          R(3 + (off ? 1 : 0), 15, 4, 2, HERO_COL.shoe);
          R(7 - (off ? 1 : 0), 15, 4, 2, HERO_COL.shoe);
        }
        // tělo, overal, ruce
        R(3, 7, 7, 3, HERO_COL.red);
        R(f > 0 ? 10 : 2, 8, 1, 3, HERO_COL.skin);
        R(4, 8, 5, 5, HERO_COL.blue);
        R(4, 7, 1, 1, HERO_COL.blue); R(8, 7, 1, 1, HERO_COL.blue);
        R(4, 9, 1, 1, HERO_COL.yel); R(8, 9, 1, 1, HERO_COL.yel);
        R(5, 8, 1, 1, HERO_COL.dblue);
        // hlava
        R(f > 0 ? 3 : 3, 3, 7, 4, HERO_COL.skin);
        R(f > 0 ? 2 : 9, 3, 2, 3, HERO_COL.hair);
        R(f > 0 ? 10 : 2, 4, 1, 2, HERO_COL.dskin);
        R(f > 0 ? 8 : 4, 3, 1, 2, HERO_COL.eye);
        R(f > 0 ? 6 : 4, 6, 4, 1, HERO_COL.hair);
        // čepice
        R(2, 0, 9, 2, HERO_COL.red);
        R(3, 0, 6, 1, HERO_COL.hi);
        R(f > 0 ? 2 : 0, 2, 11, 1, HERO_COL.dred);
      }

      function drawGoomba(g, e) {
        const x = Math.round(e.x), y = Math.round(e.y);
        function R(dx, dy, w, h, col) { g.fillStyle = col; g.fillRect(x + dx, y + dy, w, h); }
        if (e.squash > 0) {
          R(0, 9, 4, 3, '#5a2e14'); R(8, 9, 4, 3, '#5a2e14');
          R(1, 5, 10, 5, '#8a4a20'); R(1, 5, 10, 2, '#b86a34'); R(3, 4, 6, 1, '#b86a34');
          return;
        }
        const step = Math.sin(e.wob) > 0 ? 0 : 1;
        R(0 + step, 9, 4, 3, '#5a2e14'); R(8 - step, 9, 4, 3, '#5a2e14');
        R(3, 0, 6, 1, '#b86a34'); R(1, 1, 10, 2, '#b86a34'); R(0, 3, 12, 3, '#b86a34');
        R(1, 1, 2, 2, '#e09a5c'); R(0, 5, 12, 2, '#8a4a20');
        R(2, 4, 8, 4, '#f6d7a8');
        R(3, 4, 2, 3, '#fffdf2'); R(7, 4, 2, 3, '#fffdf2');
        R(4 + (e.vx > 0 ? 1 : 0), 5, 1, 2, '#2a1830'); R(7 + (e.vx > 0 ? 1 : 0), 5, 1, 2, '#2a1830');
        R(3, 4, 2, 1, '#3b2318'); R(7, 4, 2, 1, '#3b2318');
        R(5, 6, 2, 1, '#5a2e14');
      }

      function drawTile(g, type, col, row, px, py) {
        if (type === 1) {
          g.fillStyle = '#a55a2e'; g.fillRect(px, py, T, T);
          g.fillStyle = '#8f4a24'; g.fillRect(px, py + 10, T, 6);
          g.fillStyle = '#c27743';
          g.fillRect(px + ((col * 5 + row * 3) % 7) + 2, py + 9 + (col % 3), 2, 2);
          g.fillRect(px + ((col * 3 + row * 7) % 9) + 3, py + 13, 3, 1);
          if (map[row - 1] && map[row - 1][col] !== 1) {
            g.fillStyle = '#5fc63d'; g.fillRect(px, py, T, 5);
            g.fillStyle = '#9bf05f'; g.fillRect(px, py, T, 1);
            g.fillStyle = '#3f9a2c'; g.fillRect(px, py + 5, T, 1);
            g.fillStyle = '#7adf4c'; g.fillRect(px + ((col * 5) % 11) + 1, py + 5, 2, 2);
          }
          return;
        }
        if (type === 2 || type === 3 || type === 4) {
          const isQ = type === 3, isUsed = type === 4;
          const base = isQ ? '#ffc233' : (isUsed ? '#9a7a5c' : '#c8642a');
          const hi = isQ ? '#ffe89a' : (isUsed ? '#c2a383' : '#f0924a');
          const lo = isQ ? '#b87a12' : (isUsed ? '#6a5240' : '#8a3f1c');
          g.fillStyle = '#3b1c2a'; g.fillRect(px, py, T, T);
          g.fillStyle = lo; g.fillRect(px + 1, py + 1, 14, 14);
          g.fillStyle = base; g.fillRect(px + 1, py + 1, 14, 12);
          g.fillStyle = hi; g.fillRect(px + 1, py + 1, 14, 2); g.fillRect(px + 1, py + 3, 2, 8);
          g.fillStyle = 'rgba(59,28,42,.55)'; g.fillRect(px + 1, py + 12, 14, 1);
          if (type === 2) {
            g.fillStyle = '#6b3340'; g.fillRect(px + 1, py + 8, 14, 1);
            g.fillRect(px + 1 + ((row % 2) ? 5 : 9), py + 1, 1, 7); g.fillRect(px + 1 + ((row % 2) ? 10 : 4), py + 9, 1, 4);
          } else {
            g.fillStyle = lo; g.fillRect(px + 2, py + 2, 2, 2); g.fillRect(px + 12, py + 2, 2, 2);
            g.fillRect(px + 2, py + 12, 2, 2); g.fillRect(px + 12, py + 12, 2, 2);
            if (isQ) {
              const by = Math.round(Math.sin(time * 6 + col) * 0.8);
              pixelText(g, '?', px + 8, py + 8 + by + 1, 9, '#6b3a08', 'center');
              pixelText(g, '?', px + 8, py + 8 + by, 9, '#fff6d8', 'center');
            }
          }
          return;
        }
        if (type === 5) {
          const leftOpen = col === 0 || map[row][col - 1] !== 5;
          const rightOpen = col === COLS - 1 || map[row][col + 1] !== 5;
          g.fillStyle = '#0c3d2a'; g.fillRect(px, py, T, T);
          g.fillStyle = '#2ea55b'; g.fillRect(px + 1, py, 14, T);
          if (leftOpen) { g.fillStyle = '#57d77f'; g.fillRect(px + 2, py, 3, T); g.fillStyle = '#a4f5bd'; g.fillRect(px + 2, py, 1, T); }
          if (rightOpen) { g.fillStyle = '#17663a'; g.fillRect(px + 12, py, 3, T); }
          if (col > 0 && map[row][col - 1] === 5) { g.fillStyle = 'rgba(12,61,42,.35)'; g.fillRect(px, py, 1, T); }
          if (!map[row - 1] || map[row - 1][col] !== 5) {
            g.fillStyle = '#0c3d2a'; g.fillRect(px - 1, py, 18, 5);
            g.fillStyle = '#3dbb6d'; g.fillRect(px, py + 1, 16, 3);
            g.fillStyle = '#b9ffd0'; g.fillRect(px + 1, py + 1, 13, 1);
          }
          return;
        }
        if (type === 6) {
          g.fillStyle = '#2c355a'; g.fillRect(px, py, T, T);
          g.fillStyle = '#5a678f'; g.fillRect(px + 1, py + 12, 14, 3);
          g.fillStyle = '#9aa7c7'; g.fillRect(px + 1, py + 1, 14, 11);
          g.fillStyle = '#e6edff'; g.fillRect(px + 1, py + 1, 14, 2);
          g.fillStyle = '#7b89b3'; g.fillRect(px + 1 + ((row % 2) ? 4 : 10), py + 3, 1, 9);
          g.fillStyle = '#2c355a'; g.fillRect(px + 3, py + 7, 2, 1); g.fillRect(px + 11, py + 5, 2, 1);
        }
      }

      function drawCloudPx(g, x, y, s) {
        const b = Math.round(4 * s), col = 'rgba(255,255,255,.85)', col2 = 'rgba(214,236,255,.9)';
        g.fillStyle = col2; g.fillRect(Math.round(x), Math.round(y + b * 2), b * 10, b * 2);
        g.fillStyle = col; g.fillRect(Math.round(x + b), Math.round(y + b), b * 7, b * 2);
        g.fillRect(Math.round(x + b * 2), Math.round(y), b * 4, b * 2);
        g.fillRect(Math.round(x - b), Math.round(y + b * 2), b * 12, b);
      }

      function draw() {
        const vw = view.vw, vh = view.vh;
        if (!view.w || !player || !map) return;
        const dpr = view.dpr, sc = view.scale;
        // V obrazovkových souřadnicích se kreslí v CSS pixelech (SW × SH), ne v logických jednotkách světa.
        const SW = view.w, SH = view.h;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, SW, SH);

        // obloha – pruhy přes celou obrazovku
        const bands = ['#2f7fd6', '#3d92e6', '#57a9f2', '#7dc3fb', '#a6d9ff'];
        const bh = Math.ceil(SH / bands.length) + 1;
        for (let i = 0; i < bands.length; i++) { c.fillStyle = bands[i]; c.fillRect(0, i * bh, SW, bh); }

        // slunce
        const sx = SW - 58, sy = 46 - camY * 0.1 * sc;
        const sun = 1.35;
        c.fillStyle = '#ffe27a';
        c.fillRect(sx - 10 * sun, sy - 10 * sun, 20 * sun, 20 * sun);
        c.fillRect(sx - 14 * sun, sy - 3 * sun, 4 * sun, 6 * sun); c.fillRect(sx + 10 * sun, sy - 3 * sun, 4 * sun, 6 * sun);
        c.fillRect(sx - 3 * sun, sy - 14 * sun, 6 * sun, 4 * sun); c.fillRect(sx - 3 * sun, sy + 10 * sun, 6 * sun, 4 * sun);
        c.fillStyle = '#fff4c2'; c.fillRect(sx - 6 * sun, sy - 6 * sun, 12 * sun, 12 * sun);

        // mraky (parallax)
        for (let i = 0; i < 8; i++) {
          const span = SW + 180;
          let px = ((i * 137 + 40 - camX * 0.25 * sc) % span + span) % span;
          const wy = 118 + ((i * 47) % 74);
          drawCloudPx(c, px - 70, wy, 1.7 + (i % 3) * 0.4);
        }

        const horizon = (GROUND * T - camY) * sc;
        // daleké kopce (parallax)
        for (let layer = 0; layer < 2; layer++) {
          const par = layer === 0 ? 0.3 : 0.48, step = 5;
          const col = layer === 0 ? '#4f9bc9' : '#3f86b8';
          const span = 190;
          const off = ((camX * par * sc) % span + span) % span;
          for (let k = -1; k < Math.ceil(SW / span) + 2; k++) {
            const cx = k * span - off + layer * 80, hgt = layer === 0 ? 86 : 62, hw = layer === 0 ? 150 : 108;
            for (let dx = -hw; dx < hw; dx += step) {
              const hh = Math.round((1 - Math.abs(dx + step / 2) / hw) * hgt / 5) * 5;
              if (hh > 0) { c.fillStyle = col; c.fillRect(Math.round(cx + dx), Math.round(horizon - hh + 2), step, hh + 60); }
            }
          }
        }
        // keře / vzdálené stromy
        {
          const span = 118;
          const off = ((camX * 0.72 * sc) % span + span) % span;
          for (let k = -1; k < Math.ceil(SW / span) + 2; k++) {
            const bx = k * span + 20 - off + 6, by = horizon + 2;
            c.fillStyle = '#2f8f4e';
            c.fillRect(Math.round(bx), Math.round(by - 20), 32, 20); c.fillRect(Math.round(bx + 6), Math.round(by - 30), 20, 12);
            c.fillRect(Math.round(bx + 36), Math.round(by - 13), 22, 13);
            c.fillStyle = '#4fbd63'; c.fillRect(Math.round(bx + 3), Math.round(by - 25), 13, 5); c.fillRect(Math.round(bx + 39), Math.round(by - 18), 10, 4);
            c.fillStyle = '#23834a'; c.fillRect(Math.round(bx + 12), Math.round(by - 11), 4, 5); c.fillRect(Math.round(bx + 44), Math.round(by - 8), 4, 4);
          }
        }

        // svět ve světových souřadnicích
        const shx = shake > 0 ? Math.round(rand(-1, 1) * shake * 8) : 0;
        const shy = shake > 0 ? Math.round(rand(-1, 1) * shake * 6) : 0;
        c.setTransform(dpr * sc, 0, 0, dpr * sc, (-camX + shx) * sc * dpr, (-camY + shy) * sc * dpr);

        // dláždění
        const bumpMap = {};
        bumps.forEach(function (b) { bumpMap[b.col + ',' + b.row] = -Math.sin(b.t / 0.22 * Math.PI) * 5; });
        const c0 = Math.max(0, Math.floor(camX / T) - 1), c1 = Math.min(COLS - 1, Math.floor((camX + vw) / T) + 1);
        const r0 = Math.max(0, Math.floor(camY / T) - 1), r1 = Math.min(ROWS - 1, Math.floor((camY + vh) / T) + 1);
        for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) {
          const t = map[row][col];
          if (!t) continue;
          const bo = bumpMap[col + ',' + row] || 0;
          drawTile(c, t, col, row, col * T, row * T + Math.round(bo));
        }

        // checkpoint
        const cpX = CHECKPOINT_COL * T + 4, cpBase = GROUND * T, cpY = cpBase - 44;
        const cpOn = checkpoint > CHECKPOINT_COL * T;
        c.fillStyle = '#2a2140'; c.fillRect(cpX - 3, cpBase - 3, 8, 3);
        c.fillStyle = '#dfe7f5'; c.fillRect(cpX, cpY, 2, 41);
        c.fillStyle = '#8fa0c4'; c.fillRect(cpX + 2, cpY, 1, 41);
        c.fillStyle = '#2a2140'; c.fillRect(cpX - 1, cpY - 3, 4, 4);
        c.fillStyle = cpOn ? '#35d6c4' : '#b9c4dc';
        c.fillRect(cpX + 2, cpY + 1, 10, 2); c.fillRect(cpX + 2, cpY + 3, 7, 2); c.fillRect(cpX + 2, cpY + 5, 4, 2);
        if (cpOn) { c.fillStyle = '#b8fff8'; c.fillRect(cpX + 2, cpY + 1, 6, 1); }

        // mince
        for (let i = 0; i < coins.length; i++) {
          const co = coins[i];
          if (co.taken || co.x < camX - 12 || co.x > camX + vw + 12) continue;
          const cx = Math.round(co.x + 5), cy = Math.round(co.y + 5 + Math.sin(time * 3 + co.phase) * 1.5);
          const w = Math.max(2, Math.round(Math.abs(Math.cos(time * 5 + co.phase)) * 7));
          c.fillStyle = '#8a5a12'; c.fillRect(cx - Math.ceil(w / 2) - 1, cy - 6, w + 2, 12);
          c.fillStyle = '#ffd447'; c.fillRect(cx - Math.ceil(w / 2), cy - 5, w, 10);
          c.fillStyle = '#fff2a8'; c.fillRect(cx - Math.ceil(w / 2) + (w > 3 ? 1 : 0), cy - 3, Math.max(1, w - 4), 2);
          c.fillStyle = '#c78a1c'; c.fillRect(cx - Math.ceil(w / 2), cy + 3, w, 2);
        }

        // vlajka
        const fpx = FLAG_COL * T + 6, fBase = GROUND * T, fTop = fBase - 104;
        c.fillStyle = '#3d4f7a'; c.fillRect(fpx - 4, fBase - 6, 12, 6);
        c.fillStyle = '#e8eefb'; c.fillRect(fpx, fTop, 2, 98);
        c.fillStyle = '#9fb0d4'; c.fillRect(fpx + 2, fTop, 1, 98);
        c.fillStyle = '#ffd447'; c.fillRect(fpx - 2, fTop - 5, 6, 6); c.fillStyle = '#fff6c2'; c.fillRect(fpx - 1, fTop - 4, 2, 2);
        const doneFlag = winTimer >= 0 || (winTimer < -1);
        for (let i = 0; i < 14; i++) {
          const wave = Math.round(Math.sin(time * 5 + i * 0.55) * 2);
          const wdt = 26 - i * 1.6;
          c.fillStyle = i % 7 < 3 ? (doneFlag ? '#35d6c4' : '#ff5d73') : '#fff4d6';
          c.fillRect(fpx + 3, fTop + 5 + i, Math.round(wdt) + wave, 1);
        }

        // protivníci
        for (let i = 0; i < enemies.length; i++) {
          const e = enemies[i];
          if (!e.alive || e.x > camX + vw + 20 || e.x + e.w < camX - 20) continue;
          drawGoomba(c, e);
        }

        // hráč
        if (!(invuln > 0 && Math.floor(time * 18) % 2 === 0)) drawHero(c, player);

        // částice
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color; c.fillRect(Math.round(p.x), Math.round(p.y), Math.ceil(p.size), Math.ceil(p.size));
        }
        c.globalAlpha = 1;
        for (let i = 0; i < floaters.length; i++) {
          const fl = floaters[i];
          c.globalAlpha = clamp(fl.life / fl.max, 0, 1);
          pixelText(c, fl.text, fl.x, fl.y, 7, fl.color, 'center', '#1b2a4a');
        }
        c.globalAlpha = 1;

        // úvodní bublina
        if (hint > 0 && !ctx.state.over) {
          const bx = clamp(player.x + 14, camX + 6, camX + vw - 96), by = player.y - 26;
          c.globalAlpha = clamp(hint * 2, 0, 1);
          c.fillStyle = '#120f26'; c.fillRect(bx - 2, by - 2, 94, 16);
          c.fillStyle = '#fff4d6'; c.fillRect(bx, by, 90, 12);
          pixelText(c, 'BĚŽ DOPRAVA →', bx + 45, by + 6, 6, '#120f26', 'center');
          c.globalAlpha = 1;
        }

        // návrat do obrazovkových souřadnic
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (flash > 0) { c.fillStyle = 'rgba(255,255,255,' + clamp(flash * 1.3, 0, 0.5) + ')'; c.fillRect(0, 0, view.w, view.h); }
        // jemný spodní stín
        const grd = c.createLinearGradient(0, view.h - 60, 0, view.h);
        grd.addColorStop(0, 'rgba(8,15,40,0)'); grd.addColorStop(1, 'rgba(8,15,40,.28)');
        c.fillStyle = grd; c.fillRect(0, view.h - 60, view.w, 60);
      }

      /* ---------- vstup ---------- */
      function playing() {
        const st = ctx.state;
        return st.started && !st.paused && !st.over && winTimer < 0 && respawnTimer <= 0;
      }
      function press(k, v) {
        if (k === 'jump') {
          if (v) {
            if (!playing()) return;
            keys.jump = true; jumpBuffer = 0.13;
          } else keys.jump = false;
          return;
        }
        if (v && !playing()) return;
        keys[k] = v;
      }

      root.querySelectorAll('[data-k]').forEach(function (btn) {
        const k = btn.dataset.k;
        ctx.listen(btn, 'pointerdown', function (ev) {
          ev.preventDefault();
          btn.classList.add('is-down');
          try { btn.setPointerCapture(ev.pointerId); } catch (err) {}
          press(k, true);
        });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) {
          ctx.listen(btn, t, function () { btn.classList.remove('is-down'); press(k, false); });
        });
        ctx.listen(btn, 'click', function (ev) {
          if (ev.detail !== 0) return;
          press(k, true);
          setTimeout(function () { press(k, false); }, k === 'jump' ? 70 : 150);
        });
      });

      const keyMap = {
        ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
        ' ': 'jump', ArrowUp: 'jump', w: 'jump', W: 'jump'
      };
      ctx.listen(window, 'keydown', function (ev) {
        const k = keyMap[ev.key];
        if (!k) return;
        if (!playing()) return;
        ev.preventDefault();
        if (ev.repeat) return;
        press(k, true);
      });
      ctx.listen(window, 'keyup', function (ev) {
        const k = keyMap[ev.key];
        if (k) press(k, false);
      });
      ctx.listen(window, 'blur', function () { keys.left = false; keys.right = false; keys.jump = false; });
      ctx.onCleanup(function () { keys.left = false; keys.right = false; keys.jump = false; });
      ctx.listen(canvas, 'contextmenu', function (ev) { ev.preventDefault(); });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) {
        view.w = w; view.h = h; view.dpr = dpr;
        // Logická výška odpovídá výšce levelu (15 řad), aby hra vyplnila obrazovku bez prázdných pruhů.
        view.vw = clamp(Math.round(LH * w / h), 140, 440);
        view.vh = view.vw * h / w;
        view.scale = w / view.vw;
        if (player) updateCamera(0, true);
        draw();
      });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); };
      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

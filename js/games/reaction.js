/* 13 – REAKCE (souboj dvou hráčů: kdo dřív zmáčkne po zelené) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, rand, pixelText, fillRR, hexA } = A;
  const WIN = 5;
  const PCOL = { 1: '#ff5d73', 2: '#35d6c4' };
  const PHI = { 1: '#ffb3be', 2: '#b8fff8' };

  A.register({
    id: 'reaction',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root react-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell is-accent"><span>HRÁČ 1</span><strong data-h="s1">0</strong></div>' +
          '<div class="hud-cell"><span>NEJRYCHLEJŠÍ</span><strong data-h="fast">—</strong></div>' +
          '<div class="hud-cell"><span>HRÁČ 2</span><strong data-h="s2">0</strong></div>' +
        '</div>' +
        '<div class="play-area react-play"><canvas></canvas></div>' +
        '<div class="react-controls">' +
          '<button class="react-btn react-btn--p1" type="button" data-p="1" aria-label="Hráč 1 – zmáčknout po zelené"><b>HRÁČ 1</b><i>klávesa A</i></button>' +
          '<button class="react-btn react-btn--p2" type="button" data-p="2" aria-label="Hráč 2 – zmáčknout po zelené"><b>HRÁČ 2</b><i>klávesa L</i></button>' +
        '</div>';
      ctx.stage.appendChild(root);

      const canvas = root.querySelector('canvas');
      const playEl = root.querySelector('.react-play');
      const c = canvas.getContext('2d');
      const hud = {
        s1: root.querySelector('[data-h="s1"]'),
        s2: root.querySelector('[data-h="s2"]'),
        fast: root.querySelector('[data-h="fast"]')
      };
      let view = { w: 0, h: 0, dpr: 1 };

      let s1, s2, round, phase, waitT, goT, revealT, winner, foul, lastMs, bestMs, time, flash, particles, banner, overDone;
      let goFlash = 0;

      function updateHud() {
        hud.s1.textContent = String(s1);
        hud.s2.textContent = String(s2);
        hud.fast.textContent = bestMs ? bestMs + ' ms' : '—';
        const score = bestMs ? Math.max(0, 1200 - bestMs) : 0;
        if (typeof ctx.setScore === 'function') ctx.setScore(score);
      }
      ctx.getScore = function () { return bestMs ? Math.max(0, 1200 - bestMs) : 0; };

      function reset() {
        s1 = 0; s2 = 0; round = 0; phase = 'idle'; waitT = 0; goT = 0; revealT = 0;
        winner = 0; foul = 0; lastMs = 0; bestMs = 0; time = 0; flash = 0; goFlash = 0;
        particles = []; banner = ''; overDone = false;
        updateHud();
      }

      function startRound() {
        round++;
        phase = 'wait';
        waitT = rand(1.5, 4.3);
        winner = 0; foul = 0; lastMs = 0; revealT = 0; goT = 0;
        banner = '';
      }

      function burst(x, y, color, n) {
        for (let i = 0; i < n; i++) {
          const ang = rand(0, Math.PI * 2), sp = rand(40, 240);
          particles.push({ x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: rand(0.3, 0.8), max: 0.8, color: i % 3 === 0 ? '#fff4d6' : color, size: rand(2, 6) });
        }
      }

      function tap(p) {
        const st = ctx.state;
        if (!st.started || st.paused || st.over || overDone) return;
        if (phase === 'idle') return;
        if (phase === 'wait') {
          // předčasný start – bod dostává soupeř
          foul = p; winner = p === 1 ? 2 : 1;
          if (winner === 1) s1++; else s2++;
          phase = 'reveal'; revealT = 1.7; flash = 0.3;
          A.Sound.play('hurt');
          burst(view.w / 2, view.h / 2, PCOL[p], 16);
          updateHud();
        } else if (phase === 'go') {
          winner = p; lastMs = Math.max(1, Math.round(goT * 1000));
          if (winner === 1) s1++; else s2++;
          if (!bestMs || lastMs < bestMs) bestMs = lastMs;
          phase = 'reveal'; revealT = 1.5; flash = 0.25; goFlash = 0.3;
          A.Sound.play('power');
          burst(view.w / 2, view.h / 2, PCOL[p], 26);
          updateHud();
        }
      }

      function finishMatch() {
        if (overDone) return;
        overDone = true;
        const w = s1 >= WIN ? 1 : 2;
        ctx.gameOver({
          score: ctx.getScore(),
          title: 'VYHRÁL HRÁČ ' + w,
          message: 'Souboj reakcí skončil ' + s1 + ' : ' + s2 + '. Nejrychlejší zelená padla za ' + (bestMs ? bestMs + ' ms' : '—') + '. Skóre roste s rychlejší reakcí!',
          extra: [{ label: 'HRÁČ 1', value: String(s1) }, { label: 'HRÁČ 2', value: String(s2) }]
        });
      }

      function update(dt) {
        time += dt;
        flash = Math.max(0, flash - dt);
        goFlash = Math.max(0, goFlash - dt);
        particles.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; p.life -= dt; });
        particles = particles.filter(function (p) { return p.life > 0; });

        if (phase === 'idle') {
          if (ctx.state.started) startRound();
          draw();
          return;
        }
        if (phase === 'wait') {
          waitT -= dt;
          if (waitT <= 0) {
            phase = 'go'; goT = 0;
            A.Sound.play('coin');
            goFlash = 0.3;
          }
        } else if (phase === 'go') {
          goT += dt;
          if (goT > 3) {
            // nikdo nereagoval
            phase = 'reveal'; revealT = 1.4; winner = 0; foul = 0;
            A.Sound.play('back');
          }
        } else if (phase === 'reveal') {
          revealT -= dt;
          if (revealT <= 0) {
            if (s1 >= WIN || s2 >= WIN) finishMatch();
            else startRound();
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

        const cx = w / 2, cy = h * 0.46;
        const unit = w / 360;

        // pozadí podle fáze
        if (phase === 'go') {
          const g = c.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#2fe06e'); g.addColorStop(1, '#14a850');
          c.fillStyle = g; c.fillRect(0, 0, w, h);
          // jiskry
          c.fillStyle = 'rgba(255,255,255,.22)';
          for (let i = 0; i < 14; i++) {
            const a = (i * 37) % 100 / 100;
            c.fillRect((a * w + time * 60 * ((i % 3) + 1)) % w, (i * 53) % h, 4 + (i % 3) * 2, 4);
          }
          pixelText(c, 'TEĎ!', cx, cy - 4, Math.round(clamp(w * 0.25, 54, 110)), '#08301a', 'center', '#b8ffcf');
          pixelText(c, 'MAČKEJ!', cx, cy + clamp(h * 0.16, 56, 96), Math.round(clamp(w * 0.05, 12, 20)), '#0b3d20', 'center');
        } else if (phase === 'wait' || phase === 'idle') {
          const g = c.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#43101f'); g.addColorStop(1, '#260812');
          c.fillStyle = g; c.fillRect(0, 0, w, h);
          // pulzující výstražné kolečko (bez jakéhokoli časovače!)
          const pulse = 0.5 + 0.5 * Math.sin(time * 4);
          c.strokeStyle = hexA('#ff5d73', 0.18 + pulse * 0.14);
          c.lineWidth = Math.max(4, 8 * unit);
          c.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
          c.fillStyle = hexA('#ff5d73', 0.06 + pulse * 0.05);
          c.fillRect(w * 0.1 + 8, h * 0.1 + 8, w * 0.8 - 16, h * 0.8 - 16);
          const dots = '.'.repeat(1 + (Math.floor(time * 3) % 3));
          pixelText(c, 'PŘIPRAV' + dots, cx, cy - 10, Math.round(clamp(w * 0.085, 18, 34)), '#ff8b9e', 'center', '#1c050c');
          pixelText(c, 'PO ZELENÉ MAČKEJ SVOJE TLAČÍTKO', cx, cy + clamp(h * 0.12, 46, 78), Math.round(clamp(w * 0.026, 7, 10)), '#ffd0d8', 'center');
          pixelText(c, 'PŘEDČASNÝ START = BOD PRO SOUPEŘE', cx, cy + clamp(h * 0.12, 46, 78) + 24, Math.round(clamp(w * 0.024, 6.5, 9)), '#ffb347', 'center');
        } else {
          // reveal
          const g = c.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#1a1440'); g.addColorStop(1, '#0d0a22');
          c.fillStyle = g; c.fillRect(0, 0, w, h);
          if (winner) {
            const col = PCOL[winner];
            c.fillStyle = hexA(col, 0.12);
            c.fillRect(0, 0, w, h);
            c.fillStyle = col;
            c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6);
            pixelText(c, 'HRÁČ ' + winner, cx, cy - clamp(h * 0.09, 40, 70), Math.round(clamp(w * 0.12, 26, 46)), col, 'center', '#05040f');
            pixelText(c, 'BERE BOD!', cx, cy + clamp(h * 0.015, 2, 16), Math.round(clamp(w * 0.07, 15, 28)), '#fff4d6', 'center', '#05040f');
            const sub = foul ? 'PŘEDČASNÝ START – SOUPEŘ MÁ BOD' : (lastMs + ' ms');
            pixelText(c, foul ? 'PŘEDČASNÝ START!' : lastMs + ' MS', cx, cy + clamp(h * 0.1, 44, 72), Math.round(clamp(w * 0.04, 9, 15)), foul ? '#ffb347' : PCOL[winner], 'center', '#05040f');
            if (foul) pixelText(c, 'SOUPEŘ MÁ BOD', cx, cy + clamp(h * 0.1, 44, 72) + 24, Math.round(clamp(w * 0.03, 7.5, 11)), '#fff4d6', 'center');
          } else {
            pixelText(c, 'NIKDO NEPADL!', cx, cy - 16, Math.round(clamp(w * 0.07, 16, 28)), '#ffd447', 'center', '#05040f');
            pixelText(c, 'BODY ZŮSTÁVAJÍ', cx, cy + 22, Math.round(clamp(w * 0.035, 8, 13)), '#fff4d6', 'center');
          }
        }

        // ukazatel skóre dole (mimo text)
        if (phase !== 'go') {
          const by = h - clamp(h * 0.1, 40, 62);
          c.fillStyle = 'rgba(5,4,15,.55)';
          fillRR(c, cx - 86, by - 15, 172, 30, 5, 'rgba(5,4,15,.55)');
          c.fillStyle = PCOL[1]; fillRR(c, cx - 84, by - 13, 66, 26, 4, PCOL[1]);
          c.fillStyle = PCOL[2]; fillRR(c, cx + 18, by - 13, 66, 26, 4, PCOL[2]);
          pixelText(c, String(s1), cx - 51, by, 11, '#120f26', 'center');
          pixelText(c, ':', cx, by, 11, '#fff4d6', 'center');
          pixelText(c, String(s2), cx + 51, by, 11, '#120f26', 'center');
        }

        // částice
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color;
          c.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
        }
        c.globalAlpha = 1;

        if (flash > 0) {
          c.fillStyle = 'rgba(255,255,255,' + clamp(flash * 1.4, 0, 0.5) + ')';
          c.fillRect(0, 0, w, h);
        }
      }

      /* ---------- vstup ---------- */
      root.querySelectorAll('.react-btn').forEach(function (btn) {
        const p = btn.dataset.p === '1' ? 1 : 2;
        ctx.listen(btn, 'pointerdown', function (ev) {
          ev.preventDefault();
          tap(p);
        });
        ctx.listen(btn, 'click', function (ev) { if (ev.detail === 0) tap(p); });
      });
      const keyP = { a: 1, A: 1, q: 1, Q: 1, l: 2, L: 2, p: 2, P: 2 };
      ctx.listen(window, 'keydown', function (ev) {
        const p = keyP[ev.key];
        if (!p) return;
        ev.preventDefault();
        if (!ev.repeat) tap(p);
      });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) { view = { w: w, h: h, dpr: dpr }; draw(); });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); };
      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

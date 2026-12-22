/* Kapesní Arkáda – pixelové ilustrace karet. Vše kreslené po jednom pixelu. */
(function () {
  'use strict';

  const P = {
    ink: '#120f26', cream: '#fff4d6', white: '#ffffff', coral: '#ff5d73', red: '#e83f5b',
    yellow: '#ffd447', gold: '#ffb52e', cyan: '#35d6c4', teal: '#19a99a', violet: '#8b6cff',
    lime: '#8be05a', green: '#3fc46a', orange: '#ff9640', blue: '#3d7bff', sky: '#6db7ff',
    pink: '#ff8bb3', brown: '#8a4b2e', darkbrown: '#4a2618', gray: '#6e6a8f', dark: '#0a0816'
  };

  function canvasFor(type) {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 22;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { c, g };
  }

  function R(g, x, y, w, h, col) {
    g.fillStyle = col;
    g.fillRect(x | 0, y | 0, w | 0, h | 0);
  }
  function stars(g, list, col) {
    list.forEach(([x, y]) => R(g, x, y, 1, 1, col || P.cream));
  }
  function spr(g, rows, pal, x, y) {
    for (let r = 0; r < rows.length; r++) for (let i = 0; i < rows[r].length; i++) {
      const ch = rows[r].charAt(i);
      if (ch !== '.') R(g, x + i, y + r, 1, 1, pal[ch] || ch);
    }
  }
  function tile(g, x, y, s, col, hi, lo) {
    R(g, x, y, s, s, col);
    R(g, x, y, s, 1, hi || P.cream);
    R(g, x, y, 1, s, hi || P.cream);
    R(g, x, y + s - 1, s, 1, lo || P.dark);
    R(g, x + s - 1, y, 1, s, lo || P.dark);
  }

  const scenes = {
    snake(g) {
      R(g, 0, 0, 32, 22, '#071b17');
      for (let y = 0; y < 22; y += 4) for (let x = 0; x < 32; x += 4) {
        if (((x + y) / 4) % 2 === 0) R(g, x, y, 4, 4, '#0a231d');
      }
      stars(g, [[2, 3], [11, 2], [17, 5], [29, 2], [24, 4]], '#3f7c66');
      // jablko
      R(g, 4, 4, 4, 4, '#8f1f43'); R(g, 5, 4, 3, 4, P.coral); R(g, 4, 5, 1, 2, P.coral);
      R(g, 6, 3, 1, 1, P.brown); R(g, 7, 2, 2, 1, P.lime); R(g, 5, 5, 1, 1, '#ffc2ce');
      // tělo hada
      const body = [[23, 8], [21, 8], [19, 8], [19, 10], [19, 12], [17, 12], [15, 12], [13, 12], [13, 14], [13, 16], [11, 16], [9, 16], [7, 16], [5, 16]];
      body.forEach(([x, y]) => R(g, x - 1, y - 1, 4, 4, '#0d5238'));
      body.forEach(([x, y], i) => {
        R(g, x, y, 2, 2, i % 3 === 0 ? '#66e05a' : '#4fd45a');
        R(g, x, y, 1, 1, '#c4ff7a');
      });
      // hlava
      R(g, 24, 5, 6, 6, '#0d5238'); R(g, 25, 6, 4, 4, '#7bf05a'); R(g, 25, 6, 2, 1, '#c4ff7a');
      R(g, 26, 8, 1, 1, P.dark); R(g, 28, 8, 1, 1, P.dark); R(g, 29, 9, 1, 1, P.coral);
      R(g, 27, 10, 1, 1, '#0d5238');
    },

    blocks(g) {
      R(g, 0, 0, 32, 22, '#151233');
      for (let y = 1; y < 22; y += 4) for (let x = 1; x < 32; x += 4) R(g, x, y, 1, 1, '#211c48');
      stars(g, [[2, 2], [29, 3], [11, 2], [20, 1]], '#514796');
      // levý kousek (L)
      [[4, 4], [4, 8], [4, 12], [8, 12]].forEach(([x, y], i) => tile(g, x, y, 4, i === 3 ? '#35d6c4' : '#27b9ad', '#a8fff4', '#0d6f74'));
      // dopadající T
      [[14, 2], [18, 2], [22, 2], [18, 6]].forEach(([x, y]) => tile(g, x, y, 4, P.yellow, '#fff6bf', '#c78f22'));
      // duch
      [[14, 10], [18, 10], [22, 10], [18, 14]].forEach(([x, y]) => {
        R(g, x, y, 4, 4, '#2b2560'); R(g, x + 1, y + 1, 2, 2, '#3e3680');
      });
      // spodní řada
      const stack = [
        [2, 18, P.coral, '#ffb3be', '#a42643'], [6, 18, P.coral, '#ffb3be', '#a42643'], [10, 18, P.yellow, '#fff6bf', '#c78f22'],
        [18, 18, P.cyan, '#a8fff4', '#0d6f74'], [22, 18, P.cyan, '#a8fff4', '#0d6f74'], [26, 18, P.violet, '#d6c9ff', '#5038a8'],
        [2, 14, P.coral, '#ffb3be', '#a42643'], [6, 14, P.coral, '#ffb3be', '#a42643'], [26, 14, P.violet, '#d6c9ff', '#5038a8']
      ];
      stack.forEach(([x, y, c, hi, lo]) => tile(g, x, y, 4, c, hi, lo));
      R(g, 12, 20, 8, 2, '#0d0b1f');
      R(g, 1, 21, 30, 1, '#2d2760');
    },

    bird(g) {
      R(g, 0, 0, 32, 22, '#124b73'); R(g, 0, 5, 32, 6, '#1d6f91'); R(g, 0, 11, 32, 5, '#e98a5b'); R(g, 0, 16, 32, 4, '#ffc56b');
      // slunce
      R(g, 25, 2, 3, 3, P.yellow); R(g, 24, 3, 5, 1, P.yellow); R(g, 26, 1, 1, 5, P.yellow); R(g, 26, 3, 1, 1, '#fff6bf');
      // mraky
      R(g, 3, 4, 6, 2, '#bde8f7'); R(g, 5, 3, 3, 1, '#e8fbff'); R(g, 12, 7, 5, 1, '#8bc9df'); R(g, 14, 6, 2, 1, '#bde8f7');
      R(g, 2, 9, 3, 1, '#4a9cbb');
      // město
      for (let x = 0; x < 32; x += 4) {
        const h = 2 + ((x * 7) % 4);
        R(g, x, 16 - h, 3, h, '#16405b');
        if (x % 8 === 0) R(g, x + 1, 15 - h, 1, 1, P.yellow);
      }
      // trubky
      R(g, 21, 0, 6, 5, '#2ea55b'); R(g, 21, 0, 1, 5, '#57d77f'); R(g, 26, 0, 1, 5, '#146b3c'); R(g, 20, 5, 8, 2, '#47cb72');
      R(g, 20, 5, 8, 1, '#9af2b3'); R(g, 27, 5, 1, 2, '#146b3c');
      R(g, 21, 16, 6, 4, '#2ea55b'); R(g, 21, 16, 1, 4, '#57d77f'); R(g, 26, 16, 1, 4, '#146b3c'); R(g, 20, 14, 8, 2, '#47cb72');
      R(g, 20, 14, 8, 1, '#9af2b3'); R(g, 27, 14, 1, 2, '#146b3c');
      // ptačí ptáček
      R(g, 7, 9, 2, 2, '#fff4d6'); stars(g, [[5, 11], [4, 13]], '#ffe9a8');
      R(g, 8, 9, 7, 6, P.dark); R(g, 9, 10, 5, 4, P.yellow); R(g, 10, 13, 3, 1, '#fff1a8');
      R(g, 8, 12, 3, 2, '#fff4d6'); R(g, 8, 13, 2, 1, '#d8c9a8');
      R(g, 12, 11, 2, 1, P.cream); R(g, 13, 11, 1, 1, P.dark); R(g, 14, 12, 2, 2, P.orange); R(g, 14, 13, 2, 1, '#c65625');
      // země
      R(g, 0, 19, 32, 1, '#146b3c'); R(g, 0, 20, 32, 2, '#2ea55b'); R(g, 0, 20, 32, 1, '#57d77f');
      for (let x = 2; x < 32; x += 6) R(g, x, 21, 2, 1, '#146b3c');
    },

    maze(g) {
      R(g, 0, 0, 32, 22, '#070b22');
      const W = (x, y, w, h) => { R(g, x, y, w, h, '#3857ff'); R(g, x, y, w, 1, '#7d96ff'); R(g, x, y + h - 1, w, 1, '#1a2b9e'); };
      W(1, 1, 30, 1); W(1, 20, 30, 1); W(1, 1, 1, 20); W(30, 1, 1, 20);
      W(4, 5, 8, 1); W(20, 5, 8, 1); W(4, 5, 1, 6); W(27, 5, 1, 6);
      W(8, 9, 4, 1); W(20, 9, 4, 1); W(11, 9, 1, 5); W(20, 9, 1, 5); W(11, 14, 10, 1);
      W(4, 15, 4, 1); W(24, 15, 4, 1);
      // tečky
      [[3, 3], [6, 3], [10, 3], [14, 3], [18, 3], [22, 3], [26, 3], [29, 3], [3, 9], [3, 12], [7, 12], [15, 7], [19, 12], [29, 9], [29, 12], [6, 18], [10, 18], [14, 18], [18, 18], [22, 18], [26, 18]].forEach(([x, y]) => R(g, x, y, 1, 1, P.cream));
      // power pellet
      R(g, 2, 16, 3, 3, P.yellow); R(g, 3, 17, 1, 1, P.cream);
      // Pac-Man
      R(g, 13, 7, 3, 1, P.yellow); R(g, 12, 8, 2, 1, P.yellow); R(g, 12, 9, 2, 1, P.yellow);
      R(g, 13, 10, 3, 1, P.yellow); R(g, 14, 6, 2, 1, P.yellow); R(g, 14, 11, 2, 1, P.yellow);
      R(g, 13, 8, 1, 1, P.dark); R(g, 15, 8, 2, 2, '#070b22');
      // duch
      R(g, 20, 8, 6, 5, P.coral); R(g, 21, 7, 4, 1, P.coral); R(g, 20, 13, 1, 1, P.coral);
      R(g, 22, 13, 1, 1, P.coral); R(g, 24, 13, 1, 1, P.coral); R(g, 25, 13, 1, 1, P.coral);
      R(g, 21, 9, 2, 2, P.cream); R(g, 23, 9, 2, 2, P.cream); R(g, 22, 10, 1, 1, P.blue); R(g, 24, 10, 1, 1, P.blue);
      // druhý duch
      R(g, 8, 16, 5, 3, P.cyan); R(g, 9, 15, 3, 1, P.cyan); R(g, 8, 19, 1, 1, P.cyan); R(g, 10, 19, 1, 1, P.cyan); R(g, 12, 19, 1, 1, P.cyan);
      R(g, 9, 17, 1, 1, P.cream); R(g, 11, 17, 1, 1, P.cream);
    },

    raycast(g) {
      R(g, 0, 0, 32, 22, '#1a0f2b');
      // strop
      for (let y = 0; y < 8; y++) R(g, 0, y, 32, 1, y % 2 ? '#1a0f2b' : '#211436');
      // podlaha
      for (let y = 15; y < 22; y++) R(g, 0, y, 32, 1, y % 2 ? '#2f1c36' : '#3b223d');
      // boční zdi v perspektivě
      for (let x = 0; x < 14; x++) {
        const t = x / 13;
        const top = Math.round(8 * t);
        const bot = Math.round(22 - 8 * t);
        for (let y = top; y < bot; y++) {
          const a = (Math.floor(x / 2) + Math.floor(y / 2)) % 2;
          R(g, x, y, 1, 1, a ? '#8a3049' : '#5c1f36');
          R(g, 31 - x, y, 1, 1, a ? '#742740' : '#4a172e');
        }
        R(g, x, top, 1, 1, '#ff9c6b'); R(g, 31 - x, top, 1, 1, '#e07a52');
      }
      // záře dveří
      R(g, 14, 8, 4, 7, P.gold); R(g, 15, 9, 2, 5, P.yellow); R(g, 15, 10, 2, 2, P.cream);
      R(g, 13, 8, 1, 7, '#ffb36b'); R(g, 18, 8, 1, 7, '#ffb36b');
      // mřížka
      R(g, 14, 5, 4, 1, '#ffcf9b'); R(g, 15, 6, 2, 1, '#ffcf9b');
      // zbraň
      R(g, 12, 20, 8, 2, '#24213a'); R(g, 14, 17, 4, 4, '#4b4868'); R(g, 15, 16, 2, 2, '#9d99c4'); R(g, 15, 15, 2, 1, '#d8d5f0');
      R(g, 15, 16, 1, 1, P.yellow);
      // HUD
      R(g, 2, 2, 8, 1, P.dark); R(g, 2, 2, 6, 1, P.coral); R(g, 2, 4, 6, 1, P.dark); R(g, 2, 4, 4, 1, P.yellow);
      R(g, 26, 2, 4, 1, P.cyan); R(g, 27, 3, 3, 1, P.cyan); R(g, 26, 19, 4, 1, P.gray);
    },

    platformer(g) {
      R(g, 0, 0, 32, 18, '#1b5fb8'); R(g, 0, 6, 32, 5, '#2d82d6'); R(g, 0, 11, 32, 7, '#69b9f2');
      stars(g, [[2, 2], [10, 3], [16, 1], [29, 2], [24, 4]], P.cream);
      // mraky
      R(g, 3, 7, 7, 2, '#d6f1ff'); R(g, 5, 6, 3, 1, '#f4fbff'); R(g, 21, 5, 5, 1, '#d6f1ff');
      // kopečky
      R(g, 0, 16, 8, 2, '#2b8a62'); R(g, 2, 15, 4, 1, '#2b8a62'); R(g, 22, 15, 8, 3, '#2b8a62'); R(g, 24, 14, 4, 1, '#2b8a62');
      // země
      R(g, 0, 18, 32, 4, P.brown); R(g, 0, 18, 32, 1, P.green); R(g, 0, 19, 32, 1, '#a45f3b');
      for (let x = 1; x < 32; x += 5) { R(g, x, 20, 2, 1, P.darkbrown); R(g, x + 3, 21, 2, 1, P.darkbrown); }
      for (let x = 3; x < 32; x += 9) R(g, x, 17, 1, 1, P.lime);
      // cihly
      R(g, 3, 13, 8, 3, '#d96a3d'); R(g, 3, 13, 8, 1, '#ffb06b');
      R(g, 5, 14, 1, 2, P.darkbrown); R(g, 8, 14, 1, 2, P.darkbrown); R(g, 4, 15, 8, 1, P.darkbrown);
      // otazník
      tile(g, 14, 8, 4, P.gold, P.yellow, '#b56f1d');
      R(g, 15, 9, 2, 1, P.darkbrown); R(g, 17, 10, 1, 1, P.darkbrown); R(g, 16, 11, 1, 1, P.darkbrown); R(g, 16, 12, 1, 1, '#7a4715');
      // cihly vpravo
      R(g, 22, 11, 6, 2, '#d96a3d'); R(g, 22, 11, 6, 1, '#ffb06b'); R(g, 24, 12, 1, 1, P.darkbrown); R(g, 27, 12, 1, 1, P.darkbrown);
      // trubka
      R(g, 26, 14, 5, 4, '#2ea55b'); R(g, 26, 14, 1, 4, '#7bf09a'); R(g, 30, 14, 1, 4, '#146b3c');
      R(g, 25, 13, 7, 2, '#47cb72'); R(g, 25, 13, 7, 1, '#a8ffc0'); R(g, 31, 13, 1, 2, '#146b3c');
      // mince
      R(g, 10, 9, 2, 3, P.yellow); R(g, 11, 9, 1, 3, '#fff6bf'); R(g, 19, 5, 1, 3, P.yellow); R(g, 20, 6, 1, 1, '#fff6bf');
      // hrdina
      R(g, 11, 14, 4, 1, P.coral); R(g, 12, 13, 3, 1, P.coral); R(g, 11, 15, 1, 1, P.red);
      R(g, 12, 15, 3, 2, '#ffc49a'); R(g, 11, 15, 1, 2, P.darkbrown); R(g, 14, 15, 1, 1, P.darkbrown); R(g, 15, 16, 1, 1, P.darkbrown);
      R(g, 12, 17, 3, 2, '#3d7bff'); R(g, 11, 17, 1, 2, P.coral); R(g, 15, 17, 1, 2, P.coral); R(g, 13, 17, 1, 1, P.yellow);
      R(g, 11, 19, 2, 1, P.darkbrown); R(g, 14, 19, 2, 1, P.darkbrown);
      // goomba
      R(g, 2, 16, 4, 2, '#b56a3a'); R(g, 3, 15, 2, 1, '#d68a55'); R(g, 2, 17, 1, 1, P.darkbrown); R(g, 5, 17, 1, 1, P.darkbrown);
      R(g, 3, 16, 1, 2, P.cream); R(g, 4, 16, 1, 2, P.cream); R(g, 3, 17, 1, 1, P.dark); R(g, 4, 17, 1, 1, P.dark);
    },

    dash(g) {
      R(g, 0, 0, 32, 22, '#150a2e');
      R(g, 0, 0, 32, 2, '#3a1260'); R(g, 0, 2, 32, 2, '#5c1a7d'); R(g, 0, 4, 32, 2, '#8a2490');
      for (let x = 1; x < 32; x += 5) R(g, x, 0, 1, 18, '#2a1450');
      for (let y = 6; y < 18; y += 4) R(g, 0, y, 32, 1, '#241040');
      stars(g, [[3, 4], [10, 3], [17, 5], [24, 3], [29, 6]], '#ffd0f0');
      // neonové slunce
      R(g, 25, 6, 3, 3, P.pink); R(g, 24, 7, 5, 1, P.pink); R(g, 26, 5, 1, 5, P.pink); R(g, 26, 7, 1, 1, P.yellow);
      // země
      R(g, 0, 18, 32, 4, '#0b0620'); R(g, 0, 18, 32, 1, P.pink); R(g, 0, 19, 32, 1, '#6a2090');
      for (let x = 1; x < 32; x += 4) R(g, x, 20, 2, 1, '#241040');
      // plošina
      tile(g, 22, 11, 4, '#35d6c4', '#b8fff8', '#0e6f78'); tile(g, 26, 11, 4, '#35d6c4', '#b8fff8', '#0e6f78');
      R(g, 22, 15, 8, 1, P.pink); R(g, 24, 16, 1, 2, '#6a2090'); R(g, 28, 16, 1, 2, '#6a2090');
      // hroty
      const spike = (x) => { R(g, x, 17, 4, 1, '#ff76c8'); R(g, x + 1, 16, 2, 1, '#ff76c8'); R(g, x + 1, 15, 2, 1, '#fff0fa'); R(g, x + 1, 17, 1, 1, '#b3308f'); };
      spike(12); spike(16); spike(11 - 4); spike(7 - 4);
      R(g, 3, 17, 4, 1, '#ff76c8'); R(g, 4, 16, 2, 1, '#ff76c8'); R(g, 4, 15, 2, 1, '#fff0fa');
      // kvádr
      R(g, 8, 8, 8, 8, P.dark); R(g, 9, 9, 6, 6, P.yellow); R(g, 9, 9, 6, 1, '#fff6bf'); R(g, 9, 14, 6, 1, '#d89a21');
      R(g, 10, 11, 2, 2, P.dark); R(g, 13, 11, 1, 2, P.dark); R(g, 11, 13, 2, 1, P.dark);
      // stopa
      stars(g, [[7, 10], [5, 10], [3, 9]], P.cyan); R(g, 6, 12, 1, 1, P.pink); R(g, 4, 12, 1, 1, P.pink);
      // jiskry
      stars(g, [[20, 14], [21, 8], [29, 16], [15, 6]], P.yellow);
    },

    pexeso(g) {
      R(g, 0, 0, 32, 22, '#120a2e');
      for (let y = 0; y < 22; y += 6) R(g, 0, y, 32, 1, '#1b1142');
      for (let x = 0; x < 32; x += 6) R(g, x, 0, 1, 22, '#1b1142');
      const back = (x, y) => {
        R(g, x, y, 6, 8, '#0b0820'); R(g, x + 1, y + 1, 4, 6, '#5b44d6');
        R(g, x + 1, y + 1, 4, 1, '#8b6cff');
        R(g, x + 2, y + 3, 2, 2, '#b9a6ff'); R(g, x + 3, y + 2, 1, 4, '#b9a6ff');
      };
      const face = (x, y) => { R(g, x, y, 6, 8, '#0b0820'); R(g, x + 1, y + 1, 4, 6, '#fff4d6'); R(g, x + 1, y + 6, 4, 1, '#d8c39a'); };
      back(1, 3); back(9, 3); back(17, 3); back(25, 3);
      face(1, 13); face(9, 13); face(17, 13); face(25, 13);
      // srdíčko
      spr(g, ['.a.a', 'abaa', 'aaaa', '.aa.', '..a.'], { a: '#ff4d6a', b: '#ffb3c0' }, 10, 14);
      // hvězdička
      spr(g, ['..a..', '.aba.', 'aaaaa', '.aaa.', 'a...a'], { a: '#ffd447', b: '#fff6bf' }, 18, 14);
      // kosočtverec
      spr(g, ['..a..', '.aba.', 'aaaaa', '.aaa.', '..a..'], { a: '#35d6c4', b: '#b8fff8' }, 26, 14);
      // prázdná otočená karta s otazníkem
      let x = 2, y = 14;
      R(g, 3, 14, 1, 1, P.pink); R(g, 4, 14, 2, 1, P.pink); R(g, 5, 15, 1, 1, P.pink); R(g, 4, 16, 1, 2, P.pink); R(g, 4, 18, 1, 1, P.pink);
      // jiskry
      stars(g, [[8, 1], [28, 1], [15, 2], [22, 12], [7, 11]], P.yellow);
    },

    merge(g) {
      R(g, 0, 0, 32, 22, '#1a1020');
      for (let y = 1; y < 22; y += 3) R(g, 0, y, 32, 1, '#221530');
      const cols = {
        2: ['#f4e9d3', '#fffaf0'], 4: ['#f1e0bd', '#fff3d6'], 8: ['#f6a85c', '#ffc98a'], 16: ['#f68a4c', '#ffb07a'],
        32: ['#f86a5a', '#ff9a86'], 64: ['#f04a44', '#ff7a70'], 128: ['#f2cf5b', '#ffe89a']
      };
      const xs = [5, 11, 17, 23], ys = [1, 6, 11, 16];
      const tileAt = (c, r, v) => {
        const x = xs[c], y = ys[r];
        if (!v) { R(g, x, y, 5, 5, '#150e2c'); R(g, x, y, 5, 1, '#1d1440'); return; }
        tile(g, x, y, 5, cols[v][0], cols[v][1], '#5a3a22');
      };
      const grid = [
        [2, 0, 0, 4],
        [8, 0, 2, 0],
        [16, 4, 0, 8],
        [32, 8, 16, 64]
      ];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) tileAt(c, r, grid[r][c]);
      // plovoucí dvojky nad deskou
      stars(g, [[2, 4], [30, 9], [3, 14], [29, 3]], P.yellow);
    },

    space(g) {
      R(g, 0, 0, 32, 22, '#050b1e');
      stars(g, [[1, 2], [7, 1], [15, 3], [22, 2], [29, 2], [3, 9], [12, 8], [26, 7], [18, 12], [30, 12], [6, 14], [24, 15]], '#fff4d6');
      const inv = ['.a.a.', 'aaaaa', 'a.a.a', '.a.a.'];
      const pal = (c) => ({ a: c });
      // flotila
      spr(g, inv, pal(P.pink), 3, 2); spr(g, inv, pal(P.pink), 13, 2); spr(g, inv, pal(P.pink), 23, 2);
      spr(g, inv, pal(P.yellow), 3, 7); spr(g, inv, pal(P.yellow), 13, 7); spr(g, inv, pal(P.yellow), 23, 7);
      spr(g, inv, pal(P.lime), 8, 12); spr(g, inv, pal(P.lime), 18, 12);
      // střela
      R(g, 15, 11, 1, 3, P.gold); R(g, 15, 10, 1, 2, P.yellow);
      // loď
      spr(g, ['...a...', '..aba..', 'aaaaaaa', 'a.aaa.a'], { a: '#35d6c4', b: '#fff4d6' }, 12, 16);
      R(g, 14, 20, 1, 2, P.yellow); R(g, 16, 20, 1, 2, P.yellow);
      R(g, 15, 20, 1, 1, P.orange);
      // bomba
      R(g, 26, 12, 1, 3, P.coral); R(g, 27, 10, 1, 2, P.coral);
    },

    pong(g) {
      R(g, 0, 0, 32, 22, '#06142e');
      R(g, 0, 0, 32, 1, '#35d6c4'); R(g, 0, 21, 32, 1, '#35d6c4');
      R(g, 0, 1, 32, 1, '#0a2148'); R(g, 0, 20, 32, 1, '#0a2148');
      // středová síť
      for (let y = 2; y < 20; y += 4) R(g, 15, y, 2, 2, '#7a6fb5');
      // pálky
      R(g, 2, 3, 3, 7, '#8f1f43'); R(g, 3, 3, 2, 7, P.coral); R(g, 3, 4, 1, 4, '#ffb3be');
      R(g, 27, 12, 3, 7, '#136f74'); R(g, 28, 12, 2, 7, P.cyan); R(g, 28, 13, 1, 4, '#b8fff8');
      // míček + stopa
      stars(g, [[8, 11], [6, 11], [4, 12]], '#7a6fb5');
      R(g, 13, 9, 3, 3, '#120f26'); R(g, 14, 10, 2, 2, P.yellow); R(g, 14, 10, 1, 1, '#fff6bf');
      // skóre v pozadí
      R(g, 7, 3, 2, 4, '#8f1f43'); R(g, 24, 3, 2, 4, '#136f74');
    },

    tictactoe(g) {
      R(g, 0, 0, 32, 22, '#150a2e');
      for (let y = 0; y < 22; y += 4) R(g, 0, y, 32, 1, '#1c1140');
      // mřížka
      R(g, 12, 0, 1, 22, '#5a4bb0'); R(g, 20, 0, 1, 22, '#5a4bb0');
      R(g, 5, 7, 22, 1, '#5a4bb0'); R(g, 5, 14, 22, 1, '#5a4bb0');
      R(g, 5, 0, 1, 22, '#3a2f7a'); R(g, 26, 0, 1, 22, '#3a2f7a');
      // X vlevo nahoře
      const xBlocks = (cx, cy, col) => { R(g, cx, cy, 2, 2, col); R(g, cx + 2, cy + 2, 2, 2, col); R(g, cx + 4, cy + 4, 2, 2, col); R(g, cx + 2, cy + 2, 2, 2, col); R(g, cx + 4, cy, 2, 2, col); R(g, cx, cy + 4, 2, 2, col); };
      xBlocks(6, 1, '#ff5d73'); R(g, 6, 1, 1, 1, '#ffb3be');
      xBlocks(21, 15, '#ff5d73'); R(g, 21, 15, 1, 1, '#ffb3be');
      // O uprostřed
      R(g, 15, 8, 2, 1, P.cyan); R(g, 14, 9, 1, 1, P.cyan); R(g, 17, 9, 1, 1, P.cyan);
      R(g, 13, 10, 1, 3, P.cyan); R(g, 18, 10, 1, 3, P.cyan);
      R(g, 14, 13, 1, 1, P.cyan); R(g, 17, 13, 1, 1, P.cyan); R(g, 15, 14, 2, 1, P.cyan);
      R(g, 13, 10, 1, 1, '#b8fff8'); R(g, 15, 8, 1, 1, '#b8fff8');
      // zvýraznění vítězné diagonály
      stars(g, [[12, 13], [13, 14], [19, 8], [20, 9], [8, 10], [10, 6]], P.yellow);
    },

    reaction(g) {
      R(g, 0, 0, 32, 22, '#0e1b10');
      R(g, 0, 0, 32, 15, '#43101f');
      for (let x = 0; x < 32; x += 4) R(g, x, 0, 2, 1, '#5c1629');
      // blesk
      R(g, 17, 1, 2, 3, P.yellow); R(g, 16, 3, 2, 3, P.yellow); R(g, 15, 5, 2, 3, P.yellow);
      R(g, 14, 7, 3, 2, P.yellow); R(g, 16, 2, 1, 2, '#fff6bf'); R(g, 15, 4, 1, 2, '#fff6bf');
      R(g, 19, 1, 1, 2, P.gold); R(g, 18, 4, 1, 2, P.gold);
      // jiskry
      stars(g, [[5, 3], [8, 8], [26, 4], [24, 9], [3, 10], [29, 10]], P.pink);
      // tlačítka hráčů
      R(g, 0, 15, 32, 7, '#0e1b10');
      R(g, 3, 17, 11, 4, '#0b0820'); R(g, 4, 16, 9, 4, P.coral); R(g, 4, 16, 9, 1, P.pink); R(g, 4, 19, 9, 1, '#8f1f43');
      R(g, 18, 17, 11, 4, '#0b0820'); R(g, 19, 16, 9, 4, P.cyan); R(g, 19, 16, 9, 1, '#b8fff8'); R(g, 19, 19, 9, 1, '#136f74');
      // startovní pruh
      R(g, 14, 15, 4, 1, '#ffd447');
    }
  };

  function drawArt(canvas) {
    const type = canvas.dataset.art;
    const fn = scenes[type];
    if (!fn) return;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 32, 22);
    fn(g);
  }

  function renderAll(root) {
    (root || document).querySelectorAll('canvas[data-art]').forEach(drawArt);
  }

  function create(type, className) {
    const { c, g } = canvasFor(type);
    c.className = 'pixel-art ' + (className || '');
    c.setAttribute('aria-hidden', 'true');
    const fn = scenes[type];
    if (fn) fn(g);
    return c;
  }

  window.PixelArt = { renderAll, create, draw: drawArt, scenes };
})();

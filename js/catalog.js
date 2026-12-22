/* Katalog her – jediné místo, kde se mění názvy, barvy a texty na kartách.
   players: 1 = pro jednoho, 2 = pro dva hráče na jednom telefonu. */
window.ARKADA_CATALOG = [
  {
    id: 'snake', players: 1, num: '01', title: 'HAD', sub: 'SNAKE', art: 'snake',
    tagline: 'Sněz jablko. Rost. Nezakopni sám o sebe.',
    color: '#8be05a', cardInk: '#102a1c', theme: '#071b17', accent: '#8be05a',
    intro: 'Přejeď prstem po obrazovce nebo použij šipky. Had se sám plazí, ty jen měníš směr. Zlaté jablko platí třikrát víc!',
    controls: 'TAHY PRSTEM / ŠIPKY'
  },
  {
    id: 'blocks', players: 1, num: '02', title: 'BLOKY', sub: 'BLOKOVÝ PÁD', art: 'blocks',
    tagline: 'Skládej řady, dokud ti nespadne kostka.',
    color: '#ff5d73', cardInk: '#2c0c1a', theme: '#100d26', accent: '#ff5d73',
    intro: 'Otáčej padající kostky, posouvej je do stran a zaplň celou řadu. Čtyři řady naráz = TETRIS a pořádná porce bodů.',
    controls: 'TLAČÍTKA DOLE / KLÁVESNICE'
  },
  {
    id: 'flappy', players: 1, num: '03', title: 'PTÁČEK', sub: 'FLAPPY LET', art: 'bird',
    tagline: 'Jedno klepnutí. Žádné brzdy. Letí se dál.',
    color: '#ffd447', cardInk: '#2a1d05', theme: '#124b73', accent: '#ffd447',
    intro: 'Klepni kamkoli na obrazovku a ptáček mávne křídly. Proleť mezerou mezi trubkami. Každá další je o kousek rychlejší.',
    controls: 'KLEPNI KAMKOLI / MEZERNÍK'
  },
  {
    id: 'maze', players: 1, num: '04', title: 'BLUDIŠTĚ', sub: 'PAC-MAZE', art: 'maze',
    tagline: 'Sněz tečky. Vyhni se duchům. Nebo je sežer.',
    color: '#8b6cff', cardInk: '#150d3b', theme: '#070b22', accent: '#8b6cff',
    intro: 'Projdi bludiště a sněz všechny tečky. Velká tečka na chvíli změní duchy na kořist. Chyť energii a ber scalpy!',
    controls: 'ŠIPKY / TAHY PRSTEM'
  },
  {
    id: 'raycast', players: 1, num: '05', title: 'TEMNÝ HRAD', sub: 'RAYCAST', art: 'raycast',
    tagline: 'Stará škola 3D. Najdi východ z hradu.',
    color: '#ff9640', cardInk: '#2d1404', theme: '#12091a', accent: '#ff9640',
    intro: 'Otáčej se vlevo a vpravo, jdi vpřed a střílej démony. Najdi svítící portál na konci každého patra. Hlídej si zdraví i munici.',
    controls: 'PÁČKA / TÁHNI VLEVO VPRAVO'
  },
  {
    id: 'platformer', players: 1, num: '06', title: 'SKOKAN', sub: 'PIXEL PLATFORMER', art: 'platformer',
    tagline: 'Skákej, sbírej mince a doběhni k vlajce.',
    color: '#35d6c4', cardInk: '#062b2c', theme: '#1b5fb8', accent: '#35d6c4',
    intro: 'Běž doprava, skákej po platformách a dupni na hlavu každému protivníkovi. Cestou sbírej mince, na konci na tebe čeká vlajka.',
    controls: 'TLAČÍTKA DOLE / ŠIPKY'
  },
  {
    id: 'dash', players: 1, num: '07', title: 'KVÁDR', sub: 'RHYTHM DASH', art: 'dash',
    tagline: 'Jeden skok. Osm set ranec. Tempo pořád roste.',
    color: '#ff76c8', cardInk: '#340a2a', theme: '#150a2e', accent: '#ff76c8',
    intro: 'Kvádr se řítí sám a ty jen skáčeš. Klepni, přeskoč hroty a přistaň na plošině. Čím dál dojdeš, tím rychleji to jede. Kolize = restart z prvního metru.',
    controls: 'KLEPNI KAMKOLI / MEZERNÍK'
  },
  {
    id: 'pexeso', players: 1, num: '08', title: 'PEXESO', sub: 'PÁROVÁNÍ', art: 'pexeso',
    tagline: 'Otáčej kartičky a najdi všech osm párů.',
    color: '#8b6cff', cardInk: '#150d3b', theme: '#120a2e', accent: '#b9a6ff',
    intro: 'Klepni na kartičku a otoč ji. Když najdeš stejný obrázek, pár zůstane odemčený. Bez chyby v řadě = větší combo a víc bodů!',
    controls: 'KLEPNI NA KARTIČKU'
  },
  {
    id: 'merge', players: 1, num: '09', title: 'DVOJKY', sub: '2048', art: 'merge',
    tagline: 'Spojuj stejná čísla, dokud nevznikne 2048.',
    color: '#ff9640', cardInk: '#2d1404', theme: '#1a1020', accent: '#ffb347',
    intro: 'Přejeď prstem nebo použij šipky. Všechny kostky se posunou jedním směrem a stejná čísla se sečtou. Cílem je kostka 2048 – a pak klidně dál!',
    controls: 'TAHY PRSTEM / ŠIPKY / TLAČÍTKA'
  },
  {
    id: 'space', players: 1, num: '10', title: 'VESMÍR', sub: 'INVADERS', art: 'space',
    tagline: 'Sestřeluj mimozemšťany, dokud nedojdou řady.',
    color: '#8be05a', cardInk: '#102a1c', theme: '#050b1e', accent: '#8be05a',
    intro: 'Posouvej lodí do stran a pal z děla. Mimoňové se každým průletem přiblíží a shazují bomby. Tři zásahy a loď je na šrot.',
    controls: 'TLAČÍTKA DOLE / ŠIPKY A MEZERNÍK'
  },
  {
    id: 'pong', players: 2, num: '11', title: 'PONG', sub: 'ODRAZOVÝ DUEL', art: 'pong',
    tagline: 'Dva pálky, jeden míček. Kdo dřív dá sedm?',
    color: '#35d6c4', cardInk: '#062b2c', theme: '#06142e', accent: '#35d6c4',
    intro: 'Hráč 1 vlevo (červená pálka), hráč 2 vpravo (tyrkysová). Každý drží svoje dvě tlačítka a odráží míček. Kdo první nasbírá sedm bodů, vyhrává.',
    controls: 'HRÁČ 1: LEVÁ TLAČÍTKA / W A S · HRÁČ 2: PRAVÁ TLAČÍTKA / ŠIPKY'
  },
  {
    id: 'tictactoe', players: 2, num: '12', title: 'PIŠKVORKY', sub: '3×3', art: 'tictactoe',
    tagline: 'Tři znaky v řadě. Střídejte se po tahu.',
    color: '#ff5d73', cardInk: '#2c0c1a', theme: '#150a2e', accent: '#ff5d73',
    intro: 'Hráč 1 kreslí křížky, hráč 2 kolečka. Střídejte se a klepnutím obsazujte volná políčka. Kdo první spojí tři svoje znaky v řadě, vodorovně, svisle nebo šikmo, vyhrává!',
    controls: 'KLEPNI NA VOLNÉ POLÍČKO'
  },
  {
    id: 'reaction', players: 2, num: '13', title: 'REAKCE', sub: 'SOUBOJ PALCŮ', art: 'reaction',
    tagline: 'Zelená = padej na tlačítko. Předčasný start se trestá.',
    color: '#ffd447', cardInk: '#2a1d05', theme: '#0e1b10', accent: '#ffd447',
    intro: 'Obrazovka se rozsvítí červeně, pak se po náhodné chvíli změní na zelenou. Kdo z dvojice dřív zmáčkne svoje velké tlačítko, bere bod. Kdo pádí před zelenou, bod dostává soupeř. Hraje se na pět bodů.',
    controls: 'HRÁČ 1: LEVÉ TLAČÍTKO / A · HRÁČ 2: PRAVÉ TLAČÍTKO / L'
  }
];

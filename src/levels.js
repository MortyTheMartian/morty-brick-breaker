// The 10 brick pictures. Each grid is an array of equal-length strings,
// '.' means empty, every other character is looked up in the level's legend.
// hp: 1 = normal, 2–3 = tough, Infinity = steel (unbreakable).
// cellW (optional) is the brick width in pixels; brick height is always 24 px.
// Narrower bricks are used for pictures that need rounder proportions.

export const MAX_COLS = 24;
export const MAX_ROWS = 14;

const STEEL = { color: '#8a94a6', hp: Infinity };

// Replaces 'X' cells with rainbow colors based on the column.
function rainbow(rows, chars) {
  const cols = rows[0].length;
  return rows.map((row) =>
    row.replace(/X/g, (_, c) => chars[Math.min(chars.length - 1, Math.floor((c / cols) * chars.length))])
  );
}

const RAINBOW = ['#ff3b3b', '#ff8c1a', '#ffd60a', '#34c759', '#2ec4b6', '#3a86ff', '#5e60ce', '#c77dff'];

function rainbowLegend(chars, hp) {
  const legend = {};
  [...chars].forEach((ch, i) => { legend[ch] = { color: RAINBOW[i], hp }; });
  return legend;
}

export const LEVELS = [
  {
    name: 'Bali Island',
    cellW: 28,
    grid: [
      '.......GGGGGGG..........',
      '...GGGGGGGGGGGGG........',
      '.SGGGDDDDDDDDGGGGG......',
      '..SGGGDDDDDDGGGDBDGMGG..',
      '...SGGGGGGGGGGGGGGMMMGGG',
      '....SSSGGGGGGGGGGGDDDGG.',
      '.......SSGGGGGGGGGGGG...',
      '.........SSSGGGGGGGG....',
      '............SGGGGG......',
      '.............SGGS.......',
      '.............GS....GGG..',
      '............SGGGS...GG..',
      '.............SSS........',
    ],
    legend: {
      G: { color: '#3fae4a', hp: 1 }, // land
      D: { color: '#1f7a35', hp: 1 }, // forest / highlands
      M: { color: '#7a5230', hp: 1 }, // Mount Agung
      B: { color: '#3a8fd6', hp: 1 }, // Lake Batur
      S: { color: '#e8d08a', hp: 1 }, // sandy coast
    },
  },
  {
    name: 'The Three Mahjong Dragons',
    cellW: 32,
    grid: [
      'IIIIIIIEIIIIIIIEIIIIIIIE',
      'IBBBBBIEIGIIIGIEIIIRIIIE',
      'IBIIIBIEIIGIGIIEIIIRIIIE',
      'IBIIIBIEIGGIGGIEIRRRRRIE',
      'IBIIIBIEIGGGGGIEIRIRIRIE',
      'IBIIIBIEIGGIGGIEIRIRIRIE',
      'IBIIIBIEIIGIGIIEIRIRIRIE',
      'IBIIIBIEIGGIGGIEIRRRRRIE',
      'IBIIIBIEIGIIGIIEIIIRIIIE',
      'IBIIIBIEIGGIGGIEIIIRIIIE',
      'IBIIIBIEIIGIGIIEIIIRIIIE',
      'IBBBBBIEIGGIIGIEIIIRIIIE',
      'IIIIIIIEIIIIIIIEIIIIIIIE',
      'EEEEEEEEEEEEEEEEEEEEEEEE',
    ],
    legend: {
      I: { color: '#f4ecd6', hp: 1 }, // ivory tile face
      E: { color: '#c9b78f', hp: 1 }, // darker tile edge
      B: { color: '#2f6fd6', hp: 1 }, // White Dragon frame
      G: { color: '#1f9a4a', hp: 1 }, // Green Dragon
      R: { color: '#d62828', hp: 1 }, // Red Dragon
    },
  },
  {
    name: 'Panda',
    cellW: 30,
    grid: [
      '..KKK......KKK....BL',
      '.KKKKK....KKKKK...BL',
      '.KKKKWWWWWWKKKK...B.',
      '.KKWWWWWWWWWWKK...N.',
      '..WWWWWWWWWWWW....B.',
      '..WWWWWWWWWWWW...LB.',
      '..WWWKKWWKKWWW...LB.',
      '..WWKWKWWKWKWW....N.',
      '..WKKKKWWKKKKW....B.',
      '..WKKKWWWWKKKW....BL',
      '..WPWWQQQQWWPW....BL',
      '..WWWWWQQWWWWW....N.',
      '...WWWKWWKWWW.....B.',
      '.....WWWWWW.......B.',
    ],
    legend: {
      W: { color: '#f5f5f2', hp: 1 }, // face
      K: { color: '#2a2a33', hp: 1 }, // ears and eye patches
      Q: { color: '#1a1a20', hp: 2 }, // nose (tough)
      P: { color: '#f2a5b8', hp: 1 }, // cheeks
      B: { color: '#6cc04a', hp: 1 }, // bamboo stalk
      N: { color: '#3f8a2a', hp: 1 }, // bamboo node
      L: { color: '#93d96b', hp: 1 }, // bamboo leaf
    },
  },
  {
    name: 'Bonfire',
    cellW: 30,
    grid: [
      '......Y.....O.....',
      '...O.....R........',
      '........RR....Y...',
      '........ROR.......',
      '....R..ROOR.......',
      '....R.ROOOOR.R....',
      '....RROOYYOORR....',
      '...RROOYYYYOORR...',
      '...ROOYYYYYYOOR...',
      '...ROYYYYYYYYOR...',
      '....ROYYYYYYOR....',
      '..TBBBOYYYYOBBBT..',
      '.....XXXXXXXX.....',
      '.TBBBB......BBBBT.',
    ],
    legend: {
      R: { color: '#b3191f', hp: 1 }, // outer flame
      O: { color: '#ff7a1a', hp: 1 }, // middle flame
      Y: { color: '#ffd23f', hp: 1 }, // flame core and sparks
      B: { color: '#7a4a26', hp: 1 }, // logs
      X: { color: '#6a3d1f', hp: 2 }, // where the logs cross (tough)
      T: { color: '#d9a066', hp: 1 }, // cut log ends
    },
  },
  {
    name: 'Running Shoe',
    cellW: 34,
    grid: [
      '..UUUU..................',
      '.UUkkkUT................',
      '.UUkkkUTL...............',
      '.UUUUUUULTL.............',
      'UUUUUUUUUULTL...........',
      'UAAUUUUUUUUULTL.........',
      'UUUAAUUUUUUUUULTLUUU....',
      'UUUUUAAAUUUUUUAAUUUUUU..',
      'UUUUUUUUAAAAAAUUUUUUUUU.',
      'WWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWW.',
      '.KKKKKKKKKKKKKKKKKKKKKK.',
    ],
    legend: {
      U: { color: '#2f6fe0', hp: 1 }, // upper
      k: { color: '#14213d', hp: 1 }, // inside of the collar
      T: { color: '#8fb8ff', hp: 1 }, // tongue
      L: { color: '#ffffff', hp: 1 }, // laces
      A: { color: '#ff8a1f', hp: 1 }, // accent stripe
      W: { color: '#eef0f3', hp: 1 }, // midsole
      K: { color: '#30343c', hp: 2 }, // outsole (tough)
    },
  },
  {
    name: 'Sunset on the Ocean',
    grid: [
      'VVVVVVVVVVVVVVVVVVVVVVVV',
      'PPPPPPPPPPPQQPPPPPPPPPPP',
      'MMMMMMMMMMQSSQMMMMMMMMMM',
      'KKKKKKKKKQSSSSQKKKKKKKKK',
      'NNNNNNNNQSSSSSSQNNNNNNNN',
      'CCCCCCCCQSSSSSSQCCCCCCCC',
      'OOOOXOOOQSSSSSSQOOOOOOOO',
      'BBBXXXBBBRRRRRRBBBBBBBBB',
      'DDDDDDDDDDRRDRDDDDDDwDDD',
      'BBBwBBBBBBBRRBBBBBBBBBBB',
      'DDDDDDDDDDRDDRDDDDDwDDDD',
      'BBBBBBwBBBBBRBBBBBBBBBBB',
    ],
    legend: {
      V: { color: '#3b1f6b', hp: 1 }, // sky, top (purple)
      P: { color: '#6a2c8f', hp: 1 },
      M: { color: '#a8327f', hp: 1 },
      K: { color: '#de4f7f', hp: 1 }, // pink
      N: { color: '#f2666a', hp: 1 },
      C: { color: '#ff7d4a', hp: 1 },
      O: { color: '#ff9a3c', hp: 1 }, // sky at the horizon (orange)
      Q: { color: '#ffc23d', hp: 1 }, // sun rim
      S: { color: '#fff07a', hp: 2 }, // sun (tough)
      B: { color: '#1d3b6e', hp: 1 }, // water
      D: { color: '#142a52', hp: 1 }, // darker water
      w: { color: '#3a64a8', hp: 1 }, // wave highlight
      R: { color: '#ffd98a', hp: 1 }, // sun reflection
      X: STEEL,                       // little steel boat
    },
  },
  {
    name: 'Werder Bremen Tribute',
    cellW: 22,
    grid: [
      '.........ww.........',
      '........wwww........',
      '......wwGGGGww......',
      '.....wGGGGGGGGw.....',
      '...wwGGGGGGGGGGww...',
      '..wGHHGGGHHGGGHHGw..',
      'XwGGHHGGHHHHGGHHGGwX',
      'XwGGGHHGHHHHGHHGGGwX',
      '..wGGHHHHGGHHHHGGw..',
      '...wwGHHGGGGHHGww...',
      '.....wGGGGGGGGw.....',
      '......wwGGGGww......',
      '........wwww........',
      '.........ww.........',
    ],
    legend: {
      w: { color: '#f4f6f4', hp: 1 }, // white border
      G: { color: '#1d9a4b', hp: 1 }, // green diamond
      H: { color: '#ffffff', hp: 2 }, // the "W" (tough)
      X: STEEL,                       // steel tips
    },
  },
  {
    name: 'Steaming Coffee',
    cellW: 28,
    grid: [
      '........s........',
      '.....s...s.s.....',
      '....S....S..S....',
      '....S...S...S....',
      '.....S..S..S.....',
      '...CBBBBBBBBBC...',
      '...CCCCCCCCCCCCCC',
      '...CCCCCCCCCCC..C',
      '...AAAAAAAAAAA..C',
      '...CCCCCCCCCCCCCC',
      '....CCCCCCCCC....',
      '.....CCCCCCC.....',
      'XDDDDDDDDDDDDDDDX',
      '...DDDDDDDDDDD...',
    ],
    legend: {
      s: { color: '#aeb6c2', hp: 1 }, // fading steam
      S: { color: '#d8dee6', hp: 1 }, // steam
      C: { color: '#f6f1e7', hp: 1 }, // cup
      B: { color: '#5a3420', hp: 1 }, // coffee
      A: { color: '#c0392b', hp: 2 }, // cup stripe (tough)
      D: { color: '#9fb3c8', hp: 2 }, // saucer (tough)
      X: STEEL,                       // steel saucer rims
    },
  },
  {
    name: 'Hari Lari "a"',
    cellW: 22,
    grid: [
      '.DD..OOOOO...',
      '.DD.OOOOOOO..',
      '........OOOO.',
      '....OOO...OO.',
      '..OOOOOOO..OO',
      '.OOOOOOOOO.OO',
      '.OO.....OO.OO',
      'OO...DD..O.OO',
      'OO..DDD....OO',
      'OO..DDD...OOO',
      'OOO......OOOO',
      '.OOO....OOOOO',
      '..OOOOOOOOOOO',
      '....OOOO...OO',
    ],
    legend: {
      O: { color: '#c43d12', hp: 2 }, // Hari Lari orange (tough)
      D: { color: '#c43d12', hp: 3 }, // the two dots (3 hits)
    },
  },
  {
    name: 'Hello World',
    grid: [
      ...rainbow([
        '.X..X.XXXX.X...X....XX..',
        '.X..X.X....X...X...X..X.',
        '.XXXX.XXX..X...X...X..X.',
        '.X..X.X....X...X...X..X.',
        '.X..X.X....X...X...X..X.',
        '.X..X.XXXX.XXX.XXX..XX..',
      ], 'abcdefgh'),
      '........................',
      ...rainbow([
        'X...X..XX..XXX..X...XXX.',
        'X...X.X..X.X..X.X...X..X',
        'X...X.X..X.XXX..X...X..X',
        'X.X.X.X..X.X.X..X...X..X',
        'XX.XX.X..X.X..X.X...X..X',
        'X...X..XX..X..X.XXX.XXX.',
      ], 'ABCDEFGH'),
    ],
    legend: {
      ...rainbowLegend('abcdefgh', 2), // HELLO: 2 hits
      ...rainbowLegend('ABCDEFGH', 3), // WORLD: 3 hits
    },
  },
];

// Dev check: warns about unequal rows, unknown characters, or oversized grids.
export function validateLevels(levels = LEVELS) {
  let ok = true;
  levels.forEach((lvl, i) => {
    const tag = `Level ${i + 1} (${lvl.name})`;
    const width = lvl.grid[0].length;
    if (lvl.grid.length > MAX_ROWS) { console.warn(`${tag}: ${lvl.grid.length} rows (max ${MAX_ROWS})`); ok = false; }
    if (width > MAX_COLS) { console.warn(`${tag}: ${width} columns (max ${MAX_COLS})`); ok = false; }
    lvl.grid.forEach((row, r) => {
      if (row.length !== width) {
        console.warn(`${tag}: row ${r} has length ${row.length}, expected ${width}: "${row}"`);
        ok = false;
      }
      for (const ch of row) {
        if (ch !== '.' && !lvl.legend[ch]) {
          console.warn(`${tag}: row ${r} uses '${ch}', which is missing from the legend`);
          ok = false;
        }
      }
    });
  });
  return ok;
}

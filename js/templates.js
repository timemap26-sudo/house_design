import { newLevel, addRect, planarize, computeRooms, nearestWall, removeWall, roomAt, wallSides, uid } from './model.js';
import { ITEMS, OPENINGS } from './catalog.js';

export function makeOpening(type, wall, d, extra = {}) {
  const o = OPENINGS[type];
  return { id: uid('o'), type, wall, d, w: o.w, h: o.h, sill: o.sill, fx: false, fy: false, ...extra };
}
export function makeItem(type, x, y, r = 0, extra = {}) {
  const p = ITEMS[type];
  return { id: uid('i'), type, x, y, r, w: p.w, d: p.d, h: p.h, z: p.z, c: p.c, ...extra };
}

function build(name, { rooms, open = [], low = [], doors = [], items = [], outer = 18 }) {
  const L = newLevel(name);
  for (const [x, y, w, d] of rooms) { addRect(L, x, y, w, d); planarize(L); }
  for (const [x, y] of open) { removeWall(L, nearestWall(L, { x, y }).w.id); }
  planarize(L);
  let R = computeRooms(L, true);
  for (const [x, y, w, d, name, floor, paint] of rooms) {
    const r = roomAt(R, { x: x + w / 2 + 7, y: y + d / 2 + 7 });
    if (r && name) Object.assign(r.meta, { name, floor, paint: paint || r.meta.paint });
  }
  for (const w of L.walls) if (wallSides(L, w, R).includes(undefined)) w.t = outer;
  for (const [x, y] of low) { const w = nearestWall(L, { x, y }).w; w.h = 110; w.t = 12; }
  for (const [type, x, y, extra] of doors) {
    const n = nearestWall(L, { x, y });
    L.openings.push(makeOpening(type, n.w.id, n.at, extra));
  }
  L.items = items.map(a => makeItem(...a));
  // 門往指定點的方向開；未指定時維持預設
  for (const o of L.openings) if (o.into) {
    const w = L.walls.find(w => w.id === o.wall), a = L.nodes[w.a], b = L.nodes[w.b];
    o.fy = (b.x - a.x) * (o.into[1] - a.y) - (b.y - a.y) * (o.into[0] - a.x) < 0; delete o.into;
  }
  return L;
}

const doc = (name, levels) => ({ v: 1, id: uid('p'), name, levels, cur: 0 });

export const TEMPLATES = [
  { id: 'two', name: '兩房兩廳', note: '約 27 坪，含陽台與更衣室', make: () => doc('兩房兩廳', [build('1 樓', {
    rooms: [[0, 0, 280, 330, '廚房', 'grey', '#dfe3e2'], [280, 0, 280, 330], [0, 330, 560, 490, '客餐廳', 'oak', '#f4f1ea'], [560, 0, 500, 290, '臥室', 'ash', '#b9d3dc'],
      [560, 290, 240, 170, '浴室', 'mosaic', '#ffffff'], [800, 290, 260, 170, '更衣室', 'walnut', '#e8d9c3'], [560, 460, 500, 360, '主臥室', 'walnut', '#e8d9c3'], [0, 820, 560, 150, '陽台', 'deck', '#ffffff']],
    open: [[420, 330]], low: [[0, 900], [280, 970], [560, 900]],
    doors: [['entry', 0, 450, { into: [100, 450] }], ['pass', 280, 230], ['door', 560, 235, { into: [700, 235] }], ['door', 560, 400, { into: [700, 400] }], ['door', 560, 515, { into: [700, 515] }], ['pass', 930, 460, { w: 90 }],
      ['slide', 280, 820, { w: 240 }], ['window', 425, 0, { w: 150 }], ['window', 141, 0, { w: 90, sill: 100, h: 50 }], ['window', 720, 0, { w: 150 }], ['window', 1060, 200, { w: 90 }], ['tall', 790, 820, { w: 200 }], ['high', 1060, 410], ['window', 0, 240, { w: 80, h: 90, sill: 110 }]],
    items: [['stove', 49, 39], ['sink', 144, 39, 0, { w: 110 }], ['fridge', 236, 45, 0, { w: 74 }], ['hood', 49, 33], ['counter', 39, 160, 270, { w: 170 }], ['ceil', 140, 190],
      ['dine4', 425, 160], ['pend', 425, 160], ['rug', 372, 680, 90], ['sofa3', 508, 680, 90], ['coffee', 380, 680, 90], ['tv', 30, 670, 270], ['cabinet', 200, 356], ['art', 552, 680, 90, { w: 120, h: 70 }],
      ['armchair', 330, 480, 20], ['flamp', 420, 452], ['ceil', 280, 600], ['plantL', 52, 772], ['curtain', 280, 803, 180, { w: 270 }],
      ['desk', 720, 44], ['ochair', 712, 104, 190], ['bedS', 950, 64, 90], ['shelf', 800, 268, 180], ['wardrobe', 960, 254, 180, { w: 180 }], ['rugR', 830, 160, 0, { w: 130, d: 130, c: '#d9a441' }], ['ceil', 810, 145],
      ['basin', 608, 321, 0, { w: 72 }], ['toilet', 690, 331], ['tub', 756, 375, 90, { w: 150 }], ['ceil', 680, 375, 0, { w: 36, d: 36 }],
      ['wardrobe', 925, 326, 0, { w: 236 }], ['ceil', 930, 420, 0, { w: 36, d: 36 }],
      ['bedQ', 948, 650, 90], ['night', 1031, 540, 90], ['night', 1031, 758, 90], ['tlamp', 1031, 540], ['tlamp', 1031, 758], ['vanity', 589, 680, 270], ['stool', 640, 680, 0, { h: 45, c: '#c96f4a' }], ['rug', 850, 650, 90, { w: 220, d: 150, c: '#a9a49b' }], ['ceil', 800, 640], ['curtain', 790, 803, 180, { w: 230 }], ['plantS', 600, 788, 0, { h: 80, w: 40, d: 40 }],
      ['patio', 400, 900], ['washer', 44, 862], ['plantS', 520, 860], ['plantS', 120, 930], ['plantS', 165, 938, 0, { w: 26, d: 26, h: 36 }]],
  })]) },
  { id: 'studio', name: '獨立套房', note: '約 9 坪，一室一衛', make: () => doc('獨立套房', [build('1 樓', {
    rooms: [[0, 0, 680, 460, '套房', 'oak', '#f4f1ea'], [0, 0, 210, 180, '浴室', 'mosaic', '#ffffff']],
    doors: [['entry', 0, 250, { into: [100, 250] }], ['door', 165, 180, { w: 75, into: [165, 100] }], ['tall', 680, 230, { w: 240 }], ['high', 0, 90], ['window', 330, 0, { w: 80, h: 60, sill: 110 }]],
    items: [['basin', 50, 32, 0, { w: 70, d: 46 }], ['toilet', 122, 44], ['shower', 52, 126, 0, { w: 85, d: 90 }], ['ceil', 105, 90, 0, { w: 34, d: 34 }],
      ['fridge', 253, 45, 0, { w: 66 }], ['sink', 336, 39, 0, { w: 100 }], ['stove', 420, 39, 0, { w: 68 }], ['wallcab', 253, 27, 0, { w: 66, z: 190, h: 60 }], ['hood', 420, 33, 0, { w: 68 }],
      ['bedQ', 580, 346, 180, { r: 180 }], ['night', 474, 432, 180], ['tlamp', 474, 432], ['wardrobe', 90, 421, 180, { w: 150 }], ['sofa2', 290, 407, 180], ['rugR', 290, 280, 0, { w: 170, d: 170 }], ['coffeeR', 290, 290, 0, { w: 70, d: 70 }],
      ['desk', 590, 44, 0, { w: 130 }], ['ochair', 590, 105, 175], ['plantL', 640, 160, 0, { w: 55, d: 55, h: 140 }], ['pend', 290, 285], ['ceil', 520, 210], ['art', 290, 448, 180], ['curtain', 662, 230, 90, { w: 270 }]],
  })]) },
  { id: 'town', name: '兩層透天', note: '兩個樓層，含樓梯、前院與車位', make: () => doc('兩層透天', [build('1 樓', {
    rooms: [[0, 0, 600, 640, '餐廚', 'tile', '#f4f1ea'], [0, 640, 600, 460, '客廳', 'oak', '#e8d9c3'], [0, 440, 210, 200, '浴室', 'mosaic', '#ffffff'], [0, 1100, 600, 520, '前院', 'grass', '#ffffff']],
    low: [[0, 1400], [600, 1400], [300, 1620]],
    doors: [['entry', 470, 1100, { into: [470, 1000] }], ['tall', 200, 1100], ['pass', 345, 640, { w: 150 }], ['door', 210, 540, { w: 75, into: [100, 540] }], ['window', 250, 0, { w: 200, sill: 105, h: 100 }], ['window', 0, 260], ['high', 0, 600], ['window', 600, 160], ['window', 0, 860, { w: 160 }], ['pass', 150, 1620, { w: 260, h: 110 }]],
    items: [['fridge', 52, 48], ['counter', 152, 39], ['sink', 272, 39], ['stove', 372, 39], ['hood', 372, 33], ['cabinet', 500, 35, 0, { w: 150 }], ['island', 230, 180, 0, { w: 170, d: 80 }], ['stool', 190, 245], ['stool', 270, 245],
      ['dine6', 260, 350, 0, { w: 180 }], ['pend', 260, 350], ['pend', 230, 180, 0, { w: 34, d: 34 }], ['stairs', 543, 466, 180], ['ceil', 430, 200],
      ['basin', 60, 471, 0], ['toilet', 48, 582, 270], ['shower', 160, 490, 90, { w: 84, d: 80 }], ['ceil', 110, 540, 0, { w: 34, d: 34 }],
      ['sofaL', 145, 740, 0, { w: 260, d: 165 }], ['rug', 190, 880], ['coffee', 160, 880], ['tv', 200, 1068, 180], ['armchair', 350, 850, 80], ['ceil', 300, 870], ['shelf', 574, 790, 90], ['shelf', 574, 880, 90], ['plantL', 545, 690], ['flamp', 300, 676],
      ['car', 150, 1370], ['tree', 460, 1470], ['bush', 330, 1580], ['bush', 545, 1580], ['patio', 440, 1240]],
  }), build('2 樓', {
    rooms: [[0, 0, 600, 290, '臥室', 'ash', '#b9d3dc'], [0, 290, 400, 250, '書房', 'oak', '#cfd9b8'], [0, 540, 400, 200, '浴室', 'mosaic', '#ffffff'], [400, 290, 200, 450, '梯間', 'oak', '#f4f1ea'], [0, 740, 600, 360, '主臥室', 'walnut', '#f0cfb8']],
    doors: [['door', 447, 290, { w: 80, into: [447, 200] }], ['door', 400, 440, { into: [300, 440] }], ['door', 400, 680, { w: 75, into: [300, 680] }], ['door', 500, 740, { into: [500, 800] }], ['window', 200, 0, { w: 180 }], ['window', 0, 410], ['high', 0, 640], ['window', 600, 470, { w: 90 }], ['tall', 220, 1100, { w: 260 }], ['window', 600, 950]],
    items: [['bedS', 60, 112], ['bedS', 300, 112, 0, { c: '#6fa3b8' }], ['night', 180, 32], ['tlamp', 180, 32], ['desk', 510, 44], ['ochair', 510, 104, 180], ['wardrobe', 110, 254, 180], ['ceil', 280, 160], ['rugR', 330, 215, 0, { w: 110, d: 110 }],
      ['desk', 44, 410, 270], ['ochair', 104, 410, 80], ['shelf', 100, 315], ['shelf', 192, 315], ['armchair', 330, 345, 20], ['plantL', 55, 505, 0, { w: 50, d: 50, h: 120 }], ['ceil', 210, 410],
      ['tub', 90, 583, 0], ['basin', 230, 573], ['toilet', 320, 583], ['washer', 45, 700, 180], ['ceil', 210, 640, 0, { w: 36, d: 36 }], ['ceil', 440, 660, 0, { w: 36, d: 36 }],
      ['bedK', 115, 920, 270], ['night', 32, 795, 270], ['night', 32, 1046, 270], ['tlamp', 32, 795], ['tlamp', 32, 1046], ['wardrobe', 300, 778, 0, { w: 240 }], ['tv', 566, 950, 90, { w: 150 }], ['rug', 260, 940, 90], ['armchair', 440, 1040, 210], ['ceil', 300, 930], ['curtain', 220, 1083, 180, { w: 290 }]],
  })]) },
  { id: 'blank', name: '空白圖紙', note: '從第一面牆開始畫', make: () => doc('未命名設計', [newLevel('1 樓')]) },
];

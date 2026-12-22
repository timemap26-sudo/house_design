// 家具目錄：每件家具由簡單幾何組成，同一份資料同時產生 2D 圖例與 3D 模型。
// 區域座標：x 向右、y 向前（正面朝 +y，背面靠牆為 -y）、z 向上。單位公分。
const B = (x, y, z, w, d, h, c, o) => ({ k: 'b', x, y, z, w, d, h, c, ...o });
const C = (x, y, z, r, h, c, o) => ({ k: 'c', x, y, z, r, h, c, ...o });
const S = (x, y, z, r, c, o) => ({ k: 's', x, y, z: z - r, r, h: 2 * r, c, ...o });

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), t = k > 0 ? 255 : 0, a = Math.abs(k);
  const f = s => Math.round(((n >> s) & 255) * (1 - a) + t * a);
  return '#' + [16, 8, 0].map(s => f(s).toString(16).padStart(2, '0')).join('');
}

const WOOD = '#b98a5a', DARK = '#33363b', STEEL = '#c3c8cc', WHITE = '#f6f5f2', LEAF = '#4d8a4f', GLASS = '#a9d3e0';
const legs = (w, d, h, c, r = 2.2, m = 6) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => C(a * (w / 2 - m), b * (d / 2 - m), 0, r, h, c));
const at = (parts, x, y, r = 0) => { // 將子零件平移、旋轉 90° 的倍數
  const q = ((r / 90) % 4 + 4) % 4, c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q];
  return parts.map(p => ({ ...p, x: x + p.x * c - p.y * s, y: y + p.x * s + p.y * c, ...(p.k === 'b' && q % 2 ? { w: p.d, d: p.w } : {}) }));
};
const chair = (w, d, h, c) => [...legs(w, d, 43, WOOD, 1.8, 4), B(0, 1, 43, w, d - 2, 5, c, { r: 2 }), B(0, -d / 2 + 2.5, 48, w, 4, h - 48, c, { r: 2 })];
const sofa = (w, d, h, c, n) => {
  const a = Math.min(18, w * .12), iw = w - 2 * a, cw = iw / n, dk = shade(c, -.12), lt = shade(c, .1);
  return [B(0, 0, 6, w, d, 22, dk, { r: 5 }), B(0, -d / 2 + 11, 20, w, 22, h - 20, c, { r: 8 }),
    B(-w / 2 + a / 2, 0, 10, a, d, 50, c, { r: 7 }), B(w / 2 - a / 2, 0, 10, a, d, 50, c, { r: 7 }),
    ...Array.from({ length: n }, (_, i) => [B(-iw / 2 + cw * (i + .5), 10, 28, cw - 1.5, d - 24, 16, lt, { r: 6 }), B(-iw / 2 + cw * (i + .5), -d / 2 + 27, 42, cw - 3, 14, h - 46, lt, { r: 6 })]).flat(),
    B(-iw / 2 + 20, -d / 2 + 38, 46, 36, 12, 32, '#f2c230', { r: 5 })];
};
const bed = (w, d, h, c, pillows) => {
  const pw = (w - 20) / pillows;
  return [B(0, 0, 6, w, d, 20, WOOD, { r: 2 }), B(0, -d / 2 + 4, 0, w, 8, h, shade(WOOD, -.15), { r: 3 }), B(0, 4, 26, w - 6, d - 12, 22, WHITE, { r: 7 }),
    B(0, d * .16, 30, w - 2, d * .64, 21, c, { r: 7 }), B(0, -d * .13, 45, w - 1, 26, 8, shade(c, .45), { r: 4 }),
    ...Array.from({ length: pillows }, (_, i) => B(-w / 2 + 10 + pw * (i + .5), -d / 2 + 34, 46, pw - 8, 38, 13, '#ffffff', { r: 6 }))];
};
const plant = (w, h, pot) => {
  const r = w / 2, out = [C(0, 0, 0, r * .42, h * .26, pot, { r2: r * .52 }), C(0, 0, h * .2, 2.5, h * .4, '#6b4f35')];
  const blob = [[0, 0, .82, .55], [.42, .1, .62, .44], [-.4, .22, .66, .46], [.05, -.45, .6, .46], [-.15, .45, .5, .4], [.3, -.3, .84, .34]];
  return out.concat(blob.map(([x, y, z, s], i) => S(x * r, y * r, h * z, r * s, shade(LEAF, (i % 3) * .1 - .08))));
};
const doors = (w, d, z, h, n, c, knob = STEEL) => Array.from({ length: n }, (_, i) => {
  const dw = w / n; return [B(-w / 2 + dw * (i + .5), d / 2 - .5, z, dw - 1, 2, h, c), B(-w / 2 + dw * (i + .5) + (i % 2 ? -1 : 1) * (dw / 2 - 5), d / 2 + 1, z + h * .42, 1.5, 1.6, Math.min(24, h * .3), knob)];
}).flat();
const drawers = (w, d, z, h, n, c) => Array.from({ length: n }, (_, i) => {
  const dh = h / n; return [B(0, d / 2 - .5, z + dh * i + .5, w - 2, 2, dh - 1, c), B(0, d / 2 + 1, z + dh * (i + .5), Math.min(20, w * .3), 1.6, 1.5, STEEL)];
}).flat();
const books = ['#c8472f', '#2f6db5', '#f2c230', '#e9e4da', '#3f7d5b', '#33363b', '#d98a9c'];

// [代號, 名稱, 分類, 寬, 深, 高, 主色, 零件函式, 其他]
const LIST = [
  ['sofa3', '三人沙發', 'living', 220, 92, 82, '#6d8496', (w, d, h, c) => sofa(w, d, h, c, 3)],
  ['sofa2', '雙人沙發', 'living', 160, 88, 82, '#c96f4a', (w, d, h, c) => sofa(w, d, h, c, 2)],
  ['sofaL', 'L 型沙發', 'living', 270, 170, 82, '#a9a49b', (w, d, h, c) => {
    const sd = 92, cw = 92, lt = shade(c, .1), sw = w - cw, n = 2, iw = sw - 18;
    return [B(0, -d / 2 + sd / 2, 6, w, sd, 22, shade(c, -.12), { r: 5 }), B(w / 2 - cw / 2, 0, 6, cw, d, 22, shade(c, -.12), { r: 5 }),
      B(0, -d / 2 + 11, 20, w, 22, h - 20, c, { r: 8 }), B(-w / 2 + 9, -d / 2 + sd / 2, 10, 18, sd, 50, c, { r: 7 }), B(w / 2 - 9, -d / 2 + sd / 2, 10, 18, sd, 50, c, { r: 7 }),
      ...Array.from({ length: n }, (_, i) => [B(-w / 2 + 18 + iw / n * (i + .5), -d / 2 + 57, 28, iw / n - 1.5, 68, 16, lt, { r: 6 }), B(-w / 2 + 18 + iw / n * (i + .5), -d / 2 + 27, 42, iw / n - 3, 14, h - 46, lt, { r: 6 })]).flat(),
      B(w / 2 - cw / 2 - 9, 11, 28, cw - 20, d - 26, 16, lt, { r: 6 }), B(w / 2 - cw / 2 - 9, -d / 2 + 27, 42, cw - 24, 14, h - 46, lt, { r: 6 }), B(-w / 2 + 40, -d / 2 + 38, 46, 38, 12, 32, '#f2c230', { r: 5 })];
  }],
  ['armchair', '單人沙發', 'living', 82, 82, 80, '#d9a441', (w, d, h, c) => [...legs(w, d, 14, WOOD, 2, 10), B(0, 0, 12, w, d, 18, shade(c, -.1), { r: 6 }), B(0, -d / 2 + 10, 22, w, 20, h - 22, c, { r: 8 }), B(-w / 2 + 8, 2, 18, 16, d - 6, 40, c, { r: 7 }), B(w / 2 - 8, 2, 18, 16, d - 6, 40, c, { r: 7 }), B(0, 8, 28, w - 32, d - 24, 16, shade(c, .12), { r: 6 })]],
  ['coffee', '茶几', 'living', 110, 60, 40, '#b98a5a', (w, d, h, c) => [...legs(w, d, h - 4, DARK), B(0, 0, 14, w - 14, d - 14, 2, shade(c, -.1)), B(0, 0, h - 4, w, d, 4, c, { r: 1.5 }), B(-w * .22, 2, h, 26, 19, 3, '#2f6db5'), B(-w * .21, 1, h + 3, 22, 16, 2.5, '#e9e4da'), C(w * .24, 0, h, 6, 9, WHITE, { r2: 7 })]],
  ['coffeeR', '圓茶几', 'living', 80, 80, 40, '#e8e4dc', (w, d, h, c) => [C(0, 0, 0, w * .26, 3, DARK), C(0, 0, 3, 4, h - 7, DARK), C(0, 0, h - 4, w / 2, 4, c), C(w * .15, -w * .1, h, 6, 12, '#c96f4a', { r2: 4 })]],
  ['side', '邊桌', 'living', 45, 45, 52, '#b98a5a', (w, d, h, c) => [C(0, 0, 0, w * .3, 2, DARK), C(0, 0, 2, 2, h - 5, DARK), C(0, 0, h - 3, w / 2, 3, c)]],
  ['tv', '電視櫃＋電視', 'living', 180, 42, 125, '#8a6442', (w, d, h, c) => { const tw = Math.min(w * .78, 160), th = tw * .57; return [B(0, 0, 8, w, d, 36, c, { r: 1.5 }), ...legs(w, d, 8, DARK, 2, 8), ...doors(w, d, 11, 30, 3, shade(c, .12)), B(0, -4, 44, 40, 20, 2, DARK), B(0, -6, 46, 6, 4, 8, DARK), B(0, -6, h - th, tw, 5, th, '#17191c', { r: 1 }), B(0, -3.2, h - th + 1.5, tw - 3, .6, th - 3, '#2b3a4a')]; }],
  ['shelf', '書櫃', 'living', 90, 32, 200, '#b98a5a', (w, d, h, c) => {
    const out = [B(0, -d / 2 + 1, 0, w, 2, h, shade(c, -.15)), B(-w / 2 + 1.5, 0, 0, 3, d, h, c), B(w / 2 - 1.5, 0, 0, 3, d, h, c), B(0, 0, h - 3, w, d, 3, c)], n = Math.max(2, Math.round(h / 38));
    for (let i = 0; i < n; i++) { const z = (h - 3) / n * i, gap = (h - 3) / n - 3; out.push(B(0, 0, z, w - 6, d, 3, c));
      for (let x = -w / 2 + 7, j = i * 3; x < w / 2 - (i % 2 ? 30 : 12); j++) { const bw = 3 + (j * 7 % 4); out.push(B(x + bw / 2, 1, z + 3, bw, d * .62, gap * (.6 + (j * 5 % 4) * .08), books[j % 7])); x += bw + .4; } }
    return out; }],
  ['piano', '直立鋼琴', 'living', 150, 62, 125, '#1d1e21', (w, d, h, c) => [B(0, -d / 2 + 18, 0, w, 36, h, c, { r: 1.5 }), B(0, 6, 60, w, d - 12, 12, c, { r: 1 }), B(0, 14, 72, w - 16, 18, 2, '#fbfaf6'), ...Array.from({ length: Math.floor((w - 20) / 8) }, (_, i) => i % 7 === 2 || i % 7 === 6 ? null : B(-w / 2 + 14 + i * 8, 10, 74, 3.5, 10, 1.5, '#111')).filter(Boolean), B(-w / 2 + 5, 18, 0, 6, 8, 60, c), B(w / 2 - 5, 18, 0, 6, 8, 60, c)]],

  ['dine4', '四人餐桌組', 'kitchen', 130, 160, 75, '#b98a5a', (w, d, h, c) => { const td = d - 80; return [...at(legs(w, td, h - 4, shade(c, -.2), 2.6), 0, 0), B(0, 0, h - 4, w, td, 4, c, { r: 1.5 }), ...[-1, 1].flatMap(s => [...at(chair(44, 46, 84, '#e6e1d6'), s * w * .24, -td / 2 - 16), ...at(chair(44, 46, 84, '#e6e1d6'), s * w * .24, td / 2 + 16, 180)]), C(0, 0, h, 9, 6, WHITE, { r2: 14 })]; }],
  ['dine6', '六人餐桌組', 'kitchen', 190, 170, 75, '#8a6442', (w, d, h, c) => { const td = d - 80; return [...legs(w, td, h - 4, shade(c, -.2), 3), B(0, 0, h - 4, w, td, 4, c, { r: 1.5 }), ...[-1, 0, 1].flatMap(s => [...at(chair(44, 46, 84, '#6d8496'), s * w * .3, -td / 2 - 16), ...at(chair(44, 46, 84, '#6d8496'), s * w * .3, td / 2 + 16, 180)]), C(-20, 0, h, 9, 6, WHITE, { r2: 14 }), C(20, 0, h, 5, 20, '#c96f4a', { r2: 3 })]; }],
  ['dineR', '圓餐桌組', 'kitchen', 175, 175, 75, '#f0ece4', (w, d, h, c) => { const r = w / 2 - 38; return [C(0, 0, 0, r * .5, 3, DARK), C(0, 0, 3, 5, h - 7, DARK), C(0, 0, h - 4, r, 4, c), ...at(chair(44, 46, 84, '#d9a441'), 0, -r - 12), ...at(chair(44, 46, 84, '#d9a441'), 0, r + 12, 180), ...at(chair(44, 46, 84, '#d9a441'), -r - 12, 0, 270), ...at(chair(44, 46, 84, '#d9a441'), r + 12, 0, 90)]; }],
  ['chair', '餐椅', 'kitchen', 45, 48, 84, '#e6e1d6', chair],
  ['stool', '吧台椅', 'kitchen', 40, 40, 75, '#33363b', (w, d, h, c) => [C(0, 0, 0, w * .45, 2, STEEL), C(0, 0, 2, 2.5, h - 8, STEEL), C(0, 0, 25, w * .32, 2, STEEL), C(0, 0, h - 7, w / 2, 7, c)]],
  ['counter', '廚具檯面', 'kitchen', 120, 60, 88, '#f0eee9', (w, d, h, c) => [B(0, -2, 0, w, d - 8, 10, DARK), B(0, -1, 10, w, d - 4, h - 14, c), ...doors(w, d - 2, 12, h - 18, Math.max(1, Math.round(w / 45)), shade(c, .2)), B(0, 0, h - 4, w, d, 4, '#5a5d60')]],
  ['sink', '水槽檯面', 'kitchen', 120, 60, 88, '#f0eee9', (w, d, h, c) => [B(0, -2, 0, w, d - 8, 10, DARK), B(0, -1, 10, w, d - 4, h - 14, c), ...doors(w, d - 2, 12, h - 18, Math.max(1, Math.round(w / 45)), shade(c, .2)), B(0, 0, h - 4, w, d, 4, '#5a5d60'), B(0, 2, h - 1, Math.min(70, w - 14), 40, 1.6, STEEL, { r: .6 }), B(0, 2, h, Math.min(62, w - 22), 33, 1, '#8d9498'), C(0, -d / 2 + 8, h, 1.6, 26, STEEL), B(0, -d / 2 + 15, h + 24, 3, 16, 2.4, STEEL)]],
  ['stove', '瓦斯爐檯面', 'kitchen', 80, 60, 88, '#f0eee9', (w, d, h, c) => [B(0, -2, 0, w, d - 8, 10, DARK), B(0, -1, 10, w, d - 4, h - 14, c), ...drawers(w, d - 2, 12, h - 18, 3, shade(c, .2)), B(0, 0, h - 4, w, d, 4, '#5a5d60'), B(0, 0, h, w - 10, 44, 1.5, '#1b1d20'), ...[-1, 1].flatMap(s => [C(s * w * .22, -2, h + 1.5, 12, 1.5, '#55595e'), C(s * w * .22, -2, h + 3, 6, 1.2, '#1b1d20'), C(s * w * .22, 18, h + 1.5, 2.4, 2, STEEL)])]],
  ['island', '中島', 'kitchen', 180, 85, 90, '#2f4b5c', (w, d, h, c) => [B(0, -6, 0, w - 8, d - 24, 8, DARK), B(0, -6, 8, w - 4, d - 18, h - 12, c), B(0, 0, h - 4, w, d, 4, WHITE, { r: 1 }), C(-w * .25, 0, h, 8, 5, '#d9a441', { r2: 16 })]],
  ['wallcab', '吊櫃', 'kitchen', 120, 35, 70, '#f0eee9', (w, d, h, c) => [B(0, -1, 0, w, d - 2, h, c), ...doors(w, d - 2, 1, h - 2, Math.max(1, Math.round(w / 45)), shade(c, .2))], { z: 150, wall: 1 }],
  ['hood', '抽油煙機', 'kitchen', 80, 48, 80, '#c3c8cc', (w, d, h, c) => [B(0, 0, 0, w, d, 10, c, { r: 1 }), B(0, -8, 10, 30, 28, h - 10, c)], { z: 155, wall: 1 }],
  ['fridge', '冰箱', 'kitchen', 80, 72, 180, '#d5d8da', (w, d, h, c) => [B(0, -2, 2, w, d - 5, h - 2, shade(c, -.12), { r: 1.5 }), B(0, d / 2 - 3, h * .38, w - 1, 6, h * .62 - 1, c, { r: 1.5 }), B(0, d / 2 - 3, 4, w - 1, 6, h * .38 - 5, c, { r: 1.5 }), B(-w / 2 + 8, d / 2 + .6, h * .45, 2, 2.4, 50, '#7c8286'), B(-w / 2 + 8, d / 2 + .6, h * .2, 2, 2.4, 24, '#7c8286')]],

  ['bedQ', '雙人床', 'bedroom', 158, 205, 100, '#5f7f8c', (w, d, h, c) => bed(w, d, h, c, 2)],
  ['bedK', '加大雙人床', 'bedroom', 188, 208, 105, '#b0584a', (w, d, h, c) => bed(w, d, h, c, 2)],
  ['bedS', '單人床', 'bedroom', 98, 200, 90, '#d9a441', (w, d, h, c) => bed(w, d, h, c, 1)],
  ['bunk', '上下舖', 'bedroom', 104, 205, 165, '#6fa3b8', (w, d, h, c) => [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => B(a * (w / 2 - 3), b * (d / 2 - 3), 0, 6, 6, h, WOOD)), ...[28, 118].flatMap(z => [B(0, 0, z, w - 2, d - 2, 8, WOOD), B(0, 0, z + 8, w - 10, d - 12, 12, WHITE, { r: 4 }), B(0, 24, z + 10, w - 8, d * .7, 12, c, { r: 4 }), B(0, -d / 2 + 30, z + 18, w - 34, 34, 10, '#fff', { r: 4 })]), B(w / 2 - 2, -20, 146, 3, d - 60, 5, WOOD), B(-w / 2 + 2, 0, 146, 3, d - 6, 5, WOOD), ...[30, 60, 90].map(z => B(w / 2 - 2, d / 2 - 28, z, 3, 34, 4, WOOD)), B(w / 2 - 2, d / 2 - 46, 0, 4, 4, h, WOOD)]],
  ['crib', '嬰兒床', 'bedroom', 70, 125, 95, '#ffffff', (w, d, h, c) => [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => B(a * (w / 2 - 2), b * (d / 2 - 2), 0, 4, 4, h, c)), B(0, 0, 38, w - 4, d - 4, 4, c), B(0, 0, 42, w - 8, d - 8, 10, '#f7e3b0', { r: 3 }), ...[-1, 1].flatMap(s => [B(s * (w / 2 - 2), 0, h - 5, 4, d, 4, c), ...Array.from({ length: 11 }, (_, i) => B(s * (w / 2 - 2), -d / 2 + 10 + i * (d - 20) / 10, 40, 1.6, 1.6, h - 44, c)), B(0, s * (d / 2 - 2), 40, w, 3, h - 41, c)])]],
  ['night', '床頭櫃', 'bedroom', 48, 40, 50, '#b98a5a', (w, d, h, c) => [B(0, 0, 8, w, d, h - 8, c, { r: 1 }), ...legs(w, d, 8, DARK, 1.8, 5), ...drawers(w, d, 10, h - 13, 2, shade(c, .12))]],
  ['wardrobe', '衣櫃', 'bedroom', 180, 60, 220, '#d8cbb8', (w, d, h, c) => [B(0, 0, 0, w, d - 2, h, c), ...doors(w, d - 2, 6, h - 9, Math.max(2, Math.round(w / 48)), shade(c, .22))]],
  ['chest', '五斗櫃', 'bedroom', 90, 45, 110, '#e8e4dc', (w, d, h, c) => [B(0, 0, 4, w, d - 2, h - 4, c, { r: 1 }), ...drawers(w, d - 2, 6, h - 10, 5, shade(c, .25)), C(w * .28, 0, h, 6, 18, '#6d8496', { r2: 4 })]],
  ['vanity', '梳妝台', 'bedroom', 100, 45, 140, '#f0ece4', (w, d, h, c) => [...legs(w, d, 72, WOOD, 2, 5), B(0, 0, 58, w - 4, d - 4, 14, c), B(0, 0, 72, w, d, 3, WOOD, { r: 1 }), B(0, -d / 2 + 2, 78, w * .56, 3, h - 78, WOOD, { r: 1 }), B(0, -d / 2 + 4, 81, w * .56 - 6, 1.4, h - 84, '#cfe2e8')]],

  ['desk', '書桌', 'study', 140, 65, 75, '#b98a5a', (w, d, h, c) => [B(-w / 2 + 2, 0, 0, 4, d - 6, h - 3, DARK), B(w / 2 - 22, 0, 6, 40, d - 6, h - 9, '#e8e4dc'), ...at(drawers(40, d - 6, 8, h - 13, 3, WHITE), w / 2 - 22, 0), B(0, 0, h - 3, w, d, 3, c, { r: 1 }), B(-10, -d / 2 + 14, h, 24, 16, 1.5, DARK), B(-10, -d / 2 + 12, h + 1, 4, 3, 14, DARK), B(-10, -d / 2 + 13, h + 12, 62, 3, 36, '#17191c', { r: 1 }), B(-10, -d / 2 + 14.8, h + 13.5, 59, .6, 33, '#35506b'), B(-10, 12, h, 42, 14, 1.8, '#e9eaeb')]],
  ['ochair', '辦公椅', 'study', 62, 62, 98, '#33363b', (w, d, h, c) => [B(0, 0, 4, w, 5, 4, STEEL), B(0, 0, 4, 5, d, 4, STEEL), C(0, 0, 6, 3, 38, STEEL), B(0, 2, 42, w * .78, d * .76, 9, c, { r: 4 }), B(0, -d / 2 + 8, 54, w * .7, 7, h - 54, c, { r: 3.5 }), B(-w * .42, 2, 60, 5, 26, 4, DARK, { r: 1 }), B(w * .42, 2, 60, 5, 26, 4, DARK, { r: 1 })]],
  ['cabinet', '收納矮櫃', 'study', 120, 40, 80, '#e8e4dc', (w, d, h, c) => [B(0, 0, 6, w, d - 2, h - 6, c, { r: 1 }), ...legs(w, d, 6, DARK, 2, 6), ...doors(w, d - 2, 9, h - 13, Math.max(2, Math.round(w / 42)), shade(c, .25)), B(-w * .3, 0, h, 20, 14, 5, '#c8472f'), C(w * .3, 0, h, 7, 20, WHITE, { r2: 4 })]],

  ['toilet', '馬桶', 'bath', 40, 70, 78, '#fbfbfa', (w, d, h, c) => [B(0, -d / 2 + 10, 0, w, 20, h, c, { r: 3 }), B(0, 6, 0, w * .62, d * .6, 36, c, { r: 5 }), C(0, d * .16, 26, w * .4, 14, c, { r2: w * .49 }), C(0, d * .16, 40, w * .49, 3.5, shade(c, -.05)), C(0, d * .16, 43.5, w * .34, .6, '#d9e6ea'), B(0, -d / 2 + 10, h, 8, 5, 1, STEEL)]],
  ['basin', '洗手台＋鏡', 'bath', 80, 50, 190, '#b98a5a', (w, d, h, c) => [B(0, 0, 25, w, d - 2, 53, c), ...doors(w, d - 2, 27, 48, 2, shade(c, .12)), B(0, 0, 78, w, d, 5, WHITE, { r: 1 }), C(0, 3, 83, Math.min(w * .22, 17), 9, '#ffffff', { r2: Math.min(w * .27, 21) }), C(0, 3, 92, Math.min(w * .22, 17), .5, '#d3e1e6'), C(0, -d / 2 + 6, 83, 1.5, 24, STEEL), B(0, -d / 2 + 11, 105, 2.6, 12, 2.4, STEEL), B(0, -d / 2 + 1.5, 112, w - 6, 3, h - 112, DARK, { r: 1 }), B(0, -d / 2 + 3.4, 114, w - 10, 1, h - 116, '#cfe2e8')]],
  ['tub', '浴缸', 'bath', 160, 75, 56, '#fbfbfa', (w, d, h, c) => [B(0, 0, 0, w, d, h - 4, c, { r: 6 }), B(0, 0, h - 8, w, 8, 8, c, { hide: 1 }), B(0, -d / 2 + 4, h - 10, w, 8, 10, c, { r: 3 }), B(0, d / 2 - 4, h - 10, w, 8, 10, c, { r: 3 }), B(-w / 2 + 5, 0, h - 10, 10, d, 10, c, { r: 3 }), B(w / 2 - 7, 0, h - 10, 14, d, 10, c, { r: 3 }), B(0, 0, h - 5, w - 22, d - 15, 2.5, '#bfe0ea', { r: 1 }), C(w / 2 - 7, 0, h, 1.8, 14, STEEL), B(w / 2 - 14, 0, h + 12, 14, 2.6, 2.4, STEEL)].filter(p => !p.hide)],
  ['shower', '淋浴間', 'bath', 90, 90, 200, '#f2f4f4', (w, d, h, c) => [B(0, 0, 0, w, d, 6, c, { r: 1 }), C(0, 0, 6, 5, .6, STEEL), B(0, d / 2 - 1, 6, w, 1.4, h - 6, GLASS, { m: 'glass' }), B(w / 2 - 1, 0, 6, 1.4, d, h - 6, GLASS, { m: 'glass' }), B(w / 2 - 1.5, d / 2 - 1.5, 6, 3, 3, h - 6, STEEL), B(-w * .2, d / 2 + 1, 92, 2, 3, 30, STEEL), C(-w * .2, -d / 2 + 4, 90, 1.4, h - 95, STEEL), B(-w * .2, -d / 2 + 14, h - 8, 3, 22, 2.4, STEEL), C(-w * .2, -d / 2 + 24, h - 11, 11, 2.5, STEEL)]],
  ['washer', '洗衣機', 'bath', 60, 62, 85, '#f3f4f4', (w, d, h, c) => [B(0, 0, 1, w, d - 2, h - 1, c, { r: 2 }), B(0, d / 2 - .8, h - 14, w - 4, 1.6, 11, '#dfe3e5'), ...Array.from({ length: 1 }, () => ({ k: 'c', x: 0, y: d / 2, z: h * .22, r: w * .33, h: 3, c: '#565c61', ax: 'y' })), { k: 'c', x: 0, y: d / 2 + 1, z: h * .22 + w * .07, r: w * .26, h: 3.4, c: '#9cc3d1', ax: 'y' }]],

  ['ceil', '吸頂燈', 'decor', 50, 50, 10, '#ffffff', (w, d, h, c) => [C(0, 0, h - 3, w / 2, 3, STEEL), C(0, 0, 0, w / 2 - 3, h - 3, '#fff3d6', { m: 'glow' })], { z: 268, light: 1, ceil: 1 }],
  ['pend', '吊燈', 'decor', 45, 45, 90, '#d9a441', (w, d, h, c) => [C(0, 0, h - 2, 7, 2, DARK), C(0, 0, 26, .7, h - 28, DARK), C(0, 0, 4, w / 2, 22, c, { r2: 6 }), S(0, 0, 6, 6, '#fff0c9', { m: 'glow' })], { z: 190, light: 1, ceil: 1 }],
  ['flamp', '立燈', 'decor', 42, 42, 160, '#f5ecd9', (w, d, h, c) => [C(0, 0, 0, 13, 2.5, DARK), C(0, 0, 2, 1.3, h - 30, DARK), C(0, 0, h - 32, w / 2, 30, c, { r2: w * .36, m: 'glow' })], { light: 1 }],
  ['tlamp', '桌燈', 'decor', 26, 26, 42, '#f5ecd9', (w, d, h, c) => [C(0, 0, 0, 7, 18, '#c96f4a', { r2: 4 }), C(0, 0, 18, w / 2, h - 18, c, { r2: w * .34, m: 'glow' })], { z: 50, light: .5 }],
  ['plantL', '大型盆栽', 'decor', 70, 70, 165, '#e8e4dc', (w, d, h, c) => plant(w, h, c)],
  ['plantS', '小盆栽', 'decor', 32, 32, 45, '#c96f4a', (w, d, h, c) => plant(w, h, c)],
  ['rug', '地毯', 'decor', 240, 170, 1.5, '#c9b79c', (w, d, h, c) => [B(0, 0, 0, w, d, h, c), B(0, 0, .1, w - 16, d - 16, h, shade(c, .35)), B(0, 0, .2, w - 24, d - 24, h, c), B(0, 0, .3, w * .45, d * .45, h, shade(c, .22))], { flat: 1 }],
  ['rugR', '圓地毯', 'decor', 180, 180, 1.5, '#6d8496', (w, d, h, c) => [C(0, 0, 0, w / 2, h, c), C(0, 0, .1, w * .42, h, shade(c, .4)), C(0, 0, .2, w * .38, h, c), C(0, 0, .3, w * .2, h, shade(c, .25))], { flat: 1 }],
  ['art', '掛畫', 'decor', 90, 4, 65, '#c96f4a', (w, d, h, c) => [B(0, 0, 0, w, d, h, DARK), B(0, 1, 2.5, w - 5, d - 1, h - 5, WHITE), B(-w * .12, 1.4, h * .16, w * .4, d - 1, h * .42, c), B(w * .16, 1.7, h * .34, w * .3, d - 1, h * .44, '#2f4b5c'), B(w * .02, 2, h * .5, w * .16, d - 1, h * .22, '#f2c230')], { z: 130, wall: 1 }],
  ['mirror', '壁鏡', 'decor', 60, 4, 120, '#b98a5a', (w, d, h, c) => [B(0, 0, 0, w, d, h, c, { r: 1 }), B(0, 1.2, 3, w - 6, d - 1, h - 6, '#cfe2e8')], { z: 60, wall: 1 }],
  ['curtain', '窗簾', 'decor', 180, 12, 240, '#ddd5c6', (w, d, h, c) => [B(0, 0, h - 4, w, 3, 3, DARK), ...[-1, 1].flatMap(s => Array.from({ length: 5 }, (_, i) => C(s * (w / 2 - 5 - i * w * .045), i % 2 ? 2 : -1, 2, w * .026, h - 6, shade(c, i % 2 ? .12 : -.04))))], { z: 10, wall: 1 }],
  ['ac', '分離式冷氣', 'decor', 90, 22, 30, '#fafafa', (w, d, h, c) => [B(0, 0, 0, w, d, h, c, { r: 4 }), B(0, d / 2 - 2, 2, w - 10, 3, 4, '#8d9498')], { z: 225, wall: 1 }],
  ['screen', '屏風', 'decor', 160, 20, 170, '#b98a5a', (w, d, h, c) => [0, 1, 2, 3].flatMap(i => { const pw = w / 4, x = -w / 2 + pw * (i + .5), y = i % 2 ? 5 : -5; return [B(x, y, 0, pw, 4, h, c), B(x, y, 12, pw - 8, 4.6, h - 24, '#f3efe4')]; })],

  ['stairs', '直梯', 'build', 95, 330, 295, '#b98a5a', (w, d, h, c) => { const n = 16; return Array.from({ length: n }, (_, i) => B(0, d / 2 - d / n * (i + .5), Math.max(0, h / n * (i + 1) - 22), w, d / n, Math.min(22, h / n * (i + 1)), i % 2 ? c : shade(c, .1))); }, { stairs: 1 }],
  ['column', '柱子', 'build', 50, 50, 280, '#d5d3cd', (w, d, h, c) => [B(0, 0, 0, w, d, h, c)]],
  ['columnR', '圓柱', 'build', 40, 40, 280, '#d5d3cd', (w, d, h, c) => [C(0, 0, 0, w / 2, h, c)]],
  ['halfwall', '矮牆', 'build', 150, 12, 110, '#f0eee9', (w, d, h, c) => [B(0, 0, 0, w, d, h - 3, c), B(0, 0, h - 3, w + 2, d + 2, 3, WOOD)]],
  ['car', '汽車', 'build', 182, 450, 148, '#c8472f', (w, d, h, c) => [B(0, 0, 28, w, d, 50, c, { r: 14 }), B(0, -18, 74, w - 22, d * .5, h - 74, '#22282d', { r: 14 }), B(0, -18, h - 10, w - 32, d * .4, 10, c, { r: 5 }), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ k: 'c', x: a * (w / 2 - 10), y: b * d * .31, z: 0, r: 33, h: 20, c: '#1b1d20', ax: 'x' })), B(-w * .33, d / 2 - 2, 52, 34, 5, 11, '#fff6dc', { r: 2 }), B(w * .33, d / 2 - 2, 52, 34, 5, 11, '#fff6dc', { r: 2 })]],
  ['tree', '庭院樹', 'build', 220, 220, 380, '#4d8a4f', (w, d, h, c) => [C(0, 0, 0, 13, h * .5, '#6b4f35', { r2: 9 }), ...[[0, 0, .74, .56], [.42, .15, .58, .42], [-.42, .1, .6, .43], [.05, -.42, .6, .42], [-.05, .45, .56, .4], [.2, -.1, .86, .34]].map(([x, y, z, s], i) => S(x * w / 2, y * w / 2, h * z, w / 2 * s, shade(c, (i % 3) * .1 - .06)))]],
  ['bush', '灌木', 'build', 90, 60, 70, '#5b9a55', (w, d, h, c) => [S(0, 0, h * .5, Math.min(d, h) * .5, c), S(-w * .24, 3, h * .4, h * .38, shade(c, -.1)), S(w * .25, 2, h * .42, h * .4, shade(c, .1))]],
  ['patio', '戶外桌椅', 'build', 170, 80, 74, '#e8e4dc', (w, d, h, c) => [C(0, 0, 0, 20, 3, DARK), C(0, 0, 3, 3, h - 6, DARK), C(0, 0, h - 3, 35, 3, c), ...at(chair(46, 48, 80, '#3f7d5b'), -w / 2 + 24, 0, 270), ...at(chair(46, 48, 80, '#3f7d5b'), w / 2 - 24, 0, 90)]],
];

export const CATS = [
  ['open', '門窗'], ['living', '客廳'], ['kitchen', '餐廚'], ['bedroom', '臥室'], ['study', '書房'], ['bath', '衛浴'], ['decor', '燈飾佈置'], ['build', '結構戶外'],
];
export const ITEMS = {};
for (const [id, name, cat, w, d, h, c, fn, o = {}] of LIST) ITEMS[id] = { id, name, cat, w, d, h, c, fn, z: 0, ...o };

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) { if (cache.size > 800) cache.clear(); cache.set(k, f()); } return cache.get(k); };
export const partsOf = it => { const p = ITEMS[it.type]; return p ? p.fn(it.w, it.d, it.h, it.c || p.c) : []; };

// 俯視圖例（以家具中心為原點）
export function symbol(it) {
  return memo(['2', it.type, it.w, it.d, it.h, it.c].join(), () => partsOf(it)
    .sort((a, b) => (a.z + a.h) - (b.z + b.h))
    .map(p => {
      const st = `fill="${p.c}" stroke="${shade(p.c, -.45)}"${p.m === 'glass' ? ' fill-opacity=".5"' : ''}`;
      if (p.k === 'b' || p.ax) {
        const w = p.ax === 'x' ? p.h : p.ax === 'y' ? 2 * p.r : p.w, d = p.ax === 'x' ? 2 * p.r : p.ax === 'y' ? p.h : p.d;
        return `<rect x="${(p.x - w / 2).toFixed(1)}" y="${(p.y - d / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" rx="${p.r && !p.ax ? p.r : 0}" ${st}/>`;
      }
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${Math.max(p.r, p.r2 || 0).toFixed(1)}" ${st}/>`;
    }).join(''));
}

/* ---------- 門窗 ---------- */
export const OPENINGS = {
  door: { name: '單開門', w: 85, h: 210, sill: 0, c: '#e9dcc7' },
  entry: { name: '大門', w: 100, h: 215, sill: 0, c: '#6b3f2a' },
  double: { name: '雙開門', w: 150, h: 215, sill: 0, c: '#e9dcc7' },
  slide: { name: '玻璃拉門', w: 180, h: 215, sill: 0, c: '#3b3f44' },
  pass: { name: '門洞', w: 110, h: 220, sill: 0, c: '#f4f1ea' },
  window: { name: '窗戶', w: 130, h: 130, sill: 90, c: '#f7f7f5' },
  tall: { name: '落地窗', w: 220, h: 230, sill: 5, c: '#3b3f44' },
  high: { name: '高窗', w: 60, h: 50, sill: 165, c: '#f7f7f5' },
};

// 門窗平面符號：原點在牆中心，x 沿牆，+y 為牆的 n 側
export function openingSymbol(o, t) {
  const w = o.w, h = t / 2, fx = o.fx ? -1 : 1, fy = o.fy ? -1 : 1;
  const base = `<rect class="gap" x="${-w / 2}" y="${-h - .6}" width="${w}" height="${t + 1.2}"/>`;
  const jamb = `<path class="jamb" d="M${-w / 2} ${-h}V${h}M${w / 2} ${-h}V${h}"/>`;
  const leaf = (x, s, r) => `<path class="swing" d="M${x + s * r} ${fy * h}A${r} ${r} 0 0 ${s * fy > 0 ? 1 : 0} ${x} ${fy * (h + r)}"/><path class="leaf" d="M${x} ${fy * h}V${fy * (h + r)}"/>`;
  let s = '';
  if (o.type === 'door' || o.type === 'entry') s = leaf(-fx * w / 2, fx, w);
  else if (o.type === 'double') s = leaf(-w / 2, 1, w / 2) + leaf(w / 2, -1, w / 2);
  else if (o.type === 'slide') s = `<path class="leaf" d="M${-w / 2} ${-h * .35}H${w * .04}M${-w * .04} ${h * .35}H${w / 2}"/>`;
  else if (o.type === 'pass') s = `<path class="dash" d="M${-w / 2} ${-h}H${w / 2}M${-w / 2} ${h}H${w / 2}"/>`;
  else s = `<path class="glass" d="M${-w / 2} ${-h}H${w / 2}M${-w / 2} 0H${w / 2}M${-w / 2} ${h}H${w / 2}"/>`;
  return base + s + jamb;
}

/* ---------- 地板材質 ---------- */
const plank = (a, b, line) => (g, n, R) => {
  const rows = 8, h = n / rows;
  for (let i = 0; i < rows; i++) {
    const o = R() * n;
    for (let k = 0; k < 3; k++) {
      const x = (o + k * n / 2) % n;
      for (const dx of [0, -n]) { g.fillStyle = mix(a, b, (i * 5 + k * 3) % 7 / 6); if (k < 2) g.fillRect(x + dx, i * h, n / 2, h); }
    }
    g.globalAlpha = .1; g.strokeStyle = line;
    for (let k = 0; k < 7; k++) { const y = i * h + R() * h; g.lineWidth = .5 + R() * 1.5; g.beginPath(); g.moveTo(0, y); g.lineTo(n, y); g.stroke(); }
    g.globalAlpha = .45; g.fillStyle = line; g.fillRect(0, i * h, n, 1.4); [0, 1].forEach(k => g.fillRect((o + k * n / 2) % n, i * h, 1.4, h));
    g.globalAlpha = 1;
  }
};
const tile = (c, line, k, v = .04) => (g, n, R) => {
  const s = n / k;
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { g.fillStyle = shade(c, (R() - .5) * 2 * v); g.fillRect(i * s, j * s, s, s); }
  g.fillStyle = line; for (let i = 0; i < k; i++) { g.fillRect(i * s, 0, 2.5, n); g.fillRect(0, i * s, n, 2.5); }
};
const noise = (c, v, dots) => (g, n, R) => {
  g.fillStyle = c; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 9000; i++) { g.fillStyle = shade(c, (R() - .5) * v); g.fillRect(R() * n, R() * n, 2.5, 2.5); }
  if (dots) for (let i = 0; i < 420; i++) { g.fillStyle = dots[i % dots.length]; const x = R() * n, y = R() * n, r = 2 + R() * 6; g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(x + Math.cos(k * 1.26) * r * (.6 + R() * .5), y + Math.sin(k * 1.26) * r * (.6 + R() * .5)); g.fill(); }
};
const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), D = p(b); return '#' + A.map((v, i) => Math.round(v + (D[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

export const FLOORS = {
  oak: { name: '橡木地板', size: 160, draw: plank('#d9b98c', '#c69f6d', '#6f4c28') },
  walnut: { name: '胡桃木', size: 160, draw: plank('#8b5e3c', '#6e472b', '#2f1c10') },
  ash: { name: '淺灰木', size: 160, draw: plank('#d8d0c4', '#c3b9aa', '#6d655a') },
  tile: { name: '白磁磚', size: 120, draw: tile('#f1f1ee', '#c9cac7', 2) },
  grey: { name: '灰石磚', size: 120, draw: tile('#b9bcbd', '#8f9394', 2, .06) },
  mosaic: { name: '小方磚', size: 80, draw: tile('#a9ccd3', '#e9f1f2', 8, .16) },
  terrazzo: { name: '磨石子', size: 120, draw: noise('#e6e2da', .06, ['#a8a29a', '#c8876a', '#6d7f86', '#f8f6f1', '#d3b26b']) },
  tatami: { name: '榻榻米', size: 180, draw: (g, n, R) => { g.fillStyle = '#c9c48a'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 3) { g.fillStyle = shade('#c9c48a', (R() - .5) * .16); g.fillRect(0, y, n, 2); } g.fillStyle = '#4b5a3a'; g.fillRect(0, 0, n, 12); g.fillRect(0, n / 2 - 6, n, 12); } },
  carpet: { name: '灰地毯', size: 100, draw: noise('#a7a5a3', .3) },
  concrete: { name: '水泥', size: 200, draw: noise('#bdbbb6', .08) },
  deck: { name: '戶外棧板', size: 120, draw: (g, n) => { for (let i = 0; i < 8; i++) { g.fillStyle = shade('#9c7450', (i * 3 % 5 - 2) * .05); g.fillRect(0, i * n / 8, n, n / 8); g.fillStyle = '#3f2c1c'; g.fillRect(0, i * n / 8, n, 5); } } },
  grass: { name: '草地', size: 160, draw: noise('#86ae66', .34) },
};
const canv = {};
export function floorCanvas(id) {
  if (canv[id]) return canv[id];
  const c = document.createElement('canvas'); c.width = c.height = 512;
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  (FLOORS[id] || FLOORS.oak).draw(c.getContext('2d'), 512, R);
  return canv[id] = c;
}
const urls = {};
export const floorURL = id => urls[id] ||= floorCanvas(id).toDataURL('image/jpeg', .85);

export const PAINTS = ['#f4f1ea', '#ffffff', '#dfe3e2', '#e8d9c3', '#f0cfb8', '#e7b7a4', '#f3dc92', '#cfd9b8', '#9fb8a0', '#b9d3dc', '#7f9fb0', '#c9c1d6', '#8b8f94', '#3d4a57'];
export const COLORS = ['#f6f5f2', '#e6e1d6', '#d8cbb8', '#b98a5a', '#8a6442', '#4a3426', '#a9a49b', '#6d8496', '#2f4b5c', '#33363b', '#c96f4a', '#c8472f', '#d9a441', '#f2c230', '#5f8f6b', '#d98a9c'];
export const PRESETS = [['客廳', 'oak'], ['餐廳', 'oak'], ['廚房', 'grey'], ['主臥室', 'walnut'], ['臥室', 'oak'], ['書房', 'ash'], ['浴室', 'mosaic'], ['玄關', 'terrazzo'], ['陽台', 'deck'], ['儲藏室', 'concrete'], ['和室', 'tatami'], ['庭院', 'grass']];

import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import { TEMPLATES } from '../js/templates.js';
import { ITEMS, symbol, openingSymbol, OPENINGS } from '../js/catalog.js';

const rect = (...r) => { const L = M.newLevel(); r.forEach(a => { M.addRect(L, ...a); M.planarize(L); }); return L; };
const near = (a, b, e = .02) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);

test('單一矩形：淨面積扣除牆厚', () => {
  const L = rect([0, 0, 400, 300]), [r, ...rest] = M.computeRooms(L, true);
  assert.equal(rest.length, 0); near(r.area, 3.88 * 2.88); assert.ok(r.rect);
});
test('相鄰房間共用一道牆', () => {
  const L = rect([0, 0, 400, 300], [400, 0, 300, 300]);
  assert.equal(M.computeRooms(L, true).length, 2); assert.equal(L.walls.length, 7);
});
test('部分重疊與交叉的牆會切開', () => {
  const L = rect([0, 0, 400, 400], [200, 200, 400, 400]);
  const R = M.computeRooms(L, true);
  assert.equal(R.length, 3); assert.ok(R.some(r => !r.rect));
});
test('房中房會扣掉面積', () => {
  const L = rect([0, 0, 600, 600], [200, 200, 200, 200]), R = M.computeRooms(L, true);
  assert.equal(R.length, 2); near(Math.max(...R.map(r => r.area)), 5.88 ** 2 - 2.12 ** 2);
});
test('刪除隔間後房間合併、共線節點接回', () => {
  const L = rect([0, 0, 400, 300], [400, 0, 300, 300]);
  M.removeWall(L, M.nearestWall(L, { x: 400, y: 150 }).w.id); M.planarize(L);
  assert.equal(L.walls.length, 4); assert.equal(M.computeRooms(L, true).length, 1);
});
test('切牆時門窗留在原位', () => {
  const L = rect([0, 0, 600, 300]), n = M.nearestWall(L, { x: 450, y: 0 });
  L.openings.push({ id: 'o', type: 'door', wall: n.w.id, d: n.at, w: 80, h: 210, sill: 0 });
  const world = () => { const o = L.openings[0], g = M.wallGeo(L, L.walls.find(w => w.id === o.wall)); return g.a.x + g.u.x * o.d; };
  M.addWall(L, { x: 300, y: 0 }, { x: 300, y: 300 }); M.planarize(L);
  near(world(), 450); assert.equal(M.computeRooms(L, true).length, 2);
  M.removeWall(L, M.nearestWall(L, { x: 300, y: 150 }).w.id); M.planarize(L); near(world(), 450);
});
test('懸空牆不影響房間', () => {
  const L = rect([0, 0, 600, 300]); M.addWall(L, { x: 300, y: 0 }, { x: 300, y: 150 }); M.planarize(L);
  assert.equal(M.computeRooms(L, true).length, 1);
});
test('家具靠牆吸附並轉向', () => {
  const L = rect([0, 0, 400, 400]), it = { x: 350, y: 200, r: 0, w: 100, d: 40 };
  assert.ok(M.snapItem(L, it, { turn: true })); assert.equal(it.r, 90); near(it.x, 400 - 6 - 20);
});
test('範本：房間齊全、門窗與家具有效', () => {
  const count = { two: [7], studio: [2], town: [4, 5], blank: [0] };
  for (const t of TEMPLATES) t.make().levels.forEach((L, i) => {
    const R = M.computeRooms(L);
    assert.equal(R.length, count[t.id][i], t.name + R.map(r => r.meta.name));
    assert.ok(R.every(r => !r.meta.name.startsWith('房間')), t.name + R.map(r => r.meta.name));
    for (const o of L.openings) assert.ok(L.walls.some(w => w.id === o.wall));
    for (const it of L.items) if (it.type !== 'curtain') assert.ok(M.roomAt(R, it), `${t.name} ${it.type} 在室外`);
  });
});
test('所有家具圖例不含 NaN', () => {
  for (const p of Object.values(ITEMS)) for (const k of [.6, 1, 1.7]) {
    const s = symbol({ type: p.id, w: p.w * k, d: p.d * k, h: p.h * k, c: p.c });
    assert.ok(s && !/NaN|undefined/.test(s), p.id);
  }
  for (const type in OPENINGS) assert.ok(!/NaN/.test(openingSymbol({ type, w: 90 }, 12)));
});

// 狀態、歷史、介面
import * as M from './model.js';
import { ITEMS, OPENINGS, FLOORS, CATS, PAINTS, COLORS, PRESETS, symbol, openingSymbol, floorURL } from './catalog.js';
import { TEMPLATES, makeItem } from './templates.js';
import { Plan2D, esc } from './plan2d.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const I = {
  select: 'M5 3l14 8-6 2-3 6z', room: 'M4 4h16v16h-6M4 4v16h5M9 20v-5', wall: 'M3 6h18v12H3zM3 12h18M9 6v6M15 12v6', tape: 'M3 15L15 3l6 6L9 21zM7 11l2 2M10 8l3 3M13 5l2 2',
  sofa: 'M4 11V8a2 2 0 012-2h12a2 2 0 012 2v3M2 13a2 2 0 014 0v2h12v-2a2 2 0 014 0v5H2zM5 18v2M19 18v2', edit: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 016 6', redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 00-6 6',
  in: 'M12 5v14M5 12h14', out: 'M5 12h14', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', x: 'M6 6l12 12M18 6L6 18', turn: 'M20 12a8 8 0 11-2.5-5.8M20 3v5h-5', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', del: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  fx: 'M12 3v18M8 7l-5 5 5 5M16 7l5 5-5 5', fy: 'M3 12h18M7 8l5-5 5 5M7 16l5 5 5-5', new: 'M6 3h8l4 4v14H6zM14 3v5h4M9 14h6M12 11v6', folder: 'M3 6h6l2 2h10v11H3z', img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4', down: 'M12 4v11M7 11l5 5 5-5M4 20h16', up: 'M12 16V5M7 9l5-5 5 5M4 20h16', link: 'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1', help: 'M9 9a3 3 0 114 3c-1 .5-1 1-1 2M12 17v.5M12 3a9 9 0 100 18 9 9 0 000-18z',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const ping = a => (a / M.PING).toFixed(1);

/* ---------- 資料檢查：匯入、分享與舊檔都經過這裡 ---------- */
function clean(src) {
  const num = (v, d, a = -1e5, b = 1e5) => Number.isFinite(+v) && v !== null ? M.clamp(Math.round(+v * 10) / 10, a, b) : d;
  const str = (v, d) => (typeof v === 'string' && v.trim() ? v.slice(0, 40) : d), hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d), arr = v => (Array.isArray(v) ? v.slice(0, 3000) : []);
  if (!src || !Array.isArray(src.levels) || !src.levels.length) throw new Error('格式不符');
  const levels = src.levels.slice(0, 8).map((l, li) => {
    const L = { id: 'l' + li, name: str(l.name, `${li + 1} 樓`), h: num(l.h, 280, 200, 600), nodes: {}, walls: [], openings: [], rooms: [], items: [] }, nm = new Map(), wm = new Map();
    Object.entries(l.nodes || {}).slice(0, 3000).forEach(([k, p], i) => { nm.set(k, 'n' + i); L.nodes['n' + i] = { x: num(p?.x, 0), y: num(p?.y, 0) }; });
    arr(l.walls).forEach((w, i) => { if (!nm.has(w?.a) || !nm.has(w?.b)) return; wm.set(w.id, 'w' + i); const o = { id: 'w' + i, a: nm.get(w.a), b: nm.get(w.b), t: num(w.t, 12, 4, 60) }; if (w.h) o.h = num(w.h, 110, 10, 600); L.walls.push(o); });
    arr(l.openings).forEach((o, i) => { const D = OPENINGS[Object.hasOwn(OPENINGS, o?.type) ? o.type : '']; if (D && wm.has(o.wall)) L.openings.push({ id: 'o' + i, type: o.type, wall: wm.get(o.wall), d: num(o.d, 0), w: num(o.w, D.w, 30, 1000), h: num(o.h, D.h, 20, 600), sill: num(o.sill, D.sill, 0, 500), fx: !!o.fx, fy: !!o.fy }); });
    arr(l.rooms).forEach((r, i) => L.rooms.push({ id: 'r' + i, name: str(r?.name, '房間'), floor: Object.hasOwn(FLOORS, r?.floor) ? r.floor : 'oak', paint: hex(r?.paint, '#f4f1ea'), x: num(r?.x, 0), y: num(r?.y, 0) }));
    arr(l.items).forEach((t, i) => { if (!Object.hasOwn(ITEMS, t?.type)) return; const D = ITEMS[t.type]; L.items.push({ id: 'i' + i, type: t.type, x: num(t.x, 0), y: num(t.y, 0), r: num(t.r, 0, -360, 360), w: num(t.w, D.w, 4, 1500), d: num(t.d, D.d, 2, 1500), h: num(t.h, D.h, 1, 600), z: num(t.z, D.z, 0, 600), c: hex(t.c, D.c) }); });
    M.planarize(L); return L;
  });
  return { v: 1, id: str(src.id, M.uid('p')).replace(/\W/g, '') || M.uid('p'), name: str(src.name, '未命名設計'), levels, cur: num(src.cur, 0, 0, levels.length - 1) | 0 };
}

/* ---------- 儲存 ---------- */
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('hd.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('hd.' + k, JSON.stringify(v)); return true; } catch { return false; } },
  list() { return (this.get('index') || []).filter(e => e && typeof e.id === 'string'); },
  save(doc) { const ok = this.set('doc.' + doc.id, doc); this.set('index', [{ id: doc.id, name: doc.name, t: Date.now() }, ...this.list().filter(e => e.id !== doc.id)]); this.set('last', doc.id); return ok; },
  load(id) { const d = this.get('doc.' + id); try { return d && clean(d); } catch { return null; } },
  drop(id) { try { localStorage.removeItem('hd.doc.' + id); } catch { /* 無痕模式 */ } this.set('index', this.list().filter(e => e.id !== id)); },
};

/* ---------- 狀態 ---------- */
let hist = [], at = -1, view = '2d', v3 = null, cat = 'living', saveT;
const ctx = {
  doc: null, sel: null, tool: 'select', openType: 'door', rooms: [],
  get L() { return this.doc.levels[this.doc.cur]; },
  select(kind, id) { this.sel = kind ? { kind, id } : null; refresh(); if (view === '3d') v3.select(); },
  live() { this.rooms = M.computeRooms(this.L); plan.draw(); inspector(); },
  commit() {
    this.rooms = M.computeRooms(this.L, true);
    const s = JSON.stringify(this.doc);
    if (s !== hist[at]) { hist = hist.slice(Math.max(0, at - 98), at + 1); hist.push(s); at = hist.length - 1; save(); }
    changed();
  },
  restore() { this.doc = JSON.parse(hist[at]); this.rooms = M.computeRooms(this.L); changed(); },
  setTool(t, type) { this.tool = t; if (type) this.openType = type; plan.cancel(); if (t !== 'select') { this.sel = null; if (view === '3d') setView('2d'); sheet(); } refresh(); },
  toast, placeBar,
};
const plan = new Plan2D($('#plan'), ctx);
const find = () => { const { sel, L } = ctx; if (!sel) return null; return ({ item: L.items, open: L.openings, wall: L.walls }[sel.kind] || ctx.rooms).find(o => o.id === sel.id) || null; };

function save() { clearTimeout(saveT); $('#saved').textContent = '儲存中…'; saveT = setTimeout(flush, 350); }
function flush() { clearTimeout(saveT); saveT = 0; $('#saved').textContent = store.save(ctx.doc) ? '已存在此裝置' : '無法儲存，請匯出檔案'; }
addEventListener('pagehide', () => { if (saveT) flush(); });
function changed() { if (ctx.sel && !find()) ctx.sel = null; refresh(); if (view === '3d') v3.build(); }
function refresh() { plan.draw(); inspector(); chrome(); bar(); }
function open(doc, { keep } = {}) {
  if (saveT) flush();
  ctx.doc = doc; ctx.sel = null; hist = []; at = -1; ctx.rooms = M.computeRooms(ctx.L, true);
  hist = [JSON.stringify(doc)]; at = 0; if (keep !== false) save(); ctx.setTool('select'); changed(); plan.fit(); if (v3) { v3.framed = false; if (view === '3d') v3.frame(); }
}
function step(n) { if (hist[at + n] === undefined) return; plan.cancel(); at += n; const cur = ctx.doc.cur; ctx.doc = JSON.parse(hist[at]); ctx.doc.cur = Math.min(cur, ctx.doc.levels.length - 1); ctx.rooms = M.computeRooms(ctx.L); save(); changed(); }

/* ---------- 操作 ---------- */
function addItem(type, p, drop) {
  const it = makeItem(type, Math.round(p.x), Math.round(p.y)), { L } = ctx, D = ITEMS[type];
  if (D.wall && !drop) { const n = M.nearestWall(L, it); if (n) { const l = n.d || 1; it.x = n.q.x + (it.x - n.q.x) / l * 20; it.y = n.q.y + (it.y - n.q.y) / l * 20; } }
  while (!drop && L.items.some(o => Math.hypot(o.x - it.x, o.y - it.y) < 12)) { it.x += 25; it.y += 25; }
  if (D.ceil) it.z = L.h - it.h; else if (D.wall || drop) M.snapItem(L, it, { turn: true });
  it.x = Math.round(it.x * 10) / 10; it.y = Math.round(it.y * 10) / 10;
  L.items.push(it); ctx.tool = 'select'; ctx.sel = { kind: 'item', id: it.id }; ctx.commit();
}
const ACT = {
  del() {
    const { sel, L } = ctx, o = find(); if (!o) return;
    if (sel.kind === 'item') L.items = L.items.filter(i => i !== o);
    if (sel.kind === 'open') L.openings = L.openings.filter(i => i !== o);
    if (sel.kind === 'wall') { M.removeWall(L, o.id); M.planarize(L); }
    if (sel.kind === 'room') {
      const own = o.walls.filter(id => { const w = L.walls.find(w => w.id === id); return M.wallSides(L, w, ctx.rooms).includes(undefined); });
      if (!own.length) return toast('四周的牆都與其他房間共用，請改為刪除其中一道牆來合併房間');
      own.forEach(id => M.removeWall(L, id)); M.planarize(L); L.rooms = L.rooms.filter(r => r.id !== o.id);
    }
    ctx.sel = null; ctx.commit();
  },
  turn() { const o = find(); if (ctx.sel?.kind !== 'item') return; o.r = (Math.floor(o.r / 90) * 90 + 90) % 360; if (!ITEMS[o.type].ceil && !ITEMS[o.type].wall) M.snapItem(ctx.L, o); ctx.commit(); },
  copy() { const o = find(); if (ctx.sel?.kind !== 'item') return; const [ax] = M.axes(o.r), n = { ...o, id: M.uid('i'), x: Math.round(o.x + ax.x * (o.w + 5)), y: Math.round(o.y + ax.y * (o.w + 5)) }; ctx.L.items.push(n); ctx.sel = { kind: 'item', id: n.id }; ctx.commit(); },
  fx() { const o = find(); o.fx = !o.fx; ctx.commit(); }, fy() { const o = find(); o.fy = !o.fy; ctx.commit(); },
  edit() { sheet('insp'); },
};
function resizeRoom(r, ax, val) {
  const { L } = ctx, max = Math.max(...r.poly.map(p => p[ax]));
  const w = r.walls.map(id => L.walls.find(w => w.id === id)).find(w => Math.abs(L.nodes[w.a][ax] - max) < 1 && Math.abs(L.nodes[w.b][ax] - max) < 1); if (!w) return;
  const d = val - (ax === 'x' ? r.box.w : r.box.d);
  M.moveNodes(L, Object.fromEntries(M.chainNodes(L, w).map(id => [id, { ...L.nodes[id], [ax]: L.nodes[id][ax] + d }]))); M.planarize(L);
}
function setField(f, raw) {
  const o = find(), { L, sel } = ctx, k = sel?.kind, v = Math.round(+raw * 10) / 10;
  if (f === 'levelh' || f === 'levelname') { if (f === 'levelname') L.name = raw.trim().slice(0, 20) || L.name; else if (v) { const h = M.clamp(v, 200, 600); L.items.forEach(i => { if (ITEMS[i.type].ceil) i.z = Math.max(0, i.z + h - L.h); }); L.h = h; } return ctx.commit(); }
  if (!o) return;
  if (f === 'name') o.meta.name = raw.trim().slice(0, 20) || o.meta.name;
  else if (!Number.isFinite(v) || raw === '') return inspector();
  else if (k === 'room') resizeRoom(o, f, M.clamp(v, 60, 5000));
  else if (k === 'wall') {
    if (f === 't') o.t = M.clamp(v, 4, 60);
    if (f === 'h') { v >= L.h ? delete o.h : o.h = M.clamp(v, 10, L.h); }
    if (f === 'len') { const g = M.wallGeo(L, o), len = M.clamp(v, 10, 5000); M.moveNodes(L, { [o.b]: { x: g.a.x + g.u.x * len, y: g.a.y + g.u.y * len } }); M.planarize(L); }
  } else if (k === 'open') { o[f] = f === 'sill' ? M.clamp(v, 0, L.h - 20) : f === 'h' ? M.clamp(v, 20, L.h) : v; M.clampOpening(L, o); }
  else { o[f] = f === 'z' ? M.clamp(v, 0, 600) : f === 'r' ? ((v % 360) + 360) % 360 : M.clamp(v, 1, 1500); }
  ctx.commit();
}

/* ---------- 屬性面板 ---------- */
function morph(a, b) { // 就地更新，避免重建時丟失焦點與點擊
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return a.replaceWith(b);
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.nodeName === 'INPUT') a.value = b.getAttribute('value') || '';
  const A = [...a.childNodes], C = [...b.childNodes];
  C.forEach((c, i) => A[i] ? morph(A[i], c) : a.append(c)); A.slice(C.length).forEach(n => n.remove());
}
const field = (f, label, v, cls = '', type = 'number') => `<label class="${cls}">${label}<input id="f-${f}" data-f="${f}" type="${type}" ${type === 'number' ? 'inputmode="decimal" step="any"' : 'maxlength="20"'} value="${esc(type === 'number' ? Math.round(v * 10) / 10 : v)}"></label>`;
const swatches = (list, cur, act) => `<div class="sw">${list.map(c => `<button data-set="${act}" data-v="${c}" style="background:${c}" aria-label="顏色 ${c}" aria-pressed="${c === cur}"></button>`).join('')}</div>`;
function inspector() {
  const { L, sel, rooms, doc } = ctx, o = find(); let h;
  if (!o) {
    const A = rooms.reduce((s, r) => s + r.area, 0);
    h = `<h2>${esc(L.name)}</h2><p class="sub">${rooms.length} 個空間，${L.items.length} 件家具</p>
      <div class="big"><b>${ping(A)}</b><b>${A.toFixed(1)}</b><span>坪（室內淨面積）</span><span>平方公尺</span></div>
      ${rooms.length ? `<h3>空間</h3><ul class="list">${[...rooms].sort((a, b) => b.area - a.area).map(r => `<li><button data-room="${esc(r.id)}"><i style="background-image:url(${floorURL(r.meta.floor)})"></i>${esc(r.meta.name)}<span>${ping(r.area)} 坪</span></button></li>`).join('')}</ul>` : ''}
      <h3>樓層設定</h3><div class="f">${field('levelname', '名稱', L.name, '', 'text')}${field('levelh', '牆高（公分）', L.h)}</div>
      ${doc.levels.length > 1 ? '<div class="row"><button class="btn bad" data-act="dellevel">刪除這一層</button></div>' : ''}
      <h3>操作方式</h3><ul class="tips"><li>用「畫房間」拖曳出空間，或用「畫牆」逐點連成任意形狀</li><li>點家具加入畫面，也可以直接拖到圖上</li><li>拖曳牆面改變房間大小；門窗沿牆滑動</li><li>滾輪或雙指縮放，拖曳空白處平移</li></ul>`;
  } else if (sel.kind === 'room') {
    const m = o.meta;
    h = `<h2>${esc(m.name)}</h2><p class="sub">${ping(o.area)} 坪，${o.area.toFixed(2)} 平方公尺</p>
      <div class="f">${field('name', '名稱', m.name, 'all', 'text')}</div><div class="chips">${PRESETS.map(([n]) => `<button data-set="preset" data-v="${n}" aria-pressed="${n === m.name}">${n}</button>`).join('')}</div>
      ${o.rect ? `<h3>淨尺寸（公分）</h3><div class="f">${field('x', '寬', o.box.w)}${field('y', '深', o.box.d)}</div>` : ''}
      <h3>地板</h3><div class="sw fl">${Object.entries(FLOORS).map(([id, f]) => `<button data-set="floor" data-v="${id}" aria-pressed="${id === m.floor}"><i style="background-image:url(${floorURL(id)})"></i>${f.name}</button>`).join('')}</div>
      <h3>牆面油漆</h3>${swatches(PAINTS, m.paint, 'paint')}<div class="row"><button class="btn bad" data-act="del">刪除房間</button></div>`;
  } else if (sel.kind === 'wall') {
    h = `<h2>牆</h2><p class="sub">拖曳可平移，拖曳端點可改變角度</p><div class="f">${field('len', '長度（公分）', M.wallGeo(L, o).len)}${field('t', '厚度（公分）', o.t)}${field('h', '高度（公分）', o.h || L.h)}</div>
      <div class="chips"><button data-set="low" data-v="${L.h}" aria-pressed="${!o.h}">全高牆</button><button data-set="low" data-v="110" aria-pressed="${o.h === 110}">矮牆／女兒牆</button></div>
      <h3>在這道牆加上</h3><div class="chips">${Object.entries(OPENINGS).map(([id, p]) => `<button data-set="addopen" data-v="${id}">${p.name}</button>`).join('')}</div><div class="row"><button class="btn bad" data-act="del">刪除牆</button></div>`;
  } else if (sel.kind === 'open') {
    h = `<h2>${OPENINGS[o.type].name}</h2><p class="sub">沿著牆拖曳，也能拖到別面牆</p><div class="f">${field('w', '寬（公分）', o.w)}${field('h', '高（公分）', o.h)}${field('sill', '離地（公分）', o.sill)}</div>
      <h3>樣式</h3><div class="chips">${Object.entries(OPENINGS).map(([id, p]) => `<button data-set="otype" data-v="${id}" aria-pressed="${id === o.type}">${p.name}</button>`).join('')}</div>
      ${/door|entry|double/.test(o.type) ? '<div class="row"><button class="btn" data-act="fx">左右翻轉</button><button class="btn" data-act="fy">內外翻轉</button></div>' : ''}<div class="row"><button class="btn bad" data-act="del">刪除</button></div>`;
  } else {
    const D = ITEMS[o.type];
    h = `<h2>${D.name}</h2><p class="sub">拖曳移動，靠近牆面會自動貼齊</p><div class="f">${field('w', '寬（公分）', o.w)}${field('d', '深（公分）', o.d)}${field('h', '高（公分）', o.h)}${field('z', '離地（公分）', o.z)}${field('r', '角度', o.r)}</div>
      <h3>顏色</h3>${swatches([...new Set([D.c, ...COLORS])], o.c, 'color')}
      <div class="row"><button class="btn" data-act="turn">轉 90°</button><button class="btn" data-act="copy">複製</button><button class="btn bad" data-act="del">刪除</button></div>${o.w !== D.w || o.d !== D.d || o.h !== D.h ? '<div class="row"><button class="btn" data-act="orig">恢復原始尺寸</button></div>' : ''}`;
  }
  const n = document.createElement('div'); n.id = 'props'; n.innerHTML = h.replace(/>\s+</g, '><'); morph($('#props'), n);
}
ACT.orig = () => { const o = find(), { w, d, h } = ITEMS[o.type]; Object.assign(o, { w, d, h }); ctx.commit(); };
ACT.dellevel = () => { const { doc } = ctx; if (doc.levels.length < 2) return; const n = ctx.L.name; doc.levels.splice(doc.cur, 1); doc.cur = Math.max(0, doc.cur - 1); ctx.sel = null; ctx.commit(); toast(`已刪除 ${n}，可按復原取回`); };
const SET = {
  floor: v => { find().meta.floor = v; }, paint: v => { find().meta.paint = v; }, color: v => { find().c = v; },
  preset: v => { const m = find().meta, p = PRESETS.find(p => p[0] === v), n = ctx.L.rooms.filter(r => r !== m && r.name.replace(/ \d+$/, '') === v).length; m.name = n ? `${v} ${n + 1}` : v; m.floor = p[1]; },
  low: v => { const w = find(); +v >= ctx.L.h ? delete w.h : w.h = +v; },
  otype: v => { const o = find(), D = OPENINGS[v]; Object.assign(o, { type: v, w: D.w, h: D.h, sill: D.sill }); M.clampOpening(ctx.L, o); },
  addopen: v => { const w = find(), g = M.wallGeo(ctx.L, w), m = { x: (g.a.x + g.b.x) / 2, y: (g.a.y + g.b.y) / 2 }; ctx.openType = v; plan.placeOpen(m); return true; },
};
$('#props').parentElement.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act) ACT[b.dataset.act](); else if (b.dataset.room) ctx.select('room', b.dataset.room);
  else if (b.dataset.set && find()) { if (!SET[b.dataset.set](b.dataset.v)) ctx.commit(); }
});
$('#insp').addEventListener('change', e => { if (e.target.dataset.f) setField(e.target.dataset.f, e.target.value); });
$('#insp').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.f) e.target.blur(); });

/* ---------- 浮動工具列、工具、目錄 ---------- */
function bar() {
  const k = ctx.sel?.kind, o = k && find(), el = $('#bar'), B = (a, i, l, c = '') => `<button data-act="${a}" class="${c}" aria-label="${l}" title="${l}">${icon(i)}</button>`;
  el.hidden = !o; if (!o) return;
  const door = k === 'open' && /door|entry|double/.test(o.type);
  const h = (k === 'item' ? B('turn', 'turn', '轉 90°') + B('copy', 'copy', '複製') : '') + (door ? B('fx', 'fx', '左右翻轉') + B('fy', 'fy', '內外翻轉') : '') + B('edit', 'edit', '編輯屬性', 'mob') + (k === 'room' ? '' : B('del', 'del', '刪除', 'bad'));
  if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  if (k === 'room' && !matchMedia('(max-width:860px)').matches) el.hidden = true;
  placeBar();
}
function placeBar() {
  const el = $('#bar'), o = !el.hidden && find(); if (!o) return;
  const k = ctx.sel.kind, st = $('#stage'); let p;
  const mid = k === 'item' ? o : k === 'room' ? o.c : (() => { const w = k === 'wall' ? o : ctx.L.walls.find(w => w.id === o.wall), g = M.wallGeo(ctx.L, w), d = k === 'wall' ? g.len / 2 : o.d; return { x: g.a.x + g.u.x * d, y: g.a.y + g.u.y * d }; })();
  if (view === '3d') { p = v3.mode === 'orbit' && v3.screenOf({ ...mid, z: k === 'item' ? o.z : 0, h: k === 'item' ? o.h : k === 'room' ? 0 : ctx.L.h }); if (!p) return void (el.style.visibility = 'hidden'); p.y -= 56; }
  else { p = plan.toScreen(mid); p.y -= (k === 'item' ? M.support(o, { x: 0, y: 1 }) * plan.v.k : k === 'open' ? 34 : 24) + (k === 'item' ? 58 : 46); }
  el.style.visibility = '';
  const W = el.offsetWidth; el.style.transform = `translate(${Math.round(M.clamp(p.x - W / 2, 28, Math.max(28, st.clientWidth - W - 8)))}px,${Math.round(M.clamp(p.y, 28, st.clientHeight - 60))}px)`;
}
$('#bar').addEventListener('click', e => { const b = e.target.closest('button'); if (b && find()) ACT[b.dataset.act](); });

const HINT = { room: '按住拖曳畫出房間，或點一下放置 3.6 × 3 公尺的房間', wall: '逐點點擊畫牆，回到起點即封閉；Esc 或雙擊結束', tape: '拖曳量測距離', open: '移到牆上點一下放置' };
function chrome() {
  const { doc, tool } = ctx;
  if (document.activeElement !== $('#name')) $('#name').value = doc.name; document.title = doc.name + '｜房屋設計';
  $('#undo').disabled = at <= 0; $('#redo').disabled = at >= hist.length - 1;
  $('#plan').dataset.tool = tool; $('#hint').textContent = view === '2d' ? HINT[tool] || '' : '';
  $$('#tools [data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool));
  $$('#grid [data-open]').forEach(b => b.setAttribute('aria-pressed', tool === 'open' && b.dataset.open === ctx.openType));
  const f = doc.levels.map((l, i) => `<button data-l="${i}" aria-pressed="${i === doc.cur}">${esc(l.name)}</button>`).join('') + (doc.levels.length < 6 ? '<button data-l="add" title="在上方新增一層">＋樓層</button>' : '');
  if ($('#floors').dataset.h !== f) { $('#floors').dataset.h = f; $('#floors').innerHTML = f; }
}
$('#tools').innerHTML = [['select', '選取', 'V'], ['room', '畫房間', 'B'], ['wall', '畫牆', 'W'], ['tape', '量尺', 'T']].map(([t, n, k]) => `<button data-tool="${t}" title="${n} (${k})">${icon(t)}${n}</button>`).join('') + `<button class="mob" data-sheet="cat">${icon('sofa')}家具</button><button class="mob" data-sheet="insp">${icon('edit')}屬性</button>`;
$('#tools').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tool) ctx.setTool(b.dataset.tool); else sheet($('#' + b.dataset.sheet).classList.contains('open') ? '' : b.dataset.sheet); });
function sheet(id) { for (const s of ['cat', 'insp']) $('#' + s).classList.toggle('open', s === id); }
$$('[data-close]').forEach(b => { b.innerHTML = icon('x'); b.onclick = () => sheet(); });
$('#floors').addEventListener('click', e => {
  const l = e.target.dataset.l; if (!l) return; const { doc } = ctx; plan.cancel(); ctx.sel = null;
  if (l === 'add') { // 新樓層沿用目前這層的外牆輪廓
    const src = ctx.L, L = M.newLevel(`${doc.cur + 2} 樓`); L.h = src.h; L.nodes = structuredClone(src.nodes);
    L.walls = src.walls.filter(w => !w.h && M.wallSides(src, w, ctx.rooms).filter(r => !r || r.walls.some(id => src.walls.find(w => w.id === id).h)).length === 1).map(w => ({ ...w }));
    M.planarize(L); doc.levels.splice(doc.cur + 1, 0, L); doc.cur++; doc.levels.forEach((l, i) => { if (/^\d+ 樓$/.test(l.name)) l.name = `${i + 1} 樓`; });
    ctx.commit(); toast(`已新增 ${L.name}，沿用下層外牆`);
  } else { doc.cur = +l; ctx.rooms = M.computeRooms(ctx.L); save(); changed(); }
  if (v3) { v3.framed = false; if (view === '3d') v3.frame(); }
});

const thumb = {};
function catalog() {
  const q = $('#q').value.trim().toLowerCase();
  $('#tabs').innerHTML = CATS.map(([id, n]) => `<button data-c="${id}" aria-pressed="${!q && id === cat}">${n}</button>`).join('');
  const opens = Object.entries(OPENINGS).filter(([, o]) => q ? o.name.includes(q) : cat === 'open'), items = Object.values(ITEMS).filter(p => q ? p.name.toLowerCase().includes(q) || CATS.find(c => c[0] === p.cat)[1].includes(q) : p.cat === cat);
  $('#grid').innerHTML = opens.map(([id, o]) => `<button data-open="${id}"><svg viewBox="-125 -62 250 190">${`<style>#grid .gap{fill:#fff}#grid .jamb,#grid .leaf{stroke:#23262b;stroke-width:4;fill:none}#grid .swing{stroke:#6b7077;stroke-width:2;fill:none}#grid .glass{stroke:#2f7fa8;stroke-width:3;fill:none}#grid .dash{stroke:#6b7077;stroke-width:2;stroke-dasharray:6 5}</style>`}<path d="M-125-8H125V8H-125z" fill="#23262b"/>${openingSymbol({ ...o, type: id }, 16)}</svg>${o.name}<small>${o.w}×${o.h}</small></button>`).join('')
    + items.map(p => { const m = Math.max(p.w, p.d) * .56; return `<button data-item="${p.id}">${thumb[p.id] ? `<img src="${thumb[p.id]}" alt="">` : `<svg viewBox="${-m} ${-m} ${2 * m} ${2 * m}">${symbol(p.id && { ...p, type: p.id })}</svg>`}${p.name}<small>${p.w}×${p.d}</small></button>`; }).join('') || '<p>找不到符合的家具，換個關鍵字試試。</p>';
  chrome();
}
$('#q').addEventListener('input', catalog);
$('#tabs').addEventListener('click', e => { const c = e.target.dataset.c; if (c) { cat = c; $('#q').value = ''; catalog(); $('#grid').scrollTop = 0; } });
let drag = null, skipClick = false;
$('#grid').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || skipClick) return;
  if (b.dataset.open) return ctx.setTool('open', b.dataset.open);
  sheet(); addItem(b.dataset.item, (view === '3d' ? v3 : plan).center());
});
$('#grid').addEventListener('pointerdown', e => { const b = e.target.closest('button'); skipClick = false; if (b && e.pointerType === 'mouse' && !e.button) { e.preventDefault(); drag = { b, x: e.clientX, y: e.clientY }; } });
addEventListener('pointermove', e => {
  if (!drag) return; if (!drag.el) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; drag.el = drag.b.querySelector('img,svg').cloneNode(true); drag.el.classList.add('drag'); document.body.append(drag.el); }
  drag.el.style.left = e.clientX + 'px'; drag.el.style.top = e.clientY + 'px';
  if (drag.b.dataset.open && view === '2d') { ctx.openType = drag.b.dataset.open; plan.hoverOpen(plan.toPlan(e.clientX, e.clientY)); plan.draw(); }
});
addEventListener('pointerup', e => {
  const d = drag; drag = null; if (!d?.el) return; d.el.remove(); skipClick = true; plan.ghost = null;
  if (!document.elementFromPoint(e.clientX, e.clientY)?.closest('#stage')) return plan.draw();
  const p = (view === '3d' ? v3 : plan).toPlan(e.clientX, e.clientY); if (!p) return;
  if (d.b.dataset.open) { ctx.openType = d.b.dataset.open; plan.placeOpen(p); } else addItem(d.b.dataset.item, p, true);
});

/* ---------- 2D / 3D ---------- */
let loading;
const load3D = () => loading ||= import('./view3d.js').then(m => { v3 = new m.View3D($('#gl'), ctx); return m; });
async function setView(v) {
  if (v === '3d' && !v3) { toast('正在準備 3D…'); try { await load3D(); } catch (e) { console.error(e); loading = null; return toast('這個瀏覽器無法啟用 3D（需要 WebGL）'); } }
  if (v === '2d' && v3) v3.setMode('orbit');
  view = v; if (v === '3d' && ctx.tool !== 'select') { ctx.tool = 'select'; plan.cancel(); }
  $('#three').hidden = $('#ctl3').hidden = v !== '3d'; $('#plan').toggleAttribute('hidden', v === '3d'); $('#pad').hidden = true;
  $('#v2').setAttribute('aria-pressed', v === '2d'); $('#v3').setAttribute('aria-pressed', v === '3d');
  if (v3) v3.show(v === '3d'); if (v === '3d') ctl3(); refresh();
}
function ctl3() {
  const seg = (n, list, cur) => `<div class="seg" role="group">${list.map(([v, l]) => `<button data-${n}="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`, H = v3.hour;
  $('#ctl3').innerHTML = seg('mode', [['orbit', '俯瞰'], ['walk', '走進去']], v3.mode) + (v3.mode === 'orbit' ? seg('cut', [['auto', '自動透視'], ['full', '全牆'], ['low', '矮牆']], v3.cut) : '')
    + `<label><span id="clock">${clock(H)}</span><input id="hour" type="range" min="5" max="21" step=".25" value="${H}" aria-label="一天中的時間"></label>`;
  $('#pad').hidden = v3.mode !== 'walk' || !matchMedia('(pointer:coarse)').matches; $('#zoom').hidden = false;
}
const clock = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
$('#ctl3').addEventListener('click', e => { const d = e.target.dataset; if (d.mode) { ctx.select(null); v3.setMode(d.mode); if (d.mode === 'walk') toast(matchMedia('(pointer:coarse)').matches ? '拖曳畫面轉頭，用方向鍵走動' : '拖曳滑鼠轉頭，W A S D 或方向鍵走動'); } else if (d.cut) { v3.cut = d.cut; v3.build(); } else return; ctl3(); });
$('#ctl3').addEventListener('input', e => { v3.light(+e.target.value); $('#clock').textContent = clock(+e.target.value); });
$('#pad').addEventListener('pointerdown', e => { const m = e.target.dataset.m; if (m) { e.preventDefault(); e.target.setPointerCapture(e.pointerId); v3.key(m, true); } });
for (const t of ['pointerup', 'pointercancel']) $('#pad').addEventListener(t, e => { if (e.target.dataset.m) v3.key(e.target.dataset.m, false); });
$('#v2').onclick = () => setView('2d'); $('#v3').onclick = () => setView('3d');
$$('#zoom button').forEach(b => { b.innerHTML = icon(b.dataset.z); });
$('#zoom').addEventListener('click', e => {
  const z = e.target.closest('button')?.dataset.z; if (!z) return;
  if (view === '2d') z === 'fit' ? plan.fit() : plan.zoom(z === 'in' ? 1.3 : 1 / 1.3);
  else if (z === 'fit') { if (v3.mode === 'walk') { v3.setMode('orbit'); ctl3(); } v3.frame(); } else if (v3.mode === 'walk') { v3.step(z === 'in' ? 50 : -50, 0); v3.wake(); } else { v3.cam.position.lerp(v3.oc.target, z === 'in' ? .2 : -.25); v3.oc.update(); v3.wake(); }
});

/* ---------- 檔案、分享 ---------- */
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2800); }
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name.replace(/[\\/:*?"<>|]/g, '_'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const b64 = u => { let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const pipe = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer());
const pack = async d => b64(await pipe(new TextEncoder().encode(JSON.stringify(clean(structuredClone(d)))), new CompressionStream('deflate-raw')));
const unpack = async s => clean(JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw')))));
async function share() {
  const url = location.origin + location.pathname + '#d=' + await pack(ctx.doc);
  dialog(`<h2>分享這個設計</h2><p>連結本身就包含整份設計，對方打開後會得到自己的副本，不會改到你的版本。</p><input id="link" readonly value="${esc(url)}" aria-label="分享連結"><div class="row"><button class="btn main" id="cp">複製連結</button></div>`);
  $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(url); $('#cp').textContent = '已複製'; } catch { $('#link').select(); $('#cp').textContent = '請手動複製選取的文字'; } };
}
function dialog(html) { const d = $('#dlg'); d.innerHTML = html + '<div class="row"><button class="btn" id="dx">關閉</button></div>'; $('#dx').onclick = () => d.close(); if (!d.open) d.showModal(); }
$('#dlg').addEventListener('click', e => { if (e.target === $('#dlg')) $('#dlg').close(); });
function preview(doc) {
  const L = doc.levels[0], b = M.bounds(L) || { x: 0, y: 0, w: 600, d: 420 }, S = M.wallShapes(L), P = l => l.map(p => `${p.x},${p.y}`).join(' ');
  return `<svg viewBox="${b.x - 20} ${b.y - 20} ${b.w + 40} ${b.d + 40}" aria-hidden="true">${M.computeRooms(L).map(r => `<polygon points="${P(r.poly)}" fill="${{ grass: '#a9c98f', deck: '#c9a883', mosaic: '#c3dde2', tile: '#eceeed', grey: '#d3d6d7', walnut: '#c79f7d', ash: '#e4ddd2', terrazzo: '#e6e2da' }[r.meta.floor] || '#ecd6b3'}"/>`).join('')}${L.items.map(i => `<rect x="${-i.w / 2}" y="${-i.d / 2}" width="${i.w}" height="${i.d}" rx="6" fill="#fff" fill-opacity=".75" stroke="#6b7077" stroke-width="4" transform="translate(${i.x} ${i.y}) rotate(${i.r})"/>`).join('')}${Object.values(S).map(s => `<polygon points="${P(M.wallPoly(s))}" fill="#23262b"/>`).join('')}${L.walls.length ? '' : '<path d="M150 90h300v240H330M150 90v240h90" fill="none" stroke="#9aa0a6" stroke-width="8" stroke-dasharray="22 16"/>'}</svg>`;
}
function newDialog() {
  const T0 = TEMPLATES.map(t => ({ ...t, doc: t.make() }));
  dialog(`<h2>新設計</h2><p>挑一個起點，之後每面牆、每件家具都能改。目前的設計會留在「我的設計」。</p><div class="tpl">${T0.map((t, i) => `<button data-i="${i}">${preview(t.doc)}<b>${t.name}</b><small>${t.note}</small></button>`).join('')}</div>`);
  $('.tpl').onclick = e => { const b = e.target.closest('button'); if (b) { $('#dlg').close(); setView('2d'); open(T0[b.dataset.i].doc); if (b.dataset.i == T0.length - 1) ctx.setTool('room'); } };
}
function docsDialog() {
  if (saveT) flush(); const l = store.list();
  dialog(`<h2>我的設計</h2><p>設計存在這台裝置的瀏覽器裡。要換裝置或備份，請用「匯出設計檔」。</p><ul class="docs">${l.map(d => `<li><button class="open" data-id="${esc(d.id)}">${esc(d.name)}<small>${d.id === ctx.doc.id ? '編輯中' : new Date(d.t).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}</small></button>${d.id === ctx.doc.id ? '' : `<button class="btn bad" data-rm="${esc(d.id)}">刪除</button>`}</li>`).join('')}</ul>`);
  $('.docs').onclick = e => {
    const { id, rm } = e.target.closest('button')?.dataset || {};
    if (rm) { if (e.target.dataset.sure) { store.drop(rm); docsDialog(); } else { e.target.dataset.sure = 1; e.target.textContent = '確定刪除？'; } }
    if (id) { const d = store.load(id); if (!d) return toast('這份設計已損毀，無法開啟'); $('#dlg').close(); open(d); }
  };
}
const MENU = [
  ['new', '新設計／範本', newDialog], ['folder', '我的設計', docsDialog], null,
  ['img', '下載平面圖 PNG', async () => { const b = await plan.png(); b ? download(b, ctx.doc.name + ' 平面圖.png') : toast('圖上還沒有牆'); }],
  ['img', '下載 3D 畫面 PNG', async () => { if (view !== '3d') { await setView('3d'); if (!v3) return; await new Promise(r => setTimeout(r, 300)); } download(await v3.png(), ctx.doc.name + ' 3D.png'); }], null,
  ['down', '匯出設計檔', () => download(new Blob([JSON.stringify(ctx.doc)], { type: 'application/json' }), ctx.doc.name + '.json')], ['up', '匯入設計檔', () => $('#pick').click()], ['link', '分享連結', share], null,
  ['help', '快捷鍵', () => dialog('<h2>快捷鍵</h2><p>V 選取　B 畫房間　W 畫牆　T 量尺<br>R 轉 90°　Ctrl+D 複製　Delete 刪除<br>方向鍵微調 1 公分，加 Shift 為 10 公分<br>Ctrl+Z 復原　Ctrl+Y 重做　F 顯示全部　Tab 切換平面與 3D<br>拖曳時按住 Alt 暫停吸附，旋轉時按住 Shift 可自由角度</p>')],
];
$('#menu').innerHTML = MENU.map((m, i) => m ? `<button role="menuitem" data-i="${i}">${icon(m[0])}${m[1]}</button>` : '<hr>').join('');
const menu = on => { $('#menu').hidden = !on; $('#file').setAttribute('aria-expanded', on); };
$('#file').onclick = () => menu($('#menu').hidden);
$('#menu').onclick = e => { const b = e.target.closest('button'); if (b) { menu(false); MENU[b.dataset.i][2](); } };
addEventListener('pointerdown', e => { if (!e.target.closest('#menu,#file')) menu(false); }, true);
$('#share').onclick = share; $('#undo').innerHTML = icon('undo'); $('#redo').innerHTML = icon('redo'); $('#undo').onclick = () => step(-1); $('#redo').onclick = () => step(1);
$('#name').addEventListener('change', e => { ctx.doc.name = e.target.value.trim() || '未命名設計'; ctx.commit(); });
$('#name').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
$('#pick').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = clean(JSON.parse(await f.text())); d.id = M.uid('p'); open(d); toast('已匯入 ' + d.name); } catch { toast('讀不懂這個檔案，請選擇從這裡匯出的 .json 設計檔'); } };

/* ---------- 鍵盤 ---------- */
const WALK = { w: 'f', arrowup: 'f', s: 'b', arrowdown: 'b', a: 'l', arrowleft: 'l', d: 'r', arrowright: 'r' };
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea') || $('#dlg').open) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey, walk = view === '3d' && v3.mode === 'walk';
  if (mod && k === 'z') { e.preventDefault(); return step(e.shiftKey ? 1 : -1); } if (mod && k === 'y') { e.preventDefault(); return step(1); }
  if (mod && k === 'd') { e.preventDefault(); return ACT.copy(); } if (mod) return;
  if (walk && WALK[k]) { e.preventDefault(); return v3.key(WALK[k], true); }
  if (k === ' ' && !e.target.closest('button')) { plan.space = true; return e.preventDefault(); }
  if (k === 'escape') { menu(false); if (walk) { v3.setMode('orbit'); return ctl3(); } if (!plan.cancel()) { ctx.tool === 'select' ? ctx.select(null) : ctx.setTool('select'); } return; }
  if (k === 'enter' && plan.chain) return plan.endChain();
  if (k === 'delete' || k === 'backspace') { e.preventDefault(); return ACT.del(); }
  if (k === 'tab' && e.target === document.body) { e.preventDefault(); return setView(view === '2d' ? '3d' : '2d'); }
  if (k === 'r') return ACT.turn(); if (k === 'f') return $('#zoom [data-z=fit]').click();
  const t = { v: 'select', b: 'room', w: 'wall', t: 'tape' }[k]; if (t) return ctx.setTool(t);
  const d = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] }[k];
  if (d && ctx.sel?.kind === 'item') { e.preventDefault(); const o = find(), s = e.shiftKey ? 10 : 1; o.x += d[0] * s; o.y += d[1] * s; ctx.commit(); }
});
addEventListener('keyup', e => { if (e.key === ' ') plan.space = false; const w = WALK[e.key.toLowerCase()]; if (w && v3) v3.key(w, false); });
addEventListener('blur', () => { plan.space = false; if (v3) v3.keys = {}; });

/* ---------- 啟動 ---------- */
async function fromHash() {
  const m = location.hash.match(/^#d=([\w-]+)/); if (!m) return false;
  history.replaceState(null, '', location.pathname + location.search);
  try { const d = await unpack(m[1]); d.id = M.uid('p'); open(d); toast('已開啟分享的設計，這是你的副本'); return true; } catch { toast('分享連結不完整，無法開啟'); return false; }
}
addEventListener('hashchange', fromHash);
open(store.load(store.get('last')) || TEMPLATES[0].make());
catalog();
fromHash();
// 閒置時預載 3D 並算出目錄縮圖
const idle = window.requestIdleCallback || (f => setTimeout(f, 600));
idle(() => import('./view3d.js').then(m => m.thumbnails(Object.values(ITEMS), (id, url) => { thumb[id] = url; const s = $(`#grid [data-item="${id}"] svg`); if (s) s.outerHTML = `<img src="${url}" alt="">`; })).catch(() => { /* 沒有 WebGL 時沿用平面圖例 */ }));

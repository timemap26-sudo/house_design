// 幾何核心：牆體圖、房間偵測、斜接牆角、吸附。單位一律為公分，y 軸向下。
export const SLAB = 15;
export const PING = 3.305785; // 1 坪 = 3.3058 m²

let seq = 0;
export const uid = (p = 'i') => p + Date.now().toString(36) + (seq++).toString(36);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const nrm = u => ({ x: -u.y, y: u.x });
const cross = (a, b) => a.x * b.y - a.y * b.x;
const off = (p, n, h) => ({ x: p.x + n.x * h, y: p.y + n.y * h });

export function newLevel(name = '1 樓') {
  return { id: uid('l'), name, h: 280, nodes: {}, walls: [], openings: [], rooms: [], items: [] };
}

export function wallGeo(L, w) {
  const a = L.nodes[w.a], b = L.nodes[w.b];
  const len = dist(a, b) || 1e-6;
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  return { a, b, len, u, n: nrm(u) };
}

export function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1e-9;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1);
  const q = { x: a.x + dx * t, y: a.y + dy * t };
  return { d: dist(p, q), t, q };
}

export function nearestWall(L, p, max = Infinity) {
  let best = null;
  for (const w of L.walls) {
    const g = wallGeo(L, w), s = segDist(p, g.a, g.b);
    if (s.d < max && (!best || s.d < best.d)) best = { w, g, d: s.d, at: s.t * g.len, q: s.q };
  }
  return best;
}

/* ---------- 牆體編輯 ---------- */

const degree = L => {
  const m = {};
  for (const w of L.walls) { (m[w.a] ||= []).push(w); (m[w.b] ||= []).push(w); }
  return m;
};

function splitWall(L, w, id) {
  const len1 = dist(L.nodes[w.a], L.nodes[id]);
  const w2 = { ...w, id: uid('w'), a: id };
  w.b = id;
  L.walls.push(w2);
  for (const o of L.openings) if (o.wall === w.id && o.d > len1) { o.wall = w2.id; o.d -= len1; }
}

// 把牆整理成平面圖：合併端點、在交點切開、移除重疊、接回多餘的共線節點
export function planarize(L) {
  const EPS = 3;
  for (let pass = 0; pass < 60; pass++) {
    let changed = false;
    const ids = Object.keys(L.nodes);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = L.nodes[ids[i]], b = L.nodes[ids[j]];
      if (a && b && dist(a, b) < EPS) {
        for (const w of L.walls) { if (w.a === ids[j]) w.a = ids[i]; if (w.b === ids[j]) w.b = ids[i]; }
        delete L.nodes[ids[j]]; changed = true;
      }
    }
    // 去除零長度與重複牆
    const seen = new Map();
    L.walls = L.walls.filter(w => {
      if (w.a === w.b) { changed = true; return false; }
      const k = [w.a, w.b].sort().join('|'), k0 = seen.get(k);
      if (!k0) { seen.set(k, w); return true; }
      const len = dist(L.nodes[w.a], L.nodes[w.b]), rev = k0.a !== w.a;
      for (const o of L.openings) if (o.wall === w.id) {
        o.wall = k0.id;
        if (rev) { o.d = len - o.d; o.fx = !o.fx; o.fy = !o.fy; }
      }
      k0.t = Math.max(k0.t, w.t); if (!w.h) delete k0.h; changed = true;
      return false;
    });
    // 節點落在牆上 → 切開
    for (const w of [...L.walls]) for (const id in L.nodes) {
      if (id === w.a || id === w.b) continue;
      const s = segDist(L.nodes[id], L.nodes[w.a], L.nodes[w.b]);
      if (s.d < EPS && s.t > 0 && s.t < 1) { splitWall(L, w, id); changed = true; }
    }
    // 交叉 → 切開
    outer: for (let i = 0; i < L.walls.length; i++) for (let j = i + 1; j < L.walls.length; j++) {
      const p = L.walls[i], q = L.walls[j];
      if (p.a === q.a || p.a === q.b || p.b === q.a || p.b === q.b) continue;
      const a = L.nodes[p.a], b = L.nodes[p.b], c = L.nodes[q.a], d = L.nodes[q.b];
      const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y }, den = cross(r, s);
      if (Math.abs(den) < 1e-6) continue;
      const ac = { x: c.x - a.x, y: c.y - a.y }, t = cross(ac, s) / den, u = cross(ac, r) / den;
      if (t <= 0 || t >= 1 || u <= 0 || u >= 1) continue;
      const id = uid('n');
      L.nodes[id] = { x: a.x + r.x * t, y: a.y + r.y * t };
      splitWall(L, p, id); splitWall(L, q, id); changed = true;
      break outer;
    }
    if (!changed) break;
  }
  // 接回共線節點
  for (let again = true; again;) {
    again = false;
    const deg = degree(L);
    for (const id in L.nodes) {
      const ws = deg[id];
      if (!ws) { delete L.nodes[id]; continue; }
      if (ws.length !== 2 || ws[0].t !== ws[1].t || ws[0].h !== ws[1].h) continue;
      const [p, q] = ws, pa = p.a === id ? p.b : p.a, qa = q.a === id ? q.b : q.a;
      const P = L.nodes[pa], Q = L.nodes[qa], N = L.nodes[id];
      if (pa === qa || segDist(N, P, Q).d > 0.5) continue;
      const world = L.openings.filter(o => o.wall === p.id || o.wall === q.id).map(o => {
        const g = wallGeo(L, o.wall === p.id ? p : q);
        return { o, pt: off(g.a, g.u, o.d), u: g.u };
      });
      const nw = { ...p, a: pa, b: qa };
      L.walls = L.walls.filter(w => w !== p && w !== q); L.walls.push(nw);
      delete L.nodes[id];
      const g = wallGeo(L, nw);
      for (const { o, pt, u } of world) {
        o.wall = nw.id; o.d = dist(g.a, pt);
        if (u.x * g.u.x + u.y * g.u.y < 0) { o.fx = !o.fx; o.fy = !o.fy; }
      }
      again = true; break;
    }
  }
  const alive = new Set(L.walls.map(w => w.id));
  L.openings = L.openings.filter(o => alive.has(o.wall));
  L.openings.forEach(o => clampOpening(L, o));
}

export function clampOpening(L, o) {
  const w = L.walls.find(w => w.id === o.wall); if (!w) return;
  const { len } = wallGeo(L, w), m = w.t / 2 + 2;
  o.w = clamp(o.w, 30, Math.max(30, len - 2 * m));
  const lo = m + o.w / 2, hi = len - m - o.w / 2;
  o.d = lo > hi ? len / 2 : clamp(o.d, lo, hi);
}

export function addWall(L, p, q, t = 12) {
  if (dist(p, q) < 5) return null;
  const a = uid('n'), b = uid('n');
  L.nodes[a] = { x: p.x, y: p.y }; L.nodes[b] = { x: q.x, y: q.y };
  const w = { id: uid('w'), a, b, t };
  L.walls.push(w);
  return w;
}

export function addRect(L, x, y, w, d, t = 12) {
  const c = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map(([x, y]) => ({ x, y }));
  c.forEach((p, i) => addWall(L, p, c[(i + 1) % 4], t));
}

export function removeWall(L, id) {
  L.walls = L.walls.filter(w => w.id !== id);
  L.openings = L.openings.filter(o => o.wall !== id);
}

// 與指定牆共線且相連的所有節點（拖曳時一起移動，避免牆歪掉）
export function chainNodes(L, wall) {
  const { u } = wallGeo(L, wall), deg = degree(L), out = new Set([wall.a, wall.b]), todo = [wall.a, wall.b];
  while (todo.length) {
    const id = todo.pop();
    for (const w of deg[id] || []) {
      if (Math.abs(cross(wallGeo(L, w).u, u)) > 0.01) continue;
      for (const k of [w.a, w.b]) if (!out.has(k)) { out.add(k); todo.push(k); }
    }
  }
  return [...out];
}

// 移動節點，同時讓門窗留在原本的世界座標
export function moveNodes(L, pos) {
  const keep = L.openings.map(o => {
    const w = L.walls.find(w => w.id === o.wall), g = wallGeo(L, w);
    return { o, w, pt: off(g.a, g.u, o.d), whole: pos[w.a] && pos[w.b] };
  });
  for (const id in pos) L.nodes[id] = { x: pos[id].x, y: pos[id].y };
  for (const { o, w, pt, whole } of keep) {
    if (whole) continue;
    const g = wallGeo(L, w);
    o.d = clamp((pt.x - g.a.x) * g.u.x + (pt.y - g.a.y) * g.u.y, 0, g.len);
  }
}

/* ---------- 斜接牆角 ---------- */

function meet(p1, d1, p2, d2) {
  const den = cross(d1, d2);
  if (Math.abs(den) < 0.02) return null;
  const t = cross({ x: p2.x - p1.x, y: p2.y - p1.y }, d2) / den;
  return { x: p1.x + d1.x * t, y: p1.y + d1.y * t };
}

// 回傳每道牆的四個角點：Ap/Am 為 a 端 ±n 側，Bp/Bm 為 b 端
export function wallShapes(L) {
  const out = {}, at = {};
  for (const w of L.walls) {
    const g = wallGeo(L, w), h = w.t / 2;
    out[w.id] = { w, g, h, Ap: off(g.a, g.n, h), Am: off(g.a, g.n, -h), Bp: off(g.b, g.n, h), Bm: off(g.b, g.n, -h) };
    (at[w.a] ||= []).push({ s: out[w.id], u: g.u, h, end: 'A' });
    (at[w.b] ||= []).push({ s: out[w.id], u: { x: -g.u.x, y: -g.u.y }, h, end: 'B' });
  }
  for (const id in at) {
    const list = at[id], p = L.nodes[id];
    if (list.length < 2) continue;
    list.sort((a, b) => Math.atan2(a.u.y, a.u.x) - Math.atan2(b.u.y, b.u.x));
    list.forEach((i, k) => {
      const j = list[(k + 1) % list.length];
      const c = meet(off(p, nrm(i.u), i.h), i.u, off(p, nrm(j.u), -j.h), j.u);
      if (!c || dist(c, p) > 4 * Math.max(i.h, j.h)) return;
      i.s[i.end === 'A' ? 'Ap' : 'Bm'] = c;   // i 的 +n(u) 側
      j.s[j.end === 'A' ? 'Am' : 'Bp'] = c;   // j 的 -n(u) 側
    });
  }
  return out;
}

export const wallPoly = s => [s.g.a, s.Ap, s.Bp, s.g.b, s.Bm, s.Am];

/* ---------- 房間 ---------- */

export const area = P => { let s = 0; for (let i = 0; i < P.length; i++) s += cross(P[i], P[(i + 1) % P.length]); return s / 2; };

export function inPoly(p, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
export const inRoom = (p, r) => inPoly(p, r.poly) && !r.holes.some(h => inPoly(p, h));

function interior(P, holes) {
  const A = area(P); let x = 0, y = 0;
  P.forEach((p, i) => { const q = P[(i + 1) % P.length], c = cross(p, q); x += (p.x + q.x) * c; y += (p.y + q.y) * c; });
  const cen = { x: x / (6 * A), y: y / (6 * A) };
  const edge = p => Math.min(...[P, ...holes].flatMap(R => R.map((a, i) => segDist(p, a, R[(i + 1) % R.length]).d)));
  const ok = p => inPoly(p, P) && !holes.some(h => inPoly(p, h));
  if (ok(cen) && edge(cen) > 40) return cen;
  const xs = P.map(p => p.x), ys = P.map(p => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const W = Math.max(...xs) - x0, H = Math.max(...ys) - y0;
  let best = cen, bd = -1;
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const p = { x: x0 + W * i / 16, y: y0 + H * j / 16 };
    if (ok(p)) { const d = edge(p); if (d > bd) { bd = d; best = p; } }
  }
  return best;
}

export function findFaces(L) {
  let walls = [...L.walls];
  for (let go = true; go;) { // 剪掉懸空的牆
    const c = {}; walls.forEach(w => { c[w.a] = (c[w.a] || 0) + 1; c[w.b] = (c[w.b] || 0) + 1; });
    const next = walls.filter(w => c[w.a] > 1 && c[w.b] > 1);
    go = next.length !== walls.length; walls = next;
  }
  const out = {};
  for (const w of walls) for (const [a, b] of [[w.a, w.b], [w.b, w.a]]) {
    const A = L.nodes[a], B = L.nodes[b];
    (out[a] ||= []).push({ a, b, w, ang: Math.atan2(B.y - A.y, B.x - A.x) });
  }
  for (const k in out) out[k].sort((p, q) => p.ang - q.ang);
  const used = new Set(), pos = [], neg = [];
  for (const k in out) for (const e0 of out[k]) {
    if (used.has(e0)) continue;
    const loop = [];
    for (let e = e0; !used.has(e);) {
      used.add(e); loop.push(e);
      const l = out[e.b], i = l.findIndex(q => q.w === e.w);
      e = l[(i - 1 + l.length) % l.length];
    }
    const poly = loop.map(e => ({ ...L.nodes[e.a] })), A = area(poly);
    const inner = loop.map((e, i) => {
      const f = loop[(i - 1 + loop.length) % loop.length], p = L.nodes[e.a];
      const dir = q => { const a = L.nodes[q.a], b = L.nodes[q.b], l = dist(a, b); return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };
      const d1 = dir(f), d2 = dir(e), p1 = off(p, nrm(d1), f.w.t / 2), p2 = off(p, nrm(d2), e.w.t / 2);
      const c = meet(p1, d1, p2, d2);
      return c && dist(c, p) < 400 ? c : p2;
    });
    if (A > 400) pos.push({ poly, inner, holes: [], holesOut: [], walls: [...new Set(loop.map(e => e.w.id))], nodes: new Set(loop.map(e => e.a)) });
    else if (A < -400) neg.push({ poly, inner, nodes: new Set(loop.map(e => e.a)) });
  }
  for (const n of neg) {
    const host = pos.filter(f => ![...n.nodes].some(k => f.nodes.has(k)) && inPoly(n.poly[0], f.poly))
      .sort((a, b) => area(a.poly) - area(b.poly))[0];
    if (host) { host.holes.push(n.poly); host.holesOut.push(n.inner); }
  }
  return pos;
}

// 將偵測到的封閉區域對應到房間資料。sync=true 時會建立／清除資料
export function computeRooms(L, sync = false) {
  const faces = findFaces(L), used = new Set();
  const rooms = faces.map(f => {
    const meta = L.rooms.find(r => !used.has(r) && inRoom(r, f));
    if (meta) used.add(meta);
    return { ...f, meta };
  });
  for (const r of rooms) {
    if (!r.meta) {
      let n = 1; const names = new Set(L.rooms.map(m => m.name));
      while (names.has('房間 ' + n)) n++;
      r.meta = { id: uid('r'), name: '房間 ' + n, floor: 'oak', paint: '#f4f1ea', x: 0, y: 0 };
      if (sync) { L.rooms.push(r.meta); used.add(r.meta); }
    }
    const c = interior(r.poly, r.holes);
    r.meta.x = c.x; r.meta.y = c.y; r.c = c; r.id = r.meta.id;
    r.area = Math.max(0, Math.abs(area(r.inner)) - r.holesOut.reduce((s, h) => s + Math.abs(area(h)), 0)) / 1e4;
    const xs = r.inner.map(p => p.x), ys = r.inner.map(p => p.y);
    r.box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), d: Math.max(...ys) - Math.min(...ys) };
    r.rect = !r.holes.length && Math.abs(r.box.w * r.box.d - Math.abs(area(r.inner))) < 60;
  }
  if (sync) L.rooms = L.rooms.filter(m => used.has(m));
  return rooms;
}

export const roomAt = (rooms, p) => rooms.find(r => inRoom(p, r));

// 牆兩側的房間：[+n 側, -n 側]
export function wallSides(L, w, rooms) {
  const g = wallGeo(L, w), m = off(g.a, g.u, g.len / 2), k = w.t / 2 + 3;
  return [roomAt(rooms, off(m, g.n, k)), roomAt(rooms, off(m, g.n, -k))];
}

export function bounds(L) {
  const P = Object.values(L.nodes);
  const pts = P.length ? P : L.items;
  if (!pts.length) return null;
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, d: Math.max(...ys) - y };
}

/* ---------- 家具吸附 ---------- */

export const axes = r => { const a = r * Math.PI / 180; return [{ x: Math.cos(a), y: Math.sin(a) }, { x: -Math.sin(a), y: Math.cos(a) }]; };
export const support = (it, n) => {
  const [ax, ay] = axes(it.r);
  return Math.abs(n.x * ax.x + n.y * ax.y) * it.w / 2 + Math.abs(n.x * ay.x + n.y * ay.y) * it.d / 2;
};

// 靠近牆面時貼齊；turn=true 時順便把背面轉向牆
export function snapItem(L, it, { reach = 14, turn = false } = {}) {
  if (turn) {
    const near = nearestWall(L, it, Math.max(it.w, it.d) / 2 + 60);
    if (near) {
      const { g } = near, s = (it.x - g.a.x) * g.n.x + (it.y - g.a.y) * g.n.y >= 0 ? 1 : -1;
      it.r = ((Math.round(Math.atan2(-g.n.x * s, g.n.y * s) * 180 / Math.PI) % 360) + 360) % 360;
      reach = 60;
    }
  }
  let first = null;
  for (let k = 0; k < 2; k++) {
    let best = null;
    for (const w of L.walls) {
      const g = wallGeo(L, w);
      if (first && Math.abs(cross(first, g.n)) < 0.3) continue;
      const rel = { x: it.x - g.a.x, y: it.y - g.a.y }, side = rel.x * g.n.x + rel.y * g.n.y;
      const along = rel.x * g.u.x + rel.y * g.u.y, e = support(it, g.u);
      if (along + e < 0 || along - e > g.len) continue;
      const s = side >= 0 ? 1 : -1, gap = Math.abs(side) - w.t / 2 - support(it, g.n);
      if (Math.abs(gap) < reach && Math.abs(side) > 1 && (!best || Math.abs(gap) < Math.abs(best.gap))) best = { gap, g, s };
    }
    if (!best) break;
    it.x -= best.g.n.x * best.s * best.gap; it.y -= best.g.n.y * best.s * best.gap;
    first = best.g.n; reach = Math.min(reach, 14);
  }
  return !!first;
}

// 家具四邊到最近牆面的距離
export function clearances(L, it) {
  const shapes = L.walls.map(w => ({ w, g: wallGeo(L, w) }));
  return [[0, 1], [0, -1], [1, 1], [1, -1]].map(([k, s]) => {
    const ax = axes(it.r)[k], d = { x: ax.x * s, y: ax.y * s }, o = off(it, d, (k ? it.d : it.w) / 2);
    let best = Infinity;
    for (const { w, g } of shapes) {
      const den = d.x * g.n.x + d.y * g.n.y; if (Math.abs(den) < 0.05) continue;
      const t = ((g.a.x - o.x) * g.n.x + (g.a.y - o.y) * g.n.y) / den - w.t / 2 / Math.abs(den);
      const hit = off(o, d, t), al = (hit.x - g.a.x) * g.u.x + (hit.y - g.a.y) * g.u.y;
      if (t > -1 && al >= -w.t && al <= g.len + w.t && t < best) best = t;
    }
    return best < 2000 ? { from: o, to: off(o, d, best), len: best } : null;
  }).filter(c => c && c.len > 3);
}

// 3D 檢視：由同一份平面資料即時建模，可環繞、可走進室內
import * as T from '../vendor/three/three.bundle.js';
import * as M from './model.js';
import { ITEMS, OPENINGS, FLOORS, partsOf, floorCanvas, shade } from './catalog.js';

const std = o => new T.MeshStandardMaterial({ roughness: .82, metalness: 0, ...o });
const MAT = {
  body: std({ vertexColors: true }),
  glass: std({ vertexColors: true, transparent: true, opacity: .28, roughness: .1, depthWrite: false }),
  glow: std({ vertexColors: true, emissive: '#ffdf9e', emissiveIntensity: .15 }),
  wall: std({ vertexColors: true, roughness: .95 }),
  ghost: new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  ceil: std({ color: '#fbfaf7', side: T.DoubleSide }),
  line: new T.LineBasicMaterial({ color: '#1f5bff' }),
};
const floorMats = {};
function floorMat(id) {
  if (floorMats[id]) return floorMats[id];
  const t = new T.CanvasTexture(floorCanvas(id)), s = 1 / (FLOORS[id] || FLOORS.oak).size;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(s, s); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return floorMats[id] = std({ map: t, roughness: .8 });
}

/* ----- 家具模型 ----- */
function tint(g, hex) {
  const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new T.Float32BufferAttribute(a, 3)); g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
function partGeo(p) {
  let g;
  if (p.k === 'b') {
    const r = Math.min(p.r || 0, p.w / 2 - .1, p.d / 2 - .1, p.h / 2 - .1);
    g = r > .8 ? new T.RoundedBoxGeometry(p.w, p.h, p.d, 2, r) : new T.BoxGeometry(p.w, p.h, p.d);
    g.translate(p.x, p.z + p.h / 2, p.y);
  } else if (p.k === 's') { g = new T.SphereGeometry(p.r, 14, 10); g.translate(p.x, p.z + p.r, p.y); }
  else {
    g = new T.CylinderGeometry(p.r2 ?? p.r, p.r, p.h, p.r > 8 ? 28 : 12);
    if (p.ax === 'x') g.rotateZ(Math.PI / 2); else if (p.ax === 'y') g.rotateX(Math.PI / 2);
    g.translate(p.x, p.z + (p.ax ? p.r : p.h / 2), p.y);
  }
  return tint(g, p.c);
}
const geoCache = new Map();
function buildParts(parts, key) {
  let e = key && geoCache.get(key);
  if (!e) {
    const by = {};
    for (const p of parts) (by[p.m || 'body'] ||= []).push(partGeo(p));
    e = Object.entries(by).map(([m, l]) => [m, T.mergeGeometries(l)]);
    if (key) { if (geoCache.size > 500) geoCache.clear(); geoCache.set(key, e); }
  }
  const G = new T.Group();
  for (const [m, g] of e) { const o = new T.Mesh(g, MAT[m]); o.castShadow = m === 'body'; o.receiveShadow = m !== 'glass'; G.add(o); }
  return G;
}
function itemMesh(it) {
  const G = buildParts(partsOf(it), [it.type, it.w, it.d, it.h, it.c].join());
  G.position.set(it.x, it.z, it.y); G.rotation.y = -it.r * Math.PI / 180;
  G.userData = { kind: 'item', id: it.id };
  return G;
}

/* ----- 門窗模型：局部座標 x 沿牆、y(深) 沿 n、z 向上 ----- */
function openingParts(o, t) {
  const B = (x, y, z, w, d, h, c, e) => ({ k: 'b', x, y, z, w, d, h, c, ...e });
  const { w, h, sill: z } = o, c = OPENINGS[o.type].c, fr = o.type === 'pass' ? 2 : 5, D = t + 3, out = [];
  if (o.type === 'pass') return h > 200 ? [B(-w / 2 + 1, 0, 0, 2, D, h, '#efe9dd'), B(w / 2 - 1, 0, 0, 2, D, h, '#efe9dd'), B(0, 0, h - 2, w, D, 2, '#efe9dd')] : [];
  out.push(B(-w / 2 + fr / 2, 0, z, fr, D, h, c), B(w / 2 - fr / 2, 0, z, fr, D, h, c), B(0, 0, z + h - fr, w, D, fr, c));
  const iw = w - 2 * fr;
  if (['window', 'high', 'tall', 'slide'].includes(o.type)) {
    out.push(B(0, 0, z, w, o.type === 'window' ? t + 10 : D, o.type === 'slide' ? 2 : 4, c));
    const n = w > 85 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const pw = iw / n + (n > 1 ? 2 : 0), x = n > 1 ? (i ? 1 : -1) * iw / 4 : 0, y = n > 1 ? (i ? 2 : -2) : 0, f = 3.5;
      out.push(B(x - pw / 2 + f / 2, y, z + 3, f, 3, h - 7, c), B(x + pw / 2 - f / 2, y, z + 3, f, 3, h - 7, c), B(x, y, z + 3, pw, 3, f, c), B(x, y, z + h - fr - f, pw, 3, f, c), B(x, y, z + 5, pw - 5, 1, h - 12, '#bfe0ea', { m: 'glass' }));
    }
  }
  return out;
}
function openingMesh(o, w, g) {
  const G = new T.Group(); G.add(buildParts(openingParts(o, w.t)));
  const leaf = (hx, s, lw) => { // 門扇：以鉸鏈為軸，開啟約 75°
    const c = OPENINGS[o.type].c, fy = o.fy ? -1 : 1, h = o.h - 6;
    const L = buildParts([{ k: 'b', x: s * lw / 2, y: 0, z: 1, w: lw, d: 4, h, c }, { k: 'b', x: s * lw / 2, y: 0, z: 18, w: lw - 26, d: 5, h: h * .38, c: shade(c, -.08) }, { k: 'b', x: s * lw / 2, y: 0, z: h * .54, w: lw - 26, d: 5, h: h * .4, c: shade(c, -.08) }, { k: 'b', x: s * (lw - 8), y: 0, z: 98, w: 3, d: 12, h: 3, c: '#c3c8cc' }]);
    L.position.set(hx, 0, fy * w.t / 2); L.rotation.y = -s * fy * 75 * Math.PI / 180; G.add(L);
  };
  const fx = o.fx ? -1 : 1, iw = o.w - 10;
  if (o.type === 'door' || o.type === 'entry') leaf(-fx * iw / 2, fx, iw);
  if (o.type === 'double') { leaf(-iw / 2, 1, iw / 2); leaf(iw / 2, -1, iw / 2); }
  G.position.set(g.a.x + g.u.x * o.d, 0, g.a.y + g.u.y * o.d); G.rotation.y = -Math.atan2(g.u.y, g.u.x);
  G.userData = { kind: 'open', id: o.id };
  return G;
}

const BASE = -M.SLAB - .5; // 略低於下層牆頂，避免樓層交界露縫
/* ----- 牆體：依斜接輪廓切成片段並挖出門窗 ----- */
function wallMesh(L, s, H, colP, colM, isTop) {
  const { w, g, h } = s, pos = [], col = [];
  const cp = new T.Color(colP), cm = new T.Color(colM), top = new T.Color(isTop ? '#4a4e54' : colP);
  // 與同高的共線牆相接時不需要端面
  const joined = id => L.walls.some(q => { if (q === w || q.h !== w.h || (q.a !== id && q.b !== id)) return false; const v = M.wallGeo(L, q).u; return Math.abs(v.x * g.u.y - v.y * g.u.x) < .02; }), capA = !joined(w.a), capB = !joined(w.b);
  const quad = (a, b, c, d, k) => { for (const p of [a, b, c, a, c, d]) { pos.push(p[0], p[1], p[2]); col.push(k.r, k.g, k.b); } };
  const at = (d, side) => ({ x: g.a.x + g.u.x * d + g.n.x * h * side, y: g.a.y + g.u.y * d + g.n.y * h * side });
  // 兩端各多 1.5 公釐，讓相鄰牆面重疊而不露縫
  const ex = (p, k) => ({ x: p.x + g.u.x * k, y: p.y + g.u.y * k });
  const end = (d, isA, isB) => isA ? [s.Am, g.a, s.Ap].map(p => ex(p, -.15)) : isB ? [s.Bm, g.b, s.Bp].map(p => ex(p, .15)) : [at(d, -1), at(d, 0), at(d, 1)];
  // jambs：門窗側面只露出開口範圍；內部接面不畫，避免接縫出現細線
  const jamb = (d, dir, z0, z1) => { if (z1 - z0 < .1) return; const m = at(d, -1), p = at(d, 1), v = (q, z) => [q.x, z, q.y]; dir > 0 ? quad(v(p, z0), v(m, z0), v(m, z1), v(p, z1), cp) : quad(v(m, z0), v(p, z0), v(p, z1), v(m, z1), cp); };
  const piece = (d0, d1, z0, z1, A, B) => {
    if (z1 - z0 < .1) return;
    const [m0, c0, p0] = end(d0, A, false), [m1, c1, p1] = end(d1, false, B), v = (p, z) => [p.x, z, p.y];
    quad(v(p0, z0), v(p1, z0), v(p1, z1), v(p0, z1), cp);
    quad(v(m1, z0), v(m0, z0), v(m0, z1), v(m1, z1), cm);
    const T0 = z1 >= H - .1 ? top : cp;
    quad(v(m0, z1), v(c0, z1), v(c1, z1), v(m1, z1), T0); quad(v(c0, z1), v(p0, z1), v(p1, z1), v(c1, z1), T0);
    if (z0 > 0) { quad(v(m1, z0), v(c1, z0), v(c0, z0), v(m0, z0), cp); quad(v(c1, z0), v(p1, z0), v(p0, z0), v(c0, z0), cp); }
    if (A && capA) { quad(v(m0, z0), v(c0, z0), v(c0, z1), v(m0, z1), cm); quad(v(c0, z0), v(p0, z0), v(p0, z1), v(c0, z1), cp); }
    if (B && capB) { quad(v(c1, z0), v(m1, z0), v(m1, z1), v(c1, z1), cm); quad(v(p1, z0), v(c1, z0), v(c1, z1), v(p1, z1), cp); }
  };
  const ops = L.openings.filter(o => o.wall === w.id).sort((a, b) => a.d - b.d);
  let x = 0, first = true;
  for (const o of ops) {
    const a = Math.max(x, o.d - o.w / 2), b = Math.min(g.len, o.d + o.w / 2); if (b - a < 1) continue;
    piece(x, a, BASE, H, first, false); first = false;
    const lo = Math.min(H, Math.max(.4, o.sill)), hi = Math.min(H, o.sill + o.h);
    piece(a - .15, b + .15, BASE, lo, false, false); piece(a - .15, b + .15, hi, H, false, false);
    jamb(a, 1, lo, hi); jamb(b, -1, lo, hi);
    x = b;
  }
  piece(x, g.len, BASE, H, first, true);
  const G = new T.BufferGeometry();
  G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new T.Float32BufferAttribute(col, 3)); G.computeVertexNormals();
  const m = new T.Mesh(G, MAT.wall); m.castShadow = m.receiveShadow = true; m.userData = { kind: 'wall', id: w.id };
  return m;
}

function flat(outer, holes, y, up = true) { // 水平面；three 的 Shape 在 xy 平面，需轉成 xz
  const s = new T.Shape(outer.map(p => new T.Vector2(p.x, p.y)));
  for (const h of holes) s.holes.push(new T.Path(h.map(p => new T.Vector2(p.x, p.y))));
  const g = new T.ShapeGeometry(s), P = g.attributes.position, N = g.attributes.normal, I = g.index.array;
  for (let i = 0; i < P.count; i++) { P.setXYZ(i, P.getX(i), y, P.getY(i)); N.setXYZ(i, 0, up ? 1 : -1, 0); }
  if (up) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
  return g;
}

export class View3D {
  constructor(canvas, ctx) {
    this.canvas = canvas; this.ctx = ctx; this.hour = 14; this.mode = 'orbit'; this.cut = 'auto'; this.keys = {};
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = T.NeutralToneMapping;
    this.scene = new T.Scene(); this.scene.background = new T.Color();
    this.cam = new T.PerspectiveCamera(42, 1, .05, 300);
    this.root = new T.Group(); this.root.scale.setScalar(.01); this.scene.add(this.root);
    this.house = new T.Group(); this.mark = new T.Group(); this.root.add(this.house, this.mark);
    this.hemi = new T.HemisphereLight('#ffffff', '#d8cfc2', 1.5); this.sun = new T.DirectionalLight('#fff', 3);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.normalBias = .03; this.sun.shadow.bias = -.0004;
    this.lamps = new T.Group(); this.scene.add(this.hemi, this.sun, this.sun.target); this.root.add(this.lamps);
    this.ground = new T.Mesh(new T.CircleGeometry(140, 48), std({ color: '#cfd6c4', roughness: 1 }));
    this.ground.rotation.x = -Math.PI / 2; this.ground.position.y = -.151; this.ground.receiveShadow = true; this.scene.add(this.ground);
    this.oc = new T.OrbitControls(this.cam, canvas);
    Object.assign(this.oc, { enableDamping: true, dampingFactor: .12, maxPolarAngle: 1.5, minDistance: 1.5, maxDistance: 70, zoomToCursor: true });
    this.oc.addEventListener('change', () => this.wake());
    this.ray = new T.Raycaster();
    canvas.addEventListener('pointerdown', e => this.down(e), true);
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerup', e => this.up(e)); canvas.addEventListener('pointercancel', e => this.up(e, true));
    canvas.addEventListener('wheel', e => { if (this.mode === 'walk') { e.preventDefault(); this.step(-Math.sign(e.deltaY) * 25, 0); this.wake(); } }, { passive: false });
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.frames = 0;
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement; if (!w || !h || !this.on) return;
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.wake();
  }
  show(on) { this.on = on; if (on) { this.resize(); this.build(); if (!this.framed) this.frame(); this.wake(); } }
  wake() { this.frames = 3; if (!this.raf && this.on) this.raf = requestAnimationFrame(t => this.tick(t)); }
  tick(t) {
    if (!this.on) { this.raf = 0; return; }
    this.raf = -1; // 本幀進行中，避免 wake() 重複排程
    const dt = Math.min(.05, (t - (this.t || t)) / 1000); this.t = t;
    if (this.mode === 'walk') this.walk(dt); else this.oc.update();
    this.hideWalls(); this.r.render(this.scene, this.cam); this.ctx.placeBar();
    if (--this.frames > 0 || (this.mode === 'walk' && Object.values(this.keys).some(Boolean))) this.raf = requestAnimationFrame(t => this.tick(t)); else this.raf = this.t = 0;
  }

  /* ----- 建模 ----- */
  build() {
    if (!this.on) return;
    const { doc } = this.ctx;
    this.house.traverse(o => { if (o.userData.own) o.geometry.dispose(); });
    this.house.clear(); this.lamps.clear(); this.auto = []; this.base = 0; this.items = {};
    const lights = []; let e = 0;
    doc.levels.slice(0, doc.cur + 1).forEach((L, i) => {
      const top = i === doc.cur, G = new T.Group(); G.position.y = e; this.house.add(G); if (top) { this.base = e; this.G = G; }
      const rooms = top ? this.ctx.rooms : M.computeRooms(L), S = M.wallShapes(L);
      const under = doc.levels[i - 1], wells = under ? under.items.filter(t => ITEMS[t.type]?.stairs).map(t => { const [a, b] = M.axes(t.r), w = t.w / 2 + 2, d = t.d / 2 + 2; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([p, q]) => ({ x: t.x + a.x * p + b.x * q, y: t.y + a.y * p + b.y * q })); }) : [];
      const own = m => { m.userData.own = true; return m; };
      for (const r of rooms) {
        const fit = P => wells.filter(h => h.every(p => M.inRoom(p, r))).concat(P);
        const f = own(new T.Mesh(flat(r.poly, fit(r.holes), 0), floorMat(FLOORS[r.meta.floor] ? r.meta.floor : 'oak')));
        f.receiveShadow = true; Object.assign(f.userData, top ? { kind: 'room', id: r.id } : {}); G.add(f);
        if (i) { const u = own(new T.Mesh(flat(r.poly, fit(r.holes), -M.SLAB + .5, false), MAT.ceil)); G.add(u); }
        const outdoor = r.walls.some(id => L.walls.find(w => w.id === id)?.h);
        if (top && this.mode === 'walk' && !outdoor) { const c = own(new T.Mesh(flat(r.poly, r.holes, L.h - .5, false), MAT.ceil)); c.castShadow = true; G.add(c); }
      }
      const full = this.mode === 'walk' || !top || this.cut !== 'low';
      for (const w of L.walls) {
        const s = S[w.id], [p, m] = M.wallSides(L, w, rooms), ext = '#ebe8e1';
        const H = Math.min(w.h || L.h, full ? 1e9 : 110), k = own(wallMesh(L, s, H, p?.meta.paint || ext, m?.meta.paint || ext, top)), W = new T.Group(); W.add(k);
        if (full) for (const o of L.openings) if (o.wall === w.id) W.add(openingMesh(o, w, s.g));
        if (top && !p !== !m && !w.h) this.auto.push({ W, k, p: { x: (s.g.a.x + s.g.b.x) / 200, z: (s.g.a.y + s.g.b.y) / 200 }, n: p ? -1 : 1, g: s.g });
        G.add(W);
      }
      for (const it of L.items) {
        if (!ITEMS[it.type] || (!full && it.z >= 110)) continue; // 矮牆模式略過懸空物件
        const o = itemMesh(it); G.add(o); if (top) this.items[it.id] = o;
        if (ITEMS[it.type].light && (top || lights.length < 4)) lights.push([it, e]);
      }
      if (!top) e += L.h + M.SLAB;
    });
    for (const [it, y] of lights.slice(-12)) {
      const k = ITEMS[it.type].light, l = new T.PointLight('#ffd9a0', 7 * k, 9, 1.7);
      l.position.set(it.x, y + it.z + (ITEMS[it.type].ceil ? -8 : it.h * .75), it.y); this.lamps.add(l);
    }
    this.light(); this.select(); this.wake();
  }

  light(hour = this.hour) {
    this.hour = hour;
    const b = M.bounds(this.ctx.L) || { x: 0, y: 0, w: 600, d: 600 }, c = { x: (b.x + b.w / 2) / 100, z: (b.y + b.d / 2) / 100 }, R = Math.hypot(b.w, b.d) / 200 + 2 + this.base / 100;
    const t = (hour - 6) / 12, up = Math.sin(Math.PI * M.clamp(t, 0, 1)), day = M.clamp(up * 2.2, 0, 1), az = Math.PI * (t * .95 + .02);
    const night = day < .35, warm = 1 - M.clamp(up * 1.6, 0, 1);
    this.sun.position.set(c.x + Math.cos(az) * R * 2, Math.max(.3, up * 1.5) * R * 1.5, c.z + (.5 + Math.sin(az) * .9) * R);
    this.sun.target.position.set(c.x, this.base / 100, c.z);
    this.sun.color.set('#fff6e8').lerp(new T.Color('#ff9a4d'), warm); this.sun.intensity = night && day < .02 ? .25 : .4 + day * 2.1;
    if (day < .02) { this.sun.color.set('#9db4e8'); this.sun.position.y = R * 2; }
    this.hemi.intensity = (.4 + day * 1.9) * (this.mode === 'walk' ? 1.35 : 1); this.hemi.color.set('#8ea2d8').lerp(new T.Color('#ffffff'), day);
    this.scene.background.set('#1b2436').lerp(new T.Color('#d7e6ee'), day).lerp(new T.Color('#f0b98a'), warm * day * .55);
    this.scene.fog = new T.Fog(this.scene.background, 45, 130);
    this.lamps.visible = day < .6; MAT.glow.emissiveIntensity = day < .6 ? 1.1 : .15;
    const s = this.sun.shadow.camera; s.left = s.bottom = -R; s.right = s.top = R; s.near = .1; s.far = R * 7; s.updateProjectionMatrix();
    this.r.shadowMap.needsUpdate = true; this.wake();
  }

  hideWalls() { // 自動隱藏擋住視線的外牆，但保留影子
    const c = this.cam.position, on = this.mode === 'orbit' && this.cut === 'auto';
    for (const a of this.auto || []) {
      const hid = on && ((c.x - a.p.x) * a.g.n.x + (c.z - a.p.z) * a.g.n.y) * a.n > 0;
      if (a.hid === hid) continue; a.hid = hid;
      a.k.material = hid ? MAT.ghost : MAT.wall; a.W.children.forEach((o, i) => { if (i) o.visible = !hid; });
    }
  }
  select() {
    this.mark.clear(); const { sel, L } = this.ctx; if (this.mode === 'walk') return;
    let g, it;
    if (sel?.kind === 'item' && (it = L.items.find(i => i.id === sel.id))) {
      g = new T.EdgesGeometry(new T.BoxGeometry(it.w + 3, it.h + 3, it.d + 3));
      const l = new T.LineSegments(g, MAT.line); l.position.set(it.x, this.base + it.z + it.h / 2, it.y); l.rotation.y = -it.r * Math.PI / 180; this.mark.add(l);
    } else if (sel?.kind === 'wall' || sel?.kind === 'open') {
      const o = sel.kind === 'open' && L.openings.find(o => o.id === sel.id), w = L.walls.find(w => w.id === (o ? o.wall : sel.id)); if (!w) return this.wake();
      const G = M.wallGeo(L, w), H = o ? o.h : w.h || L.h, len = o ? o.w : G.len, d = o ? o.d : G.len / 2;
      const l = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(len, H, w.t + 3)), MAT.line);
      l.position.set(G.a.x + G.u.x * d, this.base + H / 2 + (o ? o.sill : 0), G.a.y + G.u.y * d); l.rotation.y = -Math.atan2(G.u.y, G.u.x); this.mark.add(l);
    } else if (sel?.kind === 'room') {
      const r = this.ctx.rooms.find(r => r.id === sel.id);
      if (r) { const p = []; r.inner.forEach((a, i) => { const b = r.inner[(i + 1) % r.inner.length]; p.push(a.x, 2, a.y, b.x, 2, b.y); }); g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const l = new T.LineSegments(g, MAT.line); l.position.y = this.base; this.mark.add(l); }
    }
    this.wake();
  }

  /* ----- 視角 ----- */
  frame(top) {
    const b = M.bounds(this.ctx.L) || { x: 0, y: 0, w: 600, d: 500 }, c = new T.Vector3((b.x + b.w / 2) / 100, this.base / 100 + .5, (b.y + b.d / 2) / 100);
    const R = (Math.hypot(b.w, b.d) / 200 + .6) / Math.sin(this.cam.fov * Math.PI / 360) / Math.min(1, this.cam.aspect) * (this.cam.aspect < 1 ? .92 : .82);
    this.oc.target.copy(c); this.cam.position.copy(c).add(top ? new T.Vector3(0, R * 1.05, .01) : new T.Vector3(.36, .72, .62).normalize().multiplyScalar(R));
    this.framed = true; this.oc.update(); this.wake();
  }
  setMode(m) {
    if (m === this.mode) return; this.mode = m; this.oc.enabled = m === 'orbit'; this.keys = {};
    if (m === 'walk') {
      this.saved = [this.cam.position.clone(), this.oc.target.clone()];
      const r = [...this.ctx.rooms].filter(r => r.meta.floor !== 'grass').sort((a, b) => b.area - a.area)[0], L = this.ctx.L;
      let p = r ? { ...r.c } : { x: 300, y: 300 };
      if (r) { // 找一個沒有家具、視野開闊的起點
        const tall = L.items.filter(t => t.h > 130 && t.z < 120); let best = -1; for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
          const q = { x: r.box.x + r.box.w * i / 12, y: r.box.y + r.box.d * j / 12 }; if (!M.inRoom(q, r)) continue;
          const clear = Math.min(60, ...L.items.filter(t => !ITEMS[t.type]?.flat && t.z < 170).map(t => M.dist(t, q) - Math.max(t.w, t.d) / 2), ...L.walls.map(w => { const g = M.wallGeo(L, w); return M.segDist(q, g.a, g.b).d; }),
            ...L.openings.map(o => { const g = M.wallGeo(L, L.walls.find(w => w.id === o.wall)); return Math.hypot(g.a.x + g.u.x * o.d - q.x, g.a.y + g.u.y * o.d - q.y) - (/door|entry|double/.test(o.type) ? o.w * 1.1 : 0); }));
          const seen = !tall.some(t => { const [a, b] = M.axes(t.r); return [.2, .4, .6, .8, 1].some(k => { const x = q.x + (r.c.x - q.x) * k - t.x, y = q.y + (r.c.y - q.y) * k - t.y; return Math.abs(x * a.x + y * a.y) < t.w / 2 + 15 && Math.abs(x * b.x + y * b.y) < t.d / 2 + 15; }); });
          const s = clear * 8 + M.dist(q, r.c) + (seen ? 300 : 0); if (clear > 20 && s > best) { best = s; p = q; } }
      }
      const to = r ? r.c : { x: 300, y: 0 };
      this.pos = p; this.yaw = Math.atan2(-(to.x - p.x), -(to.y - p.y)) || 0; this.pitch = -.12; this.cam.fov = 68;
    } else { this.cam.fov = 42; if (this.saved) { this.cam.position.copy(this.saved[0]); this.oc.target.copy(this.saved[1]); } this.cam.rotation.set(0, 0, 0); }
    this.cam.updateProjectionMatrix(); this.build();
  }
  step(fwd, side) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), d = { x: -s * fwd + c * side, y: -c * fwd - s * side };
    for (const ax of ['x', 'y']) { const q = { ...this.pos, [ax]: this.pos[ax] + d[ax] }; if (this.free(q)) this.pos = q; }
  }
  free(p) { // 牆會擋人，門洞可通過
    const { L } = this.ctx;
    return !L.walls.some(w => { const g = M.wallGeo(L, w), s = M.segDist(p, g.a, g.b); if (s.d > w.t / 2 + 18) return false;
      const was = M.segDist(this.pos, g.a, g.b).d; if (s.d >= was) return false;
      return !L.openings.some(o => o.wall === w.id && o.sill < 20 && Math.abs(s.t * g.len - o.d) < o.w / 2 - 8); });
  }
  walk(dt) {
    const k = this.keys, v = 190 * dt; let f = (k.f ? 1 : 0) - (k.b ? 1 : 0), s = (k.r ? 1 : 0) - (k.l ? 1 : 0);
    if (f || s) this.step(f * v, s * v);
    this.cam.position.set(this.pos.x / 100, (this.base + 158) / 100, this.pos.y / 100);
    this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
  key(k, on) { this.keys[k] = on; this.wake(); }

  /* ----- 點選與拖曳家具 ----- */
  aim(cx, cy) { const r = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2), this.cam); }
  toPlan(cx, cy, z = 0) { this.aim(cx, cy); const p = this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -(this.base + z) / 100), new T.Vector3()); return p && { x: p.x * 100, y: p.z * 100 }; }
  center() { if (this.mode === 'walk') return { ...this.pos }; const r = this.canvas.getBoundingClientRect(); return this.toPlan(r.left + r.width / 2, r.top + r.height / 2) || { x: 0, y: 0 }; }
  pick(cx, cy) {
    this.aim(cx, cy);
    for (const h of this.ray.intersectObject(this.house, true)) {
      if (h.object.material === MAT.ghost || h.object.material === MAT.ceil) continue;
      let o = h.object; while (o && !o.userData.kind) { if (!o.visible) break; o = o.parent; }
      if (o?.visible === false || !o?.userData.kind) continue;
      let g = o; while (g && g !== this.G) g = g.parent; if (!g) return null;
      return { ...o.userData, p: h.point };
    }
  }
  down(e) {
    if (!e.isPrimary) { this.drag = null; this.tap = null; if (this.mode === 'orbit') this.oc.enabled = true; return; }
    this.tap = { x: e.clientX, y: e.clientY };
    if (this.mode === 'walk') { this.canvas.setPointerCapture(e.pointerId); this.look = { x: e.clientX, y: e.clientY }; return; }
    if (e.button) { this.tap = null; return; }
    const h = this.pick(e.clientX, e.clientY), s = this.ctx.sel;
    if (h?.kind === 'item' && (e.pointerType !== 'touch' || (s?.kind === 'item' && s.id === h.id))) {
      const it = this.ctx.L.items.find(i => i.id === h.id), z = h.p.y * 100 - this.base, p = this.toPlan(e.clientX, e.clientY, z);
      if (p) { this.oc.enabled = false; this.canvas.setPointerCapture(e.pointerId); this.drag = { it, z, o: { x: it.x - p.x, y: it.y - p.y } }; }
    }
  }
  move(e) {
    if (!e.isPrimary) return;
    if (this.look) { this.yaw += (e.clientX - this.look.x) * .0045; this.pitch = M.clamp(this.pitch + (e.clientY - this.look.y) * .0035, -1.2, 1.2); this.look = { x: e.clientX, y: e.clientY }; this.wake(); }
    if (this.tap && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) > 6) this.tap = null;
    if (this.drag && !this.tap) {
      const { it, z, o } = this.drag, p = this.toPlan(e.clientX, e.clientY, z); if (!p) return;
      if (!this.drag.go) { this.drag.go = true; this.ctx.select('item', it.id); }
      it.x = Math.round(p.x + o.x); it.y = Math.round(p.y + o.y);
      const d = ITEMS[it.type]; if (!e.altKey && !d.ceil) M.snapItem(this.ctx.L, it, { turn: !!d.wall });
      const m = this.items[it.id]; if (m) { m.position.set(it.x, it.z, it.y); m.rotation.y = -it.r * Math.PI / 180; }
      this.r.shadowMap.needsUpdate = true; this.select();
    }
  }
  up(e, cancel) {
    if (!e.isPrimary) return;
    const d = this.drag; this.look = this.drag = null; if (this.mode === 'orbit') this.oc.enabled = true;
    if (d?.go) return cancel ? this.ctx.restore() : this.ctx.commit();
    if (this.tap && !cancel && this.mode === 'orbit') { const h = this.pick(e.clientX, e.clientY); h ? this.ctx.select(h.kind, h.id) : this.ctx.select(null); }
    this.tap = null;
  }
  screenOf(it) { // 選取物件上緣在畫面上的位置
    const v = new T.Vector3(it.x / 100, (this.base + it.z + it.h) / 100, it.y / 100).project(this.cam);
    return v.z < 1 && { x: (v.x + 1) / 2 * this.canvas.clientWidth, y: (1 - v.y) / 2 * this.canvas.clientHeight };
  }
  png() { this.mark.visible = false; this.r.render(this.scene, this.cam); const p = new Promise(r => this.canvas.toBlob(r, 'image/png')); this.mark.visible = true; this.wake(); return p; }
}

// 目錄縮圖：用獨立的小型 renderer 分批算圖
export async function thumbnails(list, done) {
  const c = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true }); r.setSize(144, 112, false); r.toneMapping = T.NeutralToneMapping;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(24, 144 / 112, 1, 5000), sun = new T.DirectionalLight('#fff', 2.6); sun.position.set(2, 4, 3); s.add(new T.HemisphereLight('#fff', '#c9c2b6', 2.1), sun);
  for (const p of list) {
    const g = buildParts(partsOf({ type: p.id, ...p, c: p.c })); s.add(g);
    const b = new T.Box3().setFromObject(g), o = b.getCenter(new T.Vector3()), R = b.getSize(new T.Vector3()).length() / 2;
    cam.position.copy(o).add(new T.Vector3(.55, .52, .85).normalize().multiplyScalar(R / Math.sin(.2) * .92)); cam.lookAt(o); r.render(s, cam);
    done(p.id, c.toDataURL('image/png')); s.remove(g); g.children.forEach(m => m.geometry.dispose());
    await new Promise(f => setTimeout(f));
  }
  r.dispose(); r.forceContextLoss();
}

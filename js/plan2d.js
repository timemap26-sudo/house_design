// 2D 平面圖：SVG 繪製與所有指標操作
import * as M from './model.js';
import { ITEMS, OPENINGS, FLOORS, symbol, openingSymbol, floorURL } from './catalog.js';
import { makeOpening } from './templates.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pts = P => P.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
const pathOf = P => 'M' + P.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L') + 'Z';
const m2 = v => (v / 100).toFixed(2);

const CSS = `
text{font-family:"PingFang TC","Microsoft JhengHei","Noto Sans TC",system-ui,sans-serif;fill:#17191c;text-anchor:middle;paint-order:stroke;stroke:#fff;stroke-linejoin:round;pointer-events:none}
.wall{fill:#23262b;stroke:#23262b;stroke-width:.8}.wall.low{fill:#8d9196;stroke:#8d9196}.gap{fill:#fff}.jamb,.leaf{stroke:#23262b;stroke-width:3;fill:none}.leaf{stroke-width:4}
.swing{stroke:#6b7077;stroke-width:1.2;fill:none;stroke-dasharray:5 4}.glass{stroke:#2f7fa8;stroke-width:1.8;fill:none}.dash{stroke:#6b7077;stroke-width:1.5;stroke-dasharray:6 5;fill:none}
.it rect,.it circle{stroke-width:1}.it.up{opacity:.62}.ghost{fill:none;stroke:#9aa0a6;stroke-dasharray:8 6}`;

export class Plan2D {
  constructor(svg, ctx) {
    this.svg = svg; this.ctx = ctx;
    this.v = { x: 60, y: 60, k: .7 };
    this.ptr = new Map(); this.op = null; this.ghost = null; this.chain = null; this.guides = []; this.tape = null;
    svg.innerHTML = `<style>${CSS}</style><defs>${Object.entries(FLOORS).map(([id, f]) =>
      `<pattern id="f-${id}" width="${f.size}" height="${f.size}" patternUnits="userSpaceOnUse"><image width="${f.size}" height="${f.size}" preserveAspectRatio="none"/></pattern>`).join('')}</defs>
      <path class="grid minor"/><path class="grid major"/><g class="world"><g></g><g></g><g></g><g></g></g><g class="over"></g><g class="ruler"></g>`;
    this.world = svg.querySelector('.world'); this.g = [...this.world.children];
    this.over = svg.querySelector('.over'); this.ruler = svg.querySelector('.ruler');
    this.last = [];
    svg.addEventListener('pointerdown', e => this.down(e));
    svg.addEventListener('pointermove', e => this.move(e));
    svg.addEventListener('pointerup', e => this.up(e));
    svg.addEventListener('pointercancel', e => this.abort(e));
    svg.addEventListener('pointerleave', () => { if (!this.op && !this.chain && this.ghost) { this.ghost = null; this.draw(); } });
    svg.addEventListener('dblclick', () => this.endChain());
    svg.addEventListener('contextmenu', e => { e.preventDefault(); this.endChain(); });
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      const p = this.local(e);
      this.zoomAt(p, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : e.deltaMode ? .05 : .0016)));
    }, { passive: false });
    new ResizeObserver(() => { const r = svg.getBoundingClientRect(); if (r.width) { this.W = r.width; this.H = r.height; if (this.needFit) this.fit(); this.draw(); } }).observe(svg);
  }

  /* ----- 座標 ----- */
  local(e) { const r = this.svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  toPlan(cx, cy) { const p = this.local({ clientX: cx, clientY: cy }); return { x: (p.x - this.v.x) / this.v.k, y: (p.y - this.v.y) / this.v.k }; }
  toScreen(p) { return { x: p.x * this.v.k + this.v.x, y: p.y * this.v.k + this.v.y }; }
  center() { const r = this.svg.getBoundingClientRect(); return this.toPlan(r.left + r.width / 2, r.top + r.height / 2); }
  zoomAt(p, f) {
    const k = M.clamp(this.v.k * f, .08, 6), q = k / this.v.k;
    this.v = { k, x: p.x - (p.x - this.v.x) * q, y: p.y - (p.y - this.v.y) * q }; this.draw();
  }
  zoom(f) { this.zoomAt({ x: this.W / 2, y: this.H / 2 }, f); }
  fit() {
    if (!this.W) { this.needFit = true; return; }
    this.needFit = false;
    const b = M.bounds(this.ctx.L) || { x: 0, y: 0, w: 800, d: 600 }, pad = this.W < 600 ? 64 : 74, top = 122;
    const k = M.clamp(Math.min((this.W - 2 * pad) / Math.max(b.w, 100), (this.H - pad - top) / Math.max(b.d, 100)), .08, 2);
    this.v = { k, x: this.W / 2 - (b.x + b.w / 2) * k + (this.W < 600 ? 24 : 8), y: (this.H + top - pad) / 2 - (b.y + b.d / 2) * k };
    this.draw();
  }

  /* ----- 繪製 ----- */
  draw() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.paint(); }); }
  set(i, s) { if (this.last[i] !== s) { this.last[i] = s; this.g[i].innerHTML = s; } }

  scene(k) {
    const { L, rooms, doc, sel } = this.ctx, shapes = this.shapes = M.wallShapes(L), hit = 20 / k;
    const below = doc.levels[doc.cur - 1];
    rooms.forEach(r => { const im = this.svg.querySelector('#f-' + (FLOORS[r.meta.floor] ? r.meta.floor : 'oak') + ' image'); if (!im.hasAttribute('href')) im.setAttribute('href', floorURL(r.meta.floor)); });
    const item = it => {
      const p = ITEMS[it.type]; if (!p) return '';
      const up = it.z > 140 && !p.stairs;
      return `<g class="it${up ? ' up' : ''}" data-k="item" data-id="${esc(it.id)}" transform="translate(${it.x.toFixed(1)} ${it.y.toFixed(1)}) rotate(${it.r})">${symbol(it)}${p.stairs ? `<path class="jamb" d="M0 ${it.d / 2 - 12}V${-it.d / 2 + 14}M-10 ${-it.d / 2 + 26}L0 ${-it.d / 2 + 12}L10 ${-it.d / 2 + 26}"/>` : ''}</g>`;
    };
    const order = it => ITEMS[it.type]?.flat ? 0 : it.z + it.h;
    const items = [...L.items].sort((a, b) => order(a) - order(b));
    return [
      (below ? Object.values(M.wallShapes(below)).map(s => `<polygon class="ghost" stroke-width="${1 / k}" points="${pts(M.wallPoly(s))}"/>`).join('') : '')
      + rooms.map(r => `<path data-k="room" data-id="${esc(r.id)}" fill-rule="evenodd" fill="url(#f-${FLOORS[r.meta.floor] ? r.meta.floor : 'oak'})" fill-opacity=".82" d="${[r.poly, ...r.holes].map(pathOf).join('')}"/>`).join('')
      + L.walls.map(w => { const { a, b } = shapes[w.id].g; return `<path data-k="wall" data-id="${esc(w.id)}" stroke="#000" stroke-opacity="0" stroke-width="${Math.max(w.t, hit)}" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`; }).join(''),
      items.filter(i => !(i.z > 140)).map(item).join(''),
      L.walls.map(w => `<polygon class="wall${w.h ? ' low' : ''}" data-k="wall" data-id="${esc(w.id)}" points="${pts(M.wallPoly(shapes[w.id]))}"/>`).join('')
      + L.openings.map(o => this.opening(o, 'data-k="open" data-id="' + esc(o.id) + '"', hit)).join('')
      + items.filter(i => i.z > 140).map(item).join(''),
      rooms.map(r => {
        const f = M.clamp(14 / k, 9, 60), wide = r.box.w * k;
        if (wide < 44 || r.box.d * k < 30) return '';
        const fs = Math.min(f, r.box.w / 4.5), size = r.rect && wide > 96 ? ` · ${(r.box.w / 100).toFixed(1)}×${(r.box.d / 100).toFixed(1)}m` : '';
        return `<text x="${r.c.x}" y="${r.c.y}" font-size="${fs}" font-weight="700" stroke-width="${fs * .3}">${esc(r.meta.name)}</text><text x="${r.c.x}" y="${r.c.y + fs * 1.15}" font-size="${fs * .8}" stroke-width="${fs * .28}">${(r.area / M.PING).toFixed(1)} 坪${size}</text>`;
      }).join(''),
    ];
  }
  opening(o, attr = '', hit = 0) {
    const w = this.ctx.L.walls.find(w => w.id === o.wall); if (!w) return '';
    const g = M.wallGeo(this.ctx.L, w), x = g.a.x + g.u.x * o.d, y = g.a.y + g.u.y * o.d, h = Math.max(w.t, hit);
    return `<g ${attr} transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(Math.atan2(g.u.y, g.u.x) * 180 / Math.PI).toFixed(3)})">${openingSymbol(o, w.t)}${hit ? `<rect x="${-o.w / 2}" y="${-h / 2}" width="${o.w}" height="${h}" fill="#000" fill-opacity="0"/>` : ''}</g>`;
  }

  paint() {
    if (!this.W || this.svg.hidden) return;
    const { x, y, k } = this.v;
    this.world.setAttribute('transform', `translate(${x} ${y}) scale(${k})`);
    this.scene(k).forEach((s, i) => this.set(i, s));
    this.over.innerHTML = this.overlay();
    // 格線與捲尺
    const step = [10, 50, 100, 500].find(s => s * k >= 9) || 1000;
    const lines = s => { let d = ''; for (let i = Math.ceil(-x / k / s) * s; i * k + x < this.W; i += s) d += `M${(i * k + x).toFixed(1)} 0V${this.H}`; for (let i = Math.ceil(-y / k / s) * s; i * k + y < this.H; i += s) d += `M0 ${(i * k + y).toFixed(1)}H${this.W}`; return d; };
    const [mi, ma] = this.svg.querySelectorAll('.grid'); mi.setAttribute('d', lines(step)); ma.setAttribute('d', lines(Math.max(100, step * 10)));
    const R = 22, lab = [50, 100, 200, 500, 1000, 2000].find(s => s * k >= 42) || 5000, tk = lab / 10;
    let t = '', tx = '';
    for (let i = Math.ceil((R - x) / k / tk); i * tk * k + x < this.W; i++) { const p = (i * tk * k + x).toFixed(1); t += `M${p} ${R}v${i % 10 ? i % 5 ? -5 : -9 : -13}`; if (i % 10 === 0) tx += `<text x="${+p + 3}" y="11"${i * tk % 100 ? '' : ' class="m"'}>${i * tk / 100}</text>`; }
    for (let i = Math.ceil((R - y) / k / tk); i * tk * k + y < this.H; i++) { const p = (i * tk * k + y).toFixed(1); t += `M${R} ${p}h${i % 10 ? i % 5 ? -5 : -9 : -13}`; if (i % 10 === 0) tx += `<text transform="translate(11 ${+p - 3}) rotate(-90)"${i * tk % 100 ? '' : ' class="m"'}>${i * tk / 100}</text>`; }
    this.ruler.innerHTML = `<path class="tape" d="M0 0H${this.W}V${R}H${R}V${this.H}H0Z"/><path class="tick" d="${t}"/>${tx}<rect class="tape" width="${R}" height="${R}"/><text x="7" y="15" class="m">m</text>`;
    this.ctx.placeBar();
  }

  dim(a, b, label, cls = '') {
    const A = this.toScreen(a), D = this.toScreen(b), l = M.dist(A, D); if (l < 14) return '';
    const n = { x: -(D.y - A.y) / l * 5, y: (D.x - A.x) / l * 5 }, c = { x: (A.x + D.x) / 2, y: (A.y + D.y) / 2 }, w = label.length * 7 + 10;
    return `<g class="dim ${cls}"><path d="M${A.x} ${A.y}L${D.x} ${D.y}M${A.x - n.x} ${A.y - n.y}l${2 * n.x} ${2 * n.y}M${D.x - n.x} ${D.y - n.y}l${2 * n.x} ${2 * n.y}"/><rect x="${c.x - w / 2}" y="${c.y - 9}" width="${w}" height="18" rx="3"/><text x="${c.x}" y="${c.y + 4}">${label}</text></g>`;
  }

  overlay() {
    const { L, rooms, sel } = this.ctx, S = p => this.toScreen(p), poly = P => pts(P.map(S));
    let s = '';
    const b = M.bounds(L), k = this.v.k;
    if (b && b.w && b.d && Object.keys(L.nodes).length) {
      const o = 34 / k;
      s += this.dim({ x: b.x, y: b.y - o }, { x: b.x + b.w, y: b.y - o }, m2(b.w), 'out') + this.dim({ x: b.x - o, y: b.y + b.d }, { x: b.x - o, y: b.y }, m2(b.d), 'out');
    }
    const h = (p, k, id, c = '') => { const q = S(p); return `<g data-k="${k}" data-id="${esc(id)}" class="h ${c}"><circle cx="${q.x}" cy="${q.y}" r="16" fill-opacity="0" stroke="none"/><circle cx="${q.x}" cy="${q.y}" r="6"/></g>`; };
    if (sel?.kind === 'room') { const r = rooms.find(r => r.id === sel.id); if (r) s += `<polygon class="sel fillsel" points="${poly(r.inner)}"/>`; }
    if (sel?.kind === 'wall') {
      const q = this.shapes[sel.id];
      if (q) { const { a, b, n, len } = q.g, o = q.h + 16 / k, f = p => ({ x: p.x + n.x * o, y: p.y + n.y * o });
        s += `<polygon class="sel solid" data-k="wall" data-id="${esc(sel.id)}" points="${poly(M.wallPoly(q))}"/>` + this.dim(f(a), f(b), m2(len)) + h(a, 'node', q.w.a) + h(b, 'node', q.w.b); }
    }
    if (sel?.kind === 'open') {
      const o = L.openings.find(o => o.id === sel.id), q = o && this.shapes[o.wall];
      if (q) { const { a, u, n } = q.g, P = (d, z) => ({ x: a.x + u.x * d + n.x * z, y: a.y + u.y * d + n.y * z }), l = o.d - o.w / 2, r = o.d + o.w / 2, z = q.h + 4;
        s += `<polygon class="sel" points="${poly([P(l, -z), P(r, -z), P(r, z), P(l, z)])}"/>` + this.dim(P(0, z + 14 / k), P(l, z + 14 / k), m2(l), 'clr') + this.dim(P(r, z + 14 / k), P(q.g.len, z + 14 / k), m2(q.g.len - r), 'clr'); }
    }
    if (sel?.kind === 'item') {
      const it = L.items.find(i => i.id === sel.id);
      if (it) {
        const [ax, ay] = M.axes(it.r), P = (a, b) => ({ x: it.x + ax.x * a + ay.x * b, y: it.y + ax.y * a + ay.y * b }), w = it.w / 2, d = it.d / 2;
        s += M.clearances(L, it).map(c => this.dim(c.from, c.to, String(Math.round(c.len)), 'clr')).join('');
        s += `<polygon class="sel" points="${poly([P(-w, -d), P(w, -d), P(w, d), P(-w, d)])}"/>`;
        const e = S(P(0, d)), r = P(0, d + 26 / k), q = S(r);
        s += `<path class="sel" d="M${e.x} ${e.y}L${q.x} ${q.y}"/>` + [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b], i) => h(P(a * w, b * d), 'size', i, 'sq')).join('') + h(r, 'rot', it.id, 'rot');
      }
    }
    for (const g of this.guides) { const a = S(g[0]), b = S(g[1]); s += `<path class="guide" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`; }
    const g = this.ghost;
    if (g?.rect) { const { x, y, w, d } = g.rect; s += `<polygon class="sel fillsel" points="${poly([{ x, y }, { x: x + w, y }, { x: x + w, y: y + d }, { x, y: y + d }])}"/>` + this.dim({ x, y: y - 16 / k }, { x: x + w, y: y - 16 / k }, m2(w)) + this.dim({ x: x - 16 / k, y: y + d }, { x: x - 16 / k, y }, m2(d)); }
    if (g?.line) { const a = S(g.line[0]), b = S(g.line[1]); s += `<path class="draft" stroke-width="${12 * k}" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>` + this.dim(g.line[0], g.line[1], m2(M.dist(...g.line))); }
    if (g?.dot) { const a = S(g.dot); s += `<circle class="dot" cx="${a.x}" cy="${a.y}" r="5"/>`; }
    if (g?.open) s += `<g transform="translate(${this.v.x} ${this.v.y}) scale(${k})" class="gopen">${this.opening(g.open)}</g>`;
    if (this.tape) { const a = S(this.tape[0]), b = S(this.tape[1]); s += `<path class="tapeline" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>` + this.dim(...this.tape, m2(M.dist(...this.tape)) + ' m', 'tapelab'); }
    return s;
  }

  /* ----- 吸附 ----- */
  snap(p, { from, skip = [] } = {}) {
    const { L } = this.ctx, tol = 11 / this.v.k, N = Object.entries(L.nodes).filter(([id]) => !skip.includes(id)).map(e => e[1]);
    this.guides = [];
    if (this.free) return { x: Math.round(p.x), y: Math.round(p.y) };
    const near = N.map(n => [M.dist(n, p), n]).sort((a, b) => a[0] - b[0])[0];
    if (near && near[0] < tol) return { x: near[1].x, y: near[1].y, node: true };
    const all = from ? [from, ...N] : N, out = { x: Math.round(p.x / 10) * 10, y: Math.round(p.y / 10) * 10 };
    for (const ax of ['x', 'y']) {
      const c = all.map(n => [Math.abs(n[ax] - p[ax]), n]).filter(e => e[0] < tol * .8).sort((a, b) => a[0] - b[0])[0];
      if (c) { out[ax] = c[1][ax]; out['g' + ax] = c[1]; }
    }
    const w = M.nearestWall({ ...L, walls: L.walls.filter(w => !skip.includes(w.a) && !skip.includes(w.b)) }, out, tol);
    if (w && w.d > .01 && !(out.gx && out.gy)) { out.x = w.q.x; out.y = w.q.y; }
    for (const ax of ['x', 'y']) if (out['g' + ax]) this.guides.push([out['g' + ax], out]);
    return { x: out.x, y: out.y };
  }

  /* ----- 指標 ----- */
  down(e) {
    if (e.button === 2) return;
    this.svg.setPointerCapture(e.pointerId);
    const s = this.local(e); this.ptr.set(e.pointerId, s);
    if (this.ptr.size === 2) {
      if (this.op?.live) this.ctx.restore();
      this.op = null; this.ghost = null; this.guides = [];
      const [a, b] = [...this.ptr.values()];
      this.pinch = { d: M.dist(a, b), c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      return;
    }
    if (this.ptr.size > 2) return;
    this.start = s; this.moved = false; this.free = e.altKey;
    const p = this.toPlan(e.clientX, e.clientY), { tool } = this.ctx;
    if (e.button === 1 || this.space) this.op = this.pan();
    else if (tool === 'select') this.op = this.opSelect(e, p);
    else if (tool === 'room') this.op = this.opRoom(p);
    else if (tool === 'wall') this.op = this.opWall(p);
    else if (tool === 'open') this.op = { move: q => this.hoverOpen(q), up: q => this.placeOpen(q) };
    else if (tool === 'tape') { const a = this.snap(p); this.tape = [a, a]; this.op = { move: q => { this.tape = [a, this.snap(q, { from: a })]; }, up: () => { this.guides = []; } }; }
    this.draw();
  }
  move(e) {
    const s = this.local(e); this.free = e.altKey; this.shift = e.shiftKey;
    if (this.ptr.has(e.pointerId)) this.ptr.set(e.pointerId, s);
    if (this.ptr.size === 2 && this.pinch) {
      const [a, b] = [...this.ptr.values()], d = M.dist(a, b), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      this.v.x += c.x - this.pinch.c.x; this.v.y += c.y - this.pinch.c.y;
      this.zoomAt(c, d / (this.pinch.d || 1)); this.pinch = { d, c }; return;
    }
    const p = this.toPlan(e.clientX, e.clientY);
    if (this.op) {
      if (!this.moved && M.dist(s, this.start) < (e.pointerType === 'touch' ? 8 : 4)) return;
      this.moved = true; this.op.move?.(p, s); this.draw(); return;
    }
    if (e.pointerType === 'touch') return;
    const { tool } = this.ctx;
    if (tool === 'wall') { const q = this.snap(p, { from: this.chain?.at }); this.ghost = this.chain ? { line: [this.chain.at, q], dot: q } : { dot: q }; this.draw(); }
    else if (tool === 'room' || tool === 'tape') { this.ghost = { dot: this.snap(p) }; this.draw(); }
    else if (tool === 'open') { this.hoverOpen(p); this.draw(); }
  }
  up(e) {
    if (!this.ptr.delete(e.pointerId)) return;
    if (this.pinch) { if (!this.ptr.size) this.pinch = null; return; }
    const op = this.op; this.op = null; this.free = e.altKey;
    op?.up?.(this.toPlan(e.clientX, e.clientY), this.moved);
    if (!this.chain) this.guides = [];
    this.draw();
  }
  abort(e) { this.ptr.delete(e.pointerId); if (!this.ptr.size) this.pinch = null; if (this.op?.live) this.ctx.restore(); this.op = null; this.ghost = null; this.draw(); }
  cancel() { const had = !!(this.op || this.chain || this.tape); if (this.op?.live) this.ctx.restore(); this.op = null; this.chain = null; this.ghost = null; this.tape = null; this.guides = []; this.draw(); return had; }

  pan(tap) { const v0 = { ...this.v }, s0 = this.start; return { move: (_, s) => { this.v.x = v0.x + s.x - s0.x; this.v.y = v0.y + s.y - s0.y; }, up: (_, moved) => { if (!moved) tap?.(); } }; }

  opSelect(e, p) {
    const { ctx } = this, { L } = ctx, el = e.target.closest('[data-k]'), kind = el?.dataset.k, id = el?.dataset.id;
    const live = (move, done) => ({ live: true, move: (q, s) => { move(q, s); ctx.live(); }, up: (_, moved) => { if (moved) { done?.(); ctx.commit(); } } });
    const cur = ctx.sel?.kind === 'item' && L.items.find(i => i.id === ctx.sel.id);
    if (kind === 'rot' && cur) return live(q => {
      const a = Math.atan2(q.y - cur.y, q.x - cur.x) * 180 / Math.PI - 90, st = this.shift ? 1 : 15;
      cur.r = ((Math.round(a / st) * st) % 360 + 360) % 360;
    });
    if (kind === 'size' && cur) {
      const [sx, sy] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][+id], [ax, ay] = M.axes(cur.r);
      const O = { x: cur.x - ax.x * sx * cur.w / 2 - ay.x * sy * cur.d / 2, y: cur.y - ax.y * sx * cur.w / 2 - ay.y * sy * cur.d / 2 };
      return live(q => {
        const dx = q.x - O.x, dy = q.y - O.y;
        cur.w = M.clamp(Math.round((dx * ax.x + dy * ax.y) * sx), 4, 1500); cur.d = M.clamp(Math.round((dx * ay.x + dy * ay.y) * sy), 2, 1500);
        cur.x = O.x + ax.x * sx * cur.w / 2 + ay.x * sy * cur.d / 2; cur.y = O.y + ax.y * sx * cur.w / 2 + ay.y * sy * cur.d / 2;
      });
    }
    if (kind === 'node' && L.nodes[id]) return live(q => M.moveNodes(L, { [id]: this.snap(q, { skip: [id] }) }), () => M.planarize(L));
    const isSel = ctx.sel?.kind === kind && ctx.sel?.id === id;
    if (!kind) return this.pan(() => ctx.select(null));
    if (kind === 'room' || (e.pointerType === 'touch' && !isSel)) return this.pan(() => ctx.select(kind, id));
    if (!isSel) ctx.select(kind, id);
    if (kind === 'item') return this.dragItem(L.items.find(i => i.id === id), p, live);
    if (kind === 'open') {
      const o = L.openings.find(o => o.id === id);
      return live(q => { const n = M.nearestWall(L, q, 120); if (n && n.g.len > 45) { o.wall = n.w.id; o.d = n.at; M.clampOpening(L, o); } });
    }
    if (kind === 'wall') {
      const w = L.walls.find(w => w.id === id), { n } = M.wallGeo(L, w), ids = M.chainNodes(L, w), P0 = Object.fromEntries(ids.map(i => [i, { ...L.nodes[i] }]));
      const base = P0[w.a], c0 = base.x * n.x + base.y * n.y, tol = 9 / this.v.k;
      return live(q => {
        let t = Math.round(((q.x - p.x) * n.x + (q.y - p.y) * n.y) / 5) * 5;
        for (const i in L.nodes) if (!P0[i]) { const c = L.nodes[i].x * n.x + L.nodes[i].y * n.y - c0; if (Math.abs(c - t) < tol) { t = c; break; } }
        M.moveNodes(L, Object.fromEntries(ids.map(i => [i, { x: P0[i].x + n.x * t, y: P0[i].y + n.y * t }])));
      }, () => M.planarize(L));
    }
  }
  dragItem(it, p, live) {
    const o = { x: it.x - p.x, y: it.y - p.y }, L = this.ctx.L, def = ITEMS[it.type];
    return live(q => { it.x = Math.round(q.x + o.x); it.y = Math.round(q.y + o.y); if (!this.free && !def.ceil) M.snapItem(L, it, { turn: !!def.wall }); });
  }

  opRoom(p) {
    const a = this.snap(p), { ctx } = this, { L } = ctx;
    const mk = q => ({ x: Math.min(a.x, q.x), y: Math.min(a.y, q.y), w: Math.abs(q.x - a.x), d: Math.abs(q.y - a.y) });
    return {
      move: q => { this.ghost = { rect: mk(this.snap(q)) }; },
      up: (q, moved) => {
        const r = moved ? mk(this.snap(q)) : { x: a.x, y: a.y, w: 360, d: 300 };
        this.ghost = null; this.guides = [];
        if (r.w < 60 || r.d < 60) return ctx.toast('房間太小了，請拖曳出至少 60 公分的範圍');
        M.addRect(L, r.x, r.y, r.w, r.d); M.planarize(L); ctx.commit();
        const hit = M.roomAt(ctx.rooms, { x: r.x + r.w / 2, y: r.y + r.d / 2 });
        ctx.setTool('select'); if (hit) ctx.select('room', hit.id);
      },
    };
  }
  opWall(p) {
    const { ctx } = this, { L } = ctx, fresh = !this.chain, a = fresh ? this.snap(p) : this.chain.at;
    if (fresh) { this.chain = { first: a, at: a }; this.ghost = { dot: a }; }
    const add = q => {
      if (M.dist(a, q) < 5) return false;
      M.addWall(L, a, q); M.planarize(L); ctx.commit();
      if (M.dist(q, this.chain.first) < 3) { this.endChain(); ctx.toast('房間已封閉'); } else { this.chain.at = q; this.ghost = { dot: q }; }
      return true;
    };
    return {
      move: q => { const s = this.snap(q, { from: a }); this.ghost = { line: [a, s], dot: s }; },
      up: (q, moved) => { if (moved || !fresh) add(this.snap(q, { from: a })); },
    };
  }
  endChain() { if (this.chain) { this.chain = null; this.ghost = null; this.guides = []; this.draw(); } }

  hoverOpen(p) {
    const n = M.nearestWall(this.ctx.L, p, Math.max(60, 40 / this.v.k));
    if (!n || n.g.len < 45) { this.ghost = null; return null; }
    const o = makeOpening(this.ctx.openType, n.w.id, n.at);
    o.fy = (p.x - n.g.a.x) * n.g.n.x + (p.y - n.g.a.y) * n.g.n.y < 0;
    M.clampOpening(this.ctx.L, o); this.ghost = { open: o };
    return o;
  }
  placeOpen(p) {
    const { ctx } = this, o = this.hoverOpen(p); this.ghost = null;
    if (!o) return ctx.toast('請點在牆上放置' + OPENINGS[ctx.openType].name);
    ctx.L.openings.push(o); ctx.setTool('select'); ctx.select('open', o.id); ctx.commit();
  }

  /* ----- 匯出 ----- */
  async png() {
    const b = M.bounds(this.ctx.L); if (!b) return null;
    const pad = 70, W = b.w + pad * 2, H = b.d + pad * 2, k = Math.min(3, 3600 / Math.max(W, H));
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); s.setAttribute('width', W * k); s.setAttribute('height', H * k); s.setAttribute('viewBox', `${b.x - pad} ${b.y - pad} ${W} ${H}`);
    const dim = (x1, y1, x2, y2, t, r) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#17191c" stroke-width="1.5"/><text font-size="16" stroke-width="8" transform="translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${r})" dy="5">${t}</text>`;
    s.innerHTML = `<style>${CSS}</style>${this.svg.querySelector('defs').outerHTML}<rect x="${b.x - pad}" y="${b.y - pad}" width="${W}" height="${H}" fill="#fff"/>${this.scene(1.1).join('')}`
      + dim(b.x, b.y - 38, b.x + b.w, b.y - 38, m2(b.w) + ' m', 0) + dim(b.x - 38, b.y, b.x - 38, b.y + b.d, m2(b.d) + ' m', -90);
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(s));
    await img.decode();
    const c = document.createElement('canvas'); c.width = W * k; c.height = H * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    this.draw();
    return new Promise(r => c.toBlob(r, 'image/png'));
  }
}

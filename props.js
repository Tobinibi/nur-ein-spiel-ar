// NUR EIN SPIEL? – Casino-Objekte (eine Quelle für Plakat-Sticker und AR)
// Lauflicht-Schild · Slot-Walze · Neonröhre · Casino-Chip. Jedes Objekt kennt seine Zeit t (Storyboard wie app.js)
// und „stirbt“ im Kipp-Moment auf seine eigene Art. Einheiten: Plakatbreite = 1.
import * as THREE from 'three';

export const PINK = '#ff2d8a', GOLD = '#f5c542';
export const SPINS = [                                   // Slot: Start, Stopps je Walze, Ziel-Symbol
  { start: 1.3, stops: [2.1, 2.45, 2.8], sym: 0 },
  { start: 4.0, stops: [4.8, 5.15, 5.5], sym: 0 },
  { start: 7.4, stops: [8.1, 8.5, 8.95], sym: 5 },
];
export const JACKPOTS = [SPINS[0].stops[2], SPINS[1].stops[2]];
export const NEON_DIE = 8.6;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = v => 1 - Math.pow(1 - clamp(v), 3);
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- Texturen (zwischengespeichert: viele Kopien teilen sich eine Textur) ----------
const _cache = new Map();
export const memo = (k, f) => { if (!_cache.has(k)) _cache.set(k, f()); return _cache.get(k); };
export function makeCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function grayTex(src) { return memo('gray' + src.uuid, () => grayTex0(src)); }
function grayTex0(src) {
  const img = src.image || src;
  const t = tex(makeCanvas(img.width, img.height, g => { g.filter = 'grayscale(1) brightness(.6) contrast(.85)'; g.drawImage(img, 0, 0); }));
  t.wrapS = src.wrapS ?? t.wrapS; t.wrapT = src.wrapT ?? t.wrapT; if (src.repeat) t.repeat.copy(src.repeat);
  return t;
}
export function glowTex(rgb) {
  return memo('glow' + rgb, () => tex(makeCanvas(256, 256, g => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, `rgba(${rgb},.85)`); r.addColorStop(.4, `rgba(${rgb},.3)`); r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  })));
}
const starTex = () => memo('star', () => tex(makeCanvas(128, 128, g => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(.2, 'rgba(255,220,120,.6)'); r.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = r; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, l = i % 2 ? 14 : 64; g.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l); }
  g.fill();
})));
function goldGrad(g, y0, y1) {
  const l = g.createLinearGradient(0, y0, 0, y1);
  l.addColorStop(0, '#fff7c8'); l.addColorStop(.45, '#f5c542'); l.addColorStop(.55, '#d9a12a'); l.addColorStop(1, '#8f5d0e');
  return l;
}
function bigText(g, text, x, y, size, fill, stroke = '#2a0610', sw = size * .09) {
  g.font = `${size}px Anton, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = sw * 2.2; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(text, x + sw * .6, y + sw * .9);
  g.lineWidth = sw; g.strokeStyle = stroke; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y);
}
const mat = (o = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });
const std = (o = {}) => new THREE.MeshStandardMaterial({ metalness: .35, roughness: .35, ...o });

export function addLights(root) {
  root.add(new THREE.HemisphereLight(0xfff2f6, 0x301020, 1.4));
  const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(.6, 1, 1.4); root.add(d);
  const p = new THREE.PointLight(0xff2d8a, 2, 3); p.position.set(0, -.1, .5); root.add(p);
}

// ---------- Basis: Glow + Funkeln ----------
class Prop {
  constructor(w, h, rgb) {
    this.group = new THREE.Group(); this.width = w; this.height = h; this.still = false; this.grayed = false;
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.9, h * 2.1), mat({ map: glowTex(rgb), blending: THREE.AdditiveBlending, opacity: 0 }));
    this.glow.position.z = -.03; this.glow.renderOrder = 1; this.group.add(this.glow);
    this.sparks = []; const st = starTex();
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(.05, .05), mat({ map: st, blending: THREE.AdditiveBlending }));
      const a = rnd(0, Math.PI * 2); s.position.set(Math.cos(a) * w * rnd(.45, .62), Math.sin(a) * h * rnd(.5, .7), .05);
      s.userData.ph = rnd(0, 6); s.renderOrder = 6; this.sparks.push(s); this.group.add(s);
    }
  }
  fx(t) {
    this.glow.material.opacity = t < 1 ? 0 : t < 7 ? .6 + .15 * Math.sin(t * 6) : clamp(.6 * (9 - t) / 2);
    for (const s of this.sparks) {
      const k = t > 1 && t < 7.2 ? Math.pow(Math.max(0, Math.sin(t * 4 + s.userData.ph)), 4) : 0;
      s.scale.setScalar(.05 + k * 1.4); s.material.opacity = k; s.rotation.z = t + s.userData.ph;
    }
  }
  flicker(p) { return !this.still && Math.random() < p; }
}

// ---------- 1 · Lauflicht-Schild „BONUS 200 %“ ----------
export class Sign extends Prop {
  constructor() {
    const W = .34, H = .22, D = .035; super(W + .03, H + .03, '255,200,90');
    this.body = new THREE.Mesh(new THREE.BoxGeometry(W + .03, H + .03, D), std({ color: 0xc9971f, metalness: .85, roughness: .28 }));
    this.faceTex = memo('signFace', () => tex(makeCanvas(1024, 662, (g, w, h) => {
      g.fillStyle = '#1a0610'; g.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2 + 10; g.save(); g.beginPath(); g.rect(64, 64, w - 128, h - 128); g.clip();
      for (let i = 0; i < 28; i++) { g.fillStyle = i % 2 ? '#d10f4a' : '#ff3d7f'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 900, i * Math.PI / 14, (i + 1) * Math.PI / 14); g.fill(); }
      const v = g.createRadialGradient(cx, cy, 100, cx, cy, 560); v.addColorStop(0, 'rgba(255,240,200,.35)'); v.addColorStop(1, 'rgba(40,0,15,.65)');
      g.fillStyle = v; g.fillRect(0, 0, w, h); g.restore();
      g.lineWidth = 14; g.strokeStyle = goldGrad(g, 50, h - 50); g.strokeRect(64, 64, w - 128, h - 128);
      bigText(g, 'BONUS', w / 2, 205, 190, '#ffffff');
      bigText(g, '200 %', w / 2, 440, 300, goldGrad(g, 300, 570));
    })));
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat({ map: this.faceTex, transparent: false, depthWrite: true }));
    this.face.position.z = D / 2 + .001; this.group.add(this.body, this.face);
    // Glühbirnen rundum
    this.bulbs = []; const m = .012, step = .021, gt = glowTex('255,230,150');
    const pts = []; const x0 = -W / 2 + m, x1 = W / 2 - m, y0 = -H / 2 + m, y1 = H / 2 - m;
    for (let x = x0; x < x1; x += step) pts.push([x, y1]); for (let y = y1; y > y0; y -= step) pts.push([x1, y]);
    for (let x = x1; x > x0; x -= step) pts.push([x, y0]); for (let y = y0; y < y1; y += step) pts.push([x0, y]);
    for (const [x, y] of pts) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(.0068, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(.045, .045), mat({ map: gt, blending: THREE.AdditiveBlending }));
      b.position.set(x, y, D / 2 + .006); gl.position.set(x, y, D / 2 + .012); gl.renderOrder = 5;
      b.userData = { glow: gl, die: rnd(7.1, 9.6) }; this.bulbs.push(b); this.group.add(b, gl);
    }
  }
  update(t) {
    this.fx(t); const k = Math.floor(t * 12);
    this.bulbs.forEach((b, i) => {
      const alive = t < b.userData.die; let on = alive && (i + k) % 3 !== 0;
      if (t >= 7 && alive && this.flicker(.3)) on = !on;
      b.material.color.set(on ? 0xfff3c4 : alive ? 0x8a5a14 : 0x2e2a2b); b.userData.glow.material.opacity = on ? .95 : 0;
    });
    if (t >= 9 && !this.grayed) { this.grayed = true; this.face.material.map = grayTex(this.faceTex); this.body.material.color.set(0x55504c); this.face.material.needsUpdate = true; }
  }
  reset() { this.grayed = false; this.face.material.map = this.faceTex; this.face.material.needsUpdate = true; this.body.material.color.set(0xc9971f); }
}

// ---------- 2 · Slot-Walze „JETZT EINZAHLEN“ ----------
const N = 6, VIS = 1.5;
function stripCanvas(warn = 'MAHNUNG') {
  return makeCanvas(256, 256 * N, g => {
    g.fillStyle = '#fbf3e4'; g.fillRect(0, 0, 256, 256 * N);
    const cell = (i, f) => { g.save(); g.translate(128, 256 * i + 128); f(); g.restore(); };
    cell(0, () => bigText(g, '7', 0, 6, 230, '#e0103a', GOLD, 14));
    cell(1, () => { g.strokeStyle = '#2f8a2a'; g.lineWidth = 9; g.beginPath(); g.moveTo(-40, 20); g.quadraticCurveTo(-10, -60, 30, -80); g.moveTo(40, 25); g.quadraticCurveTo(30, -40, 30, -80); g.stroke();
      for (const [x, y] of [[-42, 40], [42, 45]]) { const r = g.createRadialGradient(x - 14, y - 14, 4, x, y, 46); r.addColorStop(0, '#ff8a9a'); r.addColorStop(1, '#a3001c'); g.fillStyle = r; g.beginPath(); g.arc(x, y, 44, 0, 7); g.fill(); } });
    cell(2, () => { g.fillStyle = '#111'; g.beginPath(); g.roundRect(-100, -48, 200, 96, 16); g.fill(); g.fillStyle = '#fff'; g.font = '78px Anton'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BAR', 0, 4); });
    cell(3, () => { g.fillStyle = goldGrad(g, -90, 90); g.strokeStyle = '#7a4c0a'; g.lineWidth = 8; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, l = i % 2 ? 40 : 95; g.lineTo(Math.cos(a) * l, Math.sin(a) * l); } g.closePath(); g.fill(); g.stroke(); });
    cell(4, () => { const l = g.createLinearGradient(-80, -90, 80, 90); l.addColorStop(0, '#9be7ff'); l.addColorStop(1, '#1565c0'); g.fillStyle = l; g.beginPath(); g.moveTo(0, -95); g.lineTo(80, 0); g.lineTo(0, 95); g.lineTo(-80, 0); g.closePath(); g.fill(); g.strokeStyle = '#0d3c7a'; g.lineWidth = 7; g.stroke(); });
    cell(5, () => { g.fillStyle = '#d0021b'; g.beginPath(); g.moveTo(0, -95); g.lineTo(88, 55); g.lineTo(-88, 55); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.font = '110px Anton'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 0, 8); g.fillStyle = '#d0021b'; g.font = '40px Anton'; g.fillText(warn, 0, 96); });
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; for (let i = 1; i < N; i++) { g.beginPath(); g.moveTo(0, i * 256); g.lineTo(256, i * 256); g.stroke(); }
  });
}
export class Slot extends Prop {
  constructor({ head = 'JETZT EINZAHLEN', warn = 'MAHNUNG' } = {}) {
    const W = .27, H = .25, D = .09; super(W, H + .08, '255,45,138');
    this.bodyMat = std({ color: 0xc8103e, emissive: 0x2a0008 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), this.bodyMat);
    this.frontTex = memo('slotFront', () => tex(makeCanvas(810, 750, (g, w, h) => {
      const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#ff3d7f'); l.addColorStop(1, '#a5082f'); g.fillStyle = l; g.fillRect(0, 0, w, h);
      g.lineWidth = 22; g.strokeStyle = goldGrad(g, 0, h); g.strokeRect(11, 11, w - 22, h - 22);
      g.fillStyle = '#16060c'; g.beginPath(); g.roundRect(60, 150, w - 120, 360, 24); g.fill();
      g.lineWidth = 12; g.strokeStyle = goldGrad(g, 150, 510); g.stroke();
      bigText(g, '7 7 7', w / 2, 80, 110, goldGrad(g, 30, 130));
      bigText(g, '∞ LUCKY LOOP', w / 2, 600, 70, '#ffffff'); bigText(g, 'MEGA WIN', w / 2, 690, 54, goldGrad(g, 660, 720));
    })));
    this.front = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: this.frontTex }));
    this.front.position.z = D / 2 + .001;
    this.headTex = memo('slotHead' + head, () => tex(makeCanvas(900, 230, (g, w, h) => {
      g.fillStyle = '#2a0610'; g.beginPath(); g.roundRect(0, 0, w, h, 40); g.fill();
      g.lineWidth = 14; g.strokeStyle = goldGrad(g, 0, h); g.stroke();
      for (let x = 40; x < w - 20; x += 56) for (const y of [26, h - 26]) { g.fillStyle = '#fff3c4'; g.shadowColor = '#ffd36b'; g.shadowBlur = 16; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
      g.shadowBlur = 0; bigText(g, head, w / 2, h / 2 + 6, 112, goldGrad(g, 60, 170));
    })));
    this.head = new THREE.Mesh(new THREE.PlaneGeometry(W + .03, (W + .03) * 230 / 900), new THREE.MeshBasicMaterial({ map: this.headTex, transparent: true }));
    this.head.position.set(0, H / 2 + .036, D / 2 - .01);
    const headBox = new THREE.Mesh(new THREE.BoxGeometry(W + .02, .07, D * .8), this.bodyMat); headBox.position.set(0, H / 2 + .035, -.01);
    this.group.add(body, headBox, this.front, this.head);
    // Walzen
    const strip = memo('strip' + warn, () => stripCanvas(warn)); this.reels = [];
    const rw = (W - .07) / 3 * .92, rh = rw * 1.55, shade = memo('shade', () => tex(makeCanvas(64, 256, (g, w, h) => {
      const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(0,0,0,.85)'); l.addColorStop(.28, 'rgba(0,0,0,0)'); l.addColorStop(.5, 'rgba(255,255,255,.12)'); l.addColorStop(.72, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.85)');
      g.fillStyle = l; g.fillRect(0, 0, w, h);
    })));
    for (let r = 0; r < 3; r++) {
      const t = tex(strip); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, VIS / N);
      const reel = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), new THREE.MeshBasicMaterial({ map: t }));
      const x = (r - 1) * (rw + .008), y = H * (.5 - 330 / 750);
      reel.position.set(x, y, D / 2 + .002);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), mat({ map: shade })); sh.position.set(x, y, D / 2 + .003);
      this.reels.push({ mesh: reel, tex: t, p: [3, 1, 2][r], from: 0, to: 0 }); this.group.add(reel, sh);
    }
    const line = new THREE.Mesh(new THREE.PlaneGeometry(W - .05, .003), new THREE.MeshBasicMaterial({ color: 0xff2d55 }));
    line.position.set(0, H * (.5 - 330 / 750), D / 2 + .004); this.group.add(line);
    // Hebel
    this.lever = new THREE.Group(); this.lever.position.set(W / 2 + .014, -.01, 0);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .13, 12), std({ color: 0xdddddd, metalness: .95, roughness: .15 })); rod.position.y = .065;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.02, 20, 14), std({ color: 0xff1744, roughness: .2, emissive: 0x330008 })); knob.position.y = .135;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .02, 16), std({ color: 0xc9971f, metalness: .9 })); hub.rotation.z = Math.PI / 2;
    this.lever.add(rod, knob, hub); this.group.add(this.lever);
    this.reset();
  }
  reset() {
    this.si = -1; this.reels.forEach((r, i) => { r.p = [3, 1, 2][i]; });
    this.grayed = false; this.front.material.map = this.frontTex; this.head.material.map = this.headTex; this.bodyMat.color.set(0xc8103e);
    [this.front, this.head].forEach(m => m.material.needsUpdate = true); this.show(0);
  }
  setReels(arr) { this.reels.forEach((r, i) => { r.p = arr[i]; }); this.lever.rotation.x = 0; this.show(); }
  show() { for (const r of this.reels) r.tex.offset.y = 1 - (r.p + .5) / N - (VIS / 2) / N; }
  update(t) {
    this.fx(t);
    while (this.si + 1 < SPINS.length && t >= SPINS[this.si + 1].start) {
      if (this.si >= 0) this.reels.forEach(r => r.p = r.to);
      const S = SPINS[++this.si];
      this.reels.forEach((r, i) => { r.from = r.p; const base = r.p + N * (3 + i); r.to = base + (((S.sym - base) % N) + N) % N; });
    }
    let pull = 0;
    if (this.si >= 0) {
      const S = SPINS[this.si]; pull = Math.sin(Math.PI * clamp((t - S.start + .35) / .7));
      this.reels.forEach((r, i) => {
        const stop = S.stops[i], u = clamp((t - S.start) / (stop - S.start));
        const after = t - stop, bounce = after > 0 && after < .3 ? -.12 * Math.sin(after * Math.PI / .3) : 0;
        r.p = r.from + (r.to - r.from) * (1 - Math.pow(1 - u, 2.2)) + bounce;
      });
    }
    this.lever.rotation.x = .9 * pull; this.show();
    if (t >= 9 && !this.grayed) {                        // alles grau – nur die rote MAHNUNG bleibt
      this.grayed = true; this.front.material.map = grayTex(this.frontTex); this.head.material.map = grayTex(this.headTex);
      this.bodyMat.color.set(0x4a4644); [this.front, this.head].forEach(m => m.material.needsUpdate = true);
    }
  }
}

// ---------- 3 · Neonröhre „NUR HEUTE · NUR FÜR DICH“ ----------
function neonCanvas(on) {
  return makeCanvas(1024, 360, (g, w) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineCap = 'round';
    const line = (text, y, size, col, core) => {
      g.font = `${size}px Anton, Impact, sans-serif`;
      if (on) { for (const b of [42, 18]) { g.shadowColor = col; g.shadowBlur = b; g.lineWidth = 13; g.strokeStyle = col; g.strokeText(text, w / 2, y); }
        g.shadowBlur = 0; g.lineWidth = 5; g.strokeStyle = core; g.strokeText(text, w / 2, y); }
      else { g.lineWidth = 13; g.strokeStyle = '#3d3539'; g.strokeText(text, w / 2, y); g.lineWidth = 3; g.strokeStyle = '#6d6266'; g.strokeText(text, w / 2 - 2, y - 2); }
    };
    line('NUR HEUTE', 135, 180, PINK, '#ffe0ef'); line('NUR FÜR DICH', 282, 96, '#ffc94a', '#fff4d0');
  });
}
export class Neon extends Prop {
  constructor() {
    const W = .42, H = W * 360 / 1024; super(W, H, '255,45,138');
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.05, H * 1.12), mat({ map: memo('neonBack', () => tex(makeCanvas(1024, 400, (g, w, h) => {
      g.fillStyle = 'rgba(12,4,9,.78)'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 36); g.fill();
      g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.22)'; g.stroke();
      for (const [x, y] of [[40, 40], [w - 40, 40], [40, h - 40], [w - 40, h - 40]]) { g.fillStyle = '#b9b2b5'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
    }))) }));
    back.position.z = -.004;
    this.texOn = memo('neonOn', () => tex(neonCanvas(true))); this.texOff = memo('neonOff', () => tex(neonCanvas(false)));
    this.tube = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat({ map: this.texOn, blending: THREE.AdditiveBlending })); this.tube.renderOrder = 4;
    this.group.add(back, this.tube);
  }
  reset() { this.dead = false; this.tube.material.map = this.texOn; this.tube.material.blending = THREE.AdditiveBlending; this.tube.material.needsUpdate = true; }
  update(t) {
    this.fx(t); const m = this.tube.material;
    if (t >= NEON_DIE) { if (!this.dead) { this.dead = true; m.map = this.texOff; m.blending = THREE.NormalBlending; m.opacity = 1; m.needsUpdate = true; } return; }
    m.opacity = t >= 7.2 ? (this.flicker(.5) ? .08 : 1) : this.flicker(.012) ? .35 : 1;
    if (t >= 7.2) this.glow.material.opacity *= m.opacity;
  }
}

// ---------- 4 · Casino-Chip „LIMITED TIME ONLY!“ ----------
export class Chip extends Prop {
  constructor() {
    const R = .11, Hc = .02; super(R * 2, R * 2, '255,200,90');
    this.faceTex = memo('chipFace', () => tex(makeCanvas(512, 512, g => {
      g.translate(256, 256); g.fillStyle = '#e3125f'; g.beginPath(); g.arc(0, 0, 256, 0, 7); g.fill();
      for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-34, -254, 68, 62); g.restore(); }
      g.setLineDash([14, 10]); g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.arc(0, 0, 182, 0, 7); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#1b0710'; g.beginPath(); g.arc(0, 0, 165, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = goldGrad(g, -165, 165); g.stroke();
      bigText(g, '∞', 0, -92, 70, goldGrad(g, -120, -60), '#2a0610', 5);
      bigText(g, 'LIMITED', 0, -6, 92, goldGrad(g, -50, 40), '#2a0610', 7);
      bigText(g, 'TIME ONLY!', 0, 82, 54, '#ffffff', '#2a0610', 5);
    })));
    this.faceTex.center.set(.5, .5); this.faceTex.rotation = Math.PI / 2;
    this.sideTex = memo('chipSide', () => tex(makeCanvas(512, 32, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#e3125f'; g.fillRect(i * w / 16, 0, w / 16, h); } })));
    this.mats = [this.sideTex, this.faceTex, this.faceTex].map(m => std({ map: m, emissiveMap: m, emissive: 0xffffff, emissiveIntensity: .45, metalness: .1, roughness: .4 }));
    this.chip = new THREE.Mesh(new THREE.CylinderGeometry(R, R, Hc, 72, 1), this.mats);
    this.chip.rotation.x = Math.PI / 2; this.spinner = new THREE.Group(); this.spinner.add(this.chip); this.group.add(this.spinner);
  }
  reset() { this.grayed = false; this.a = 0; this.mats.forEach((m, i) => { m.map = m.emissiveMap = i ? this.faceTex : this.sideTex; m.needsUpdate = true; }); }
  update(t, dt = 0) {
    this.fx(t);
    const speed = t < 1 ? 0 : t < 7 ? 3.2 : t < 9 ? 3.2 * (9 - t) / 2 : 0;
    this.a = (this.a || 0) + speed * dt;
    if (t >= 9) this.a += (Math.round(this.a / Math.PI) * Math.PI - this.a) * clamp(dt * 4);   // kommt flach zum Liegen
    this.spinner.rotation.y = this.still ? .45 : this.a;
    if (t >= 9 && !this.grayed) { this.grayed = true; const gf = grayTex(this.faceTex), gs = grayTex(this.sideTex); gf.center.set(.5, .5); gf.rotation = this.faceTex.rotation;
      this.mats.forEach((m, i) => { m.map = m.emissiveMap = i ? gf : gs; m.emissiveIntensity = .25; m.needsUpdate = true; }); }
  }
}

// ---------- 5 · Siegel „GRATIS!“ ----------
export class Badge extends Prop {
  constructor({ text = 'GRATIS!', sub = '100 % BONUS' } = {}) {
    const R = .11; super(R * 2, R * 2, '255,210,80');
    const shape = new THREE.Shape(), n = 24;
    for (let i = 0; i <= n * 2; i++) { const a = i * Math.PI / n, r = i % 2 ? R * .84 : R; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    this.bodyMat = std({ color: 0xf5c542, metalness: .85, roughness: .22, emissive: 0x3a2600 });
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .018, bevelEnabled: true, bevelThickness: .007, bevelSize: .005, bevelSegments: 4, curveSegments: 4 }), this.bodyMat);
    body.position.z = -.009;
    this.faceTex = memo('badgeFace' + text + sub, () => tex(makeCanvas(512, 512, g => {
      g.translate(256, 256);
      const r = g.createRadialGradient(-60, -70, 20, 0, 0, 256); r.addColorStop(0, '#ff5a7a'); r.addColorStop(.6, '#d0103e'); r.addColorStop(1, '#7d0622');
      g.fillStyle = r; g.beginPath(); g.arc(0, 0, 250, 0, 7); g.fill();
      g.lineWidth = 16; g.strokeStyle = goldGrad(g, -250, 250); g.beginPath(); g.arc(0, 0, 236, 0, 7); g.stroke();
      g.setLineDash([10, 12]); g.lineWidth = 5; g.strokeStyle = '#ffe9a8'; g.beginPath(); g.arc(0, 0, 205, 0, 7); g.stroke(); g.setLineDash([]);
      for (const a of [-2.2, -.95, .95, 2.2]) { g.save(); g.rotate(a); g.fillStyle = '#ffe9a8'; g.font = '44px Anton'; g.textAlign = 'center'; g.fillText('★', 0, -150); g.restore(); }
      g.rotate(-.14); bigText(g, text, 0, 10, text.length > 7 ? 128 : 150, goldGrad(g, -60, 80), '#3a0612', 12);
      bigText(g, sub, 0, 112, 44, '#ffffff', '#3a0612', 4);
    })));
    this.face = new THREE.Mesh(new THREE.CircleGeometry(R * .78, 64), new THREE.MeshBasicMaterial({ map: this.faceTex }));
    this.face.position.z = .0175; this.group.add(body, this.face);
  }
  reset() { this.grayed = false; this.face.material.map = this.faceTex; this.face.material.needsUpdate = true; this.bodyMat.color.set(0xf5c542); }
  update(t) {
    this.fx(t);
    this.face.rotation.z = t > 1 && t < 7 ? Math.sin(t * 3) * .06 : 0;
    if (t >= 9 && !this.grayed) { this.grayed = true; this.face.material.map = grayTex(this.faceTex); this.face.material.needsUpdate = true; this.bodyMat.color.set(0x6a6560); }
  }
}

export const PROPS = { sign: Sign, slot: Slot, neon: Neon, chip: Chip, badge: Badge };

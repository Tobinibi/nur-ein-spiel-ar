// NUR EIN SPIEL? – Motiv 3 · WebAR-Prototyp
// Bild-Tracking aufs Plakat (MindAR + three.js). Storyboard ca. 15 s:
// 0–1 s Sticker lösen sich · 1–7 s Gewinnregen · 7–9 s Kipp-Moment · 9–12 s Mahnungen fallen · 12–15 s Auflösung.
// ?demo=1 spielt alles ohne Kamera über dem Plakat ab (Test, Stills, Bildschirmaufnahme).
import * as THREE from 'three';
import { PROPS, addLights, SPINS, JACKPOTS, NEON_DIE } from './props.js';

const DEMO = new URLSearchParams(location.search).has('demo');
const H = 841 / 594;                                   // Plakat: Breite = 1 Einheit (MindAR-Konvention)
const mm = (x, y, z = 0) => new THREE.Vector3(x / 594 - 0.5, H / 2 - y / 594, z);
const SCREEN = mm(296, 360);                           // Mitte des Laptop-Screens auf dem Plakat
const END_AT = 12, DUR = 15;
const PINK = '#ff2d8a', GOLD = '#f5c542';

const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = v => 1 - Math.pow(1 - clamp(v), 3);
const back = v => { const x = clamp(v) - 1; return 1 + 2.70158 * x * x * x + 1.70158 * x * x; };
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// ---------- Texturen ----------
function makeCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

const T = {
  seven: () => tex(makeCanvas(256, 320, (g, w, h) => {
    g.font = '280px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = PINK; g.shadowBlur = 40; g.lineWidth = 12; g.strokeStyle = GOLD;
    g.strokeText('7', w / 2, h / 2 + 10); g.fillStyle = '#ff5fae'; g.fillText('7', w / 2, h / 2 + 10);
  })),
  coin: () => tex(makeCanvas(256, 256, (g, w) => {
    const r = g.createRadialGradient(100, 90, 10, 128, 128, 120);
    r.addColorStop(0, '#fff3b0'); r.addColorStop(.5, GOLD); r.addColorStop(1, '#a8741a');
    g.shadowColor = GOLD; g.shadowBlur = 20; g.fillStyle = r; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0; g.lineWidth = 10; g.strokeStyle = '#8a5a10'; g.beginPath(); g.arc(128, 128, 88, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#7a4c0a'; g.font = '130px Anton, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('∞', 128, 132);
  })),
  billFront: () => tex(makeCanvas(512, 240, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#ff4f9e'); l.addColorStop(1, '#b0105a');
    g.fillStyle = l; g.fillRect(0, 0, w, h);
    g.strokeStyle = GOLD; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = GOLD; g.font = '120px Anton, sans-serif'; g.textBaseline = 'middle'; g.fillText('100', 36, h / 2 + 6);
    g.fillStyle = '#fff'; g.font = '44px Anton, sans-serif'; g.fillText('∞ LUCKY LOOP', 250, 80);
    g.font = '28px Anton, sans-serif'; g.fillText('FREISPIEL-GUTSCHEIN', 250, 170);
  })),
  billBack: text => tex(makeCanvas(512, 240, (g, w, h) => {
    g.fillStyle = '#f4efe6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#bbb'; g.lineWidth = 3; for (let y = 140; y < 225; y += 18) { g.beginPath(); g.moveTo(30, y); g.lineTo(w - 30, y); g.stroke(); }
    g.fillStyle = '#111'; g.font = '24px system-ui, sans-serif'; g.fillText('Offener Betrag: ' + pick(['1.240,00 €', '3.870,55 €', '612,90 €', '9.400,00 €']), 30, 125);
    g.save(); g.translate(w / 2, 62); g.rotate(-0.05);
    g.fillStyle = '#d0021b'; g.font = '50px Anton, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 0);
    g.strokeStyle = '#d0021b'; g.lineWidth = 5; g.strokeRect(-w / 2 + 20, -36, w - 40, 72); g.restore();
  })),
  neon: (text, color) => tex(makeCanvas(512, 160, (g, w, h) => {
    g.font = '110px Anton, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 36; g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2 + 6);
    g.shadowBlur = 12; g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 6);
  })),
  glow: () => tex(makeCanvas(256, 256, g => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(255,45,138,.9)'); r.addColorStop(.45, 'rgba(255,45,138,.35)'); r.addColorStop(1, 'rgba(255,45,138,0)');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  })),
};
const MAHNUNGEN = ['LETZTE MAHNUNG', 'KONTO ÜBERZOGEN', 'ZAHLUNGSERINNERUNG', 'INKASSO', 'RÜCKLASTSCHRIFT'];
const NEON = [['JACKPOT!', PINK], ['WIN', GOLD], ['777', PINK], ['BONUS', GOLD], ['MEGA WIN', PINK]];

function grayTexture(img) {
  return tex(makeCanvas(img.width, img.height, g => { g.filter = 'grayscale(1) brightness(.62) contrast(.9)'; g.drawImage(img, 0, 0); }));
}

// Sticker vom Plakat (Mitte/Größe/Drehung wie im InDesign-Layout, mm). prop = Casino-Objekt aus props.js,
// to = wohin es fliegt (mm + Tiefe), grow = wie viel größer es wird. Pose = Drehung wie im Plakat-Render.
const STICKERS = [
  { prop: 'sign', x: 112, y: 342, w: 212, h: 156, rot: 5, to: [70, 300, .44], grow: 1.75, droop: -.5, pose: [-.12, .38, .1] },
  { prop: 'slot', x: 497, y: 262, w: 172, h: 191, rot: -4, to: [515, 215, .5], grow: 1.6, droop: .45, pose: [.14, -.34, -.06] },
  { prop: 'chip', x: 512, y: 418, w: 150, h: 152, rot: 0, to: [535, 445, .38], grow: 1.8, droop: -.4, pose: [.5, .45, -.25] },
  { prop: 'neon', x: 152, y: 612, w: 252, h: 118, rot: 3, to: [150, 575, .3], grow: 1.55, droop: .5, pose: [-.1, .3, .05] },
  { src: 'sale', x: 418, y: 332, w: 48, h: 48, rot: -10, depth: .14, droop: .6 },
  { src: 'lucky', x: 300, y: 288, w: 77, h: 14.3, rot: -6, depth: .09, droop: -.3 },
];

// ---------- Ton (WebAudio, synthetisiert – keine Lizenzfragen) ----------
class Sound {
  init() { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); return this.ctx.resume(); }
  stop() { if (this.master) { this.master.gain.cancelScheduledValues(0); this.master.gain.value = 0; this.master.disconnect(); this.master = null; } }
  start() {
    if (!this.ctx) return;
    this.stop();
    const c = this.ctx, t0 = c.currentTime + .05;
    const master = this.master = c.createGain(); master.connect(c.destination);
    const music = c.createGain(); music.connect(master);
    music.gain.setValueAtTime(1, t0 + 6.999); music.gain.setValueAtTime(0, t0 + 7);   // harter Abbruch bei 7 s
    const env = (node, at, peak, dur) => { node.gain.setValueAtTime(0, at); node.gain.linearRampToValueAtTime(peak, at + .005); node.gain.exponentialRampToValueAtTime(.0001, at + dur); };
    const tone = (type, f, at, peak, dur, dest = music) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.connect(g); g.connect(dest); env(g, at, peak, dur); o.start(at); o.stop(at + dur + .05); };
    // Neon-Brummen
    const hum = c.createOscillator(), lp = c.createBiquadFilter(), hg = c.createGain();
    hum.type = 'sawtooth'; hum.frequency.value = 55; lp.type = 'lowpass'; lp.frequency.value = 280;
    hum.connect(lp); lp.connect(hg); hg.connect(music); hg.gain.setValueAtTime(0, t0); hg.gain.linearRampToValueAtTime(.07, t0 + 1);
    hum.start(t0); hum.stop(t0 + 7.1);
    // Jackpot-Akkord + Slot-Gedudel + Münzen
    [523, 659, 784, 1047].forEach(f => tone('triangle', f, t0 + 1, .06, 1.2));
    const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
    for (let t = 1.1; t < 7; t += .11) tone('square', pick(scale), t0 + t, .028, .09);
    for (let i = 0; i < 46; i++) { const at = t0 + rnd(1, 6.95), f = rnd(2600, 4300); tone('sine', f, at, .07, .22); tone('sine', f * 1.51, at, .03, .15); }
    // Ein einzelnes Klirren läuft ins Leere (Echo)
    const dl = c.createDelay(1), fb = c.createGain(), wet = c.createGain();
    dl.delayTime.value = .34; fb.gain.value = .55; wet.gain.value = .8; dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master);
    tone('sine', 3300, t0 + 7.45, .09, .5, dl); tone('sine', 3300, t0 + 7.45, .09, .5, master);
    // Slot: Hebel, rattern, Walzen-Stopps (der letzte Dreh läuft in der Stille → MAHNUNG)
    const nb = c.createBuffer(1, c.sampleRate * .05, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length);
    const click = (at, peak, f, dest) => { const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
      s.buffer = nb; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.5; s.connect(bp); bp.connect(g); g.connect(dest); g.gain.value = peak; s.start(at); };
    for (const S of SPINS) {
      const dest = S.start < 7 ? music : master, end = S.stops[2];
      click(t0 + S.start - .3, .5, 900, dest);
      for (let t = S.start; t < end; t += .045 + .1 * clamp((t - S.start) / (end - S.start)) ** 2) click(t0 + t, .16, 2600, dest);
      S.stops.forEach(st => { click(t0 + st, .45, 700, dest); tone('sine', 140, t0 + st, .12, .18, dest); });
    }
    JACKPOTS.forEach(j => [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => tone('square', f, t0 + j + .05 + i * .06, .05, .25)));
    tone('sine', 98, t0 + SPINS[2].stops[2], .12, 1.8, master); tone('sine', 104, t0 + SPINS[2].stops[2], .1, 1.8, master);
    // Neon knistert und stirbt
    for (let i = 0; i < 16; i++) click(t0 + rnd(7.2, NEON_DIE), rnd(.1, .3), 4200, master);
    click(t0 + NEON_DIE, .7, 1800, master); tone('sawtooth', 60, t0 + NEON_DIE, .05, .25, master);
    // Raumrauschen in der Stille
    const n = c.createBufferSource(), buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = buf; n.loop = true; const nf = c.createBiquadFilter(), ng = c.createGain();
    nf.type = 'lowpass'; nf.frequency.value = 500; n.connect(nf); nf.connect(ng); ng.connect(master);
    ng.gain.setValueAtTime(0, t0); ng.gain.setValueAtTime(0, t0 + 9); ng.gain.linearRampToValueAtTime(.012, t0 + 10);
    n.start(t0); n.stop(t0 + DUR + 2);
  }
}

// ---------- Show ----------
class Show {
  constructor(root, sound) {
    this.root = root; this.sound = sound; this.t = -1; this.ended = false;
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .95),
      new THREE.MeshBasicMaterial({ map: T.glow(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    this.glow.position.copy(SCREEN).setZ(.01); root.add(this.glow);
    this.stickers = []; this.parts = [];
    this.texSeven = T.seven(); this.texCoin = T.coin(); this.texBill = T.billFront();
    this.texNeon = NEON.map(([s, col]) => T.neon(s, col));
  }
  async load() {
    await document.fonts.load('100px Anton');
    addLights(this.root); this.props = []; this.burst = [];
    const loader = new THREE.TextureLoader();
    for (const s of STICKERS.filter(s => s.prop)) {
      const p = new PROPS[s.prop](); p.reset?.(); this.root.add(p.group);
      const s0 = (s.w / 594) / (p.width * 1.1);
      p.userData = { ...s, base: mm(s.x, s.y, .01), to: mm(s.to[0], s.to[1], s.to[2]), s0, s1: s0 * s.grow, r0: THREE.MathUtils.degToRad(s.rot) };
      const scar = new THREE.Mesh(new THREE.PlaneGeometry(s.w / 594 * .9, s.h / 594 * .85),
        new THREE.MeshBasicMaterial({ color: 0x0b0508, transparent: true, opacity: 0, depthWrite: false }));
      scar.position.copy(mm(s.x, s.y, .0015)); scar.rotation.z = p.userData.r0; this.root.add(scar); p.userData.scar = scar;
      this.props.push(p);
    }
    for (let i = 0; i < 36; i++) {                      // Münzregen aus dem Automaten (Jackpot)
      const c = new THREE.Mesh(new THREE.PlaneGeometry(.075, .075), new THREE.MeshBasicMaterial({ map: this.texCoin, transparent: true, depthWrite: false }));
      c.userData = { j: JACKPOTS[i % 2], v: new THREE.Vector3(rnd(-.55, .55), rnd(.5, 1.05), rnd(.15, .6)), spin: rnd(4, 9) };
      c.visible = false; c.renderOrder = 4; this.root.add(c); this.burst.push(c);
    }
    for (const s of STICKERS.filter(s => s.src)) {
      const map = await loader.loadAsync(`assets/${s.src}.png`); map.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w / 594, s.h / 594),
        new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.userData = { ...s, map, gray: grayTexture(map.image), base: mm(s.x, s.y, .003), r0: THREE.MathUtils.degToRad(s.rot) };
      m.renderOrder = 2; this.root.add(m); this.stickers.push(m);
      // Abdruck auf dem Plakat: dort, wo der Sticker abgezogen wurde
      const scar = new THREE.Mesh(new THREE.PlaneGeometry(s.w / 594 * 1.02, s.h / 594 * 1.06),
        new THREE.MeshBasicMaterial({ color: 0x0b0508, transparent: true, opacity: 0, depthWrite: false }));
      scar.position.copy(m.userData.base).setZ(.0015); scar.rotation.z = m.userData.r0; this.root.add(scar); m.userData.scar = scar;
    }
    for (let i = 0; i < 72; i++) this.parts.push(this.makePart(i));
    this.reset();
  }
  makePart(i) {
    const kind = i % 10 < 3 ? 'seven' : i % 10 < 6 ? 'coin' : i % 10 < 9 ? 'bill' : 'neon';
    const mat = map => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.FrontSide });
    let obj;
    if (kind === 'bill') {
      obj = new THREE.Group();
      const geo = new THREE.PlaneGeometry(.26, .12);
      const front = new THREE.Mesh(geo, mat(this.texBill));
      const back = new THREE.Mesh(geo, mat(T.billBack(pick(MAHNUNGEN)))); back.rotation.y = Math.PI;
      obj.add(front, back); obj.userData.mats = [front.material, back.material];
    } else {
      const size = kind === 'seven' ? [.12, .15] : kind === 'coin' ? [.09, .09] : [.36, .11];
      const map = kind === 'seven' ? this.texSeven : kind === 'coin' ? this.texCoin : pick(this.texNeon);
      obj = new THREE.Mesh(new THREE.PlaneGeometry(...size), mat(map));
      if (kind !== 'coin') obj.material.blending = THREE.AdditiveBlending;
      obj.userData.mats = [obj.material];
    }
    obj.userData.kind = kind; obj.renderOrder = 3; obj.visible = false; this.root.add(obj);
    return obj;
  }
  reset() {
    for (const p of this.parts) {
      Object.assign(p.userData, {
        ts: rnd(1, 5.6), a0: rnd(0, Math.PI * 2), R: rnd(.35, 1.1), zT: rnd(.15, .85), w: rnd(.6, 1.4) * (Math.random() < .5 ? -1 : 1),
        flip: rnd(7, 8.6), kill: rnd(7.2, 9), spin: rnd(-2, 2), fallAt: null,
      });
      p.visible = false; p.rotation.set(0, 0, 0); p.userData.mats.forEach(m => m.opacity = 1);
    }
    for (const p of this.props || []) { p.reset?.(); p.group.visible = false; p.userData.scar.material.opacity = 0; }
    for (const s of this.stickers) { s.material.map = s.userData.map; s.material.opacity = 1; s.userData.scar.material.opacity = 0; s.position.copy(s.userData.base); s.rotation.set(0, 0, s.userData.r0); s.scale.setScalar(1); }
    this.glow.material.opacity = 0;
  }
  start() { this.reset(); this.t = 0; this.ended = false; $('end').classList.add('hidden'); this.sound.start(); }
  get done() { return this.t >= DUR; }
  update(dt) {
    if (this.t < 0) return;
    const t = (this.t += dt);
    // Glow
    const gm = this.glow.material;
    gm.opacity = t < 1 ? .6 * t : t < 7 ? .6 + .25 * Math.sin(t * 9) : t < 9 ? (Math.random() < .45 ? 0 : .5 * (9 - t) / 2) : 0;
    // Sticker
    for (const [i, s] of this.stickers.entries()) {
      const u = s.userData, e = ease(t / 1.2);
      const out = u.base.clone().sub(SCREEN).multiplyScalar(.06 * e);
      u.scar.material.opacity = .88 * clamp(t / .6);
      s.position.copy(u.base).add(out); s.position.z = .003 + u.depth * e;
      s.scale.setScalar(1 + .18 * e);
      if (t > 1 && t < 9) s.position.y += Math.sin(t * 2 + i) * .008;
      if (t >= 7 && t < 9) s.material.opacity = Math.random() < .3 ? .35 : 1;
      if (t >= 9) {
        if (s.material.map !== u.gray) { s.material.map = u.gray; s.material.needsUpdate = true; }
        const k = clamp((t - 9) / 3);
        s.rotation.z = u.r0 + u.droop * ease(k); s.position.y -= .14 * k * k;
        s.material.opacity = t < END_AT ? 1 - .45 * k : clamp(.55 - (t - END_AT) * .2, .15);
      }
    }
    // Casino-Objekte: springen aus dem Plakat, werden groß, spielen – und sterben im Kipp-Moment
    for (const [i, p] of this.props.entries()) {
      const u = p.userData, g = p.group; u.scar.material.opacity = .85 * clamp((t - .3) / .5);
      g.visible = t >= .3; if (!g.visible) continue;
      const e = ease((t - .3) / 1.3), sc = lerp(u.s0, u.s1, back((t - .3) / 1.2));
      g.scale.setScalar(Math.max(.001, sc)); g.position.lerpVectors(u.base, u.to, e);
      const sway = Math.sin(t * .9 + i * 1.7) * .14;
      g.rotation.set(lerp(u.pose[0], 0, e), lerp(u.pose[1], sway, e), u.r0 + lerp(u.pose[2], 0, e));
      if (t > 1.6 && t < 9) g.position.y += Math.sin(t * 1.8 + i) * .012;
      if (t >= 9) { const k = clamp((t - 9) / 3); g.position.y -= .22 * k * k; g.rotation.z += u.droop * ease(k); g.rotation.x += .55 * ease(k); }
      p.update(t, dt);
    }
    const slot = this.props.find(p => p.userData.prop === 'slot');
    for (const c of this.burst) {
      const u = c.userData, a = t - u.j; c.visible = a > 0 && a < 1.8; if (!c.visible) continue;
      const o = slot.userData.to;
      c.position.set(o.x + u.v.x * a, o.y + .12 + u.v.y * a - 1.1 * a * a, o.z + .06 + u.v.z * a); c.rotation.z = a * u.spin;
      c.material.opacity = clamp(2 * (1.8 - a));
    }
    // Gewinnregen
    for (const p of this.parts) {
      const u = p.userData; if (t < u.ts) { p.visible = false; continue; }
      p.visible = true; const a = t - u.ts, g = ease(a / .9);
      if (u.fallAt) {                                   // Mahnungen fallen
        const f = t - 9; p.position.y = u.fallAt.y - .32 * f * f; p.position.x = u.fallAt.x + Math.sin(f * 2 + u.a0) * .05;
        p.rotation.z += u.spin * dt * .6; p.rotation.x = Math.sin(f * 3 + u.a0) * .5;
        const op = t < END_AT ? 1 : clamp(1 - (t - END_AT));
        u.mats.forEach(m => m.opacity = op); continue;
      }
      const ang = u.a0 + u.w * a, r = u.R * g;
      p.position.set(SCREEN.x + Math.cos(ang) * r, SCREEN.y + Math.sin(ang) * r * .8 + Math.sin(a * 3) * .02, .02 + u.zT * g);
      if (u.kind === 'bill') {
        p.rotation.z = ang * .25;
        p.rotation.y = t < u.flip ? Math.sin(a * 2.2) * .7 : Math.PI * ease((t - u.flip) / .5);   // Schein dreht sich → Mahnung
        if (t >= 9) u.fallAt = p.position.clone();
      } else {
        p.rotation.z = u.kind === 'coin' ? a * 4 : Math.sin(a * 2) * .3;
        const op = t < 7 ? 1 : t < u.kill ? (Math.random() < .5 ? .15 : 1) : 0;    // Neon flackert aus, eins nach dem anderen
        u.mats.forEach(m => m.opacity = op);
      }
    }
    if (t >= END_AT && !this.ended) { this.ended = true; $('end').classList.remove('hidden'); }
  }
}

// ---------- Start ----------
const sound = new Sound();
let show, renderer, scene, camera, clock = new THREE.Clock(), demoCam = false;

async function setupDemo() {
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace; $('stage').appendChild(renderer.domElement);
  scene = new THREE.Scene(); scene.background = new THREE.Color('#141014');
  camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .01, 50);
  const posterTex = await new THREE.TextureLoader().loadAsync('assets/target.jpg'); posterTex.colorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, H), new THREE.MeshBasicMaterial({ map: posterTex })));
  const root = new THREE.Group(); scene.add(root);
  show = new Show(root, sound); await show.load();
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
  demoCam = true;
}

async function setupAR() {
  const { MindARThree } = await import('mindar-image-three');
  const mind = new MindARThree({ container: $('stage'), imageTargetSrc: 'assets/target.mind', uiScanning: 'no', uiLoading: 'no', uiError: 'no', filterMinCF: .0001, filterBeta: .001 });
  ({ renderer, scene, camera } = mind);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const anchor = mind.addAnchor(0), content = new THREE.Group(); anchor.group.add(content);
  show = new Show(content, sound); await show.load();
  let found = false;
  anchor.onTargetFound = () => { found = true; $('scan').classList.add('hidden'); if (show.t < 0 || show.done) show.start(); };
  anchor.onTargetLost = () => { if (!show.ended) $('scan').classList.remove('hidden'); };
  await mind.start();
  $('scan').classList.remove('hidden');
  setTimeout(() => {                                    // Fallback: kein Plakat erkannt → frei im Kamerabild
    if (found) return;
    scene.add(camera); camera.add(content); content.position.set(0, -.1, -2.3);
    $('scan').classList.add('hidden'); show.start();
  }, 8000);
}

$('go').addEventListener('click', async () => {
  $('go').disabled = true; $('go').textContent = 'WIRD FREIGESCHALTET …';
  await sound.init();
  try { DEMO ? await setupDemo() : await setupAR(); }
  catch (e) { $('go').textContent = 'Kamera nicht verfügbar'; console.error(e); return; }
  $('start').classList.add('hidden');
  if (DEMO) show.start();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05);
    if (demoCam) { const k = performance.now() / 1000; camera.position.set(Math.sin(k * .35) * .55, Math.cos(k * .27) * .15, 2.1); camera.lookAt(0, 0, .1); }
    show.update(dt); renderer.render(scene, camera);
  });
});
$('again').addEventListener('click', () => show.start());

// Für Stills/Tests: window.NES.seek(Sekunden)
window.NES = { seek: s => { if (show) { show.start(); show.update(s); } } };

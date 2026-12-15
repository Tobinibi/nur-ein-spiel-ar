// NUR EIN SPIEL? – Motiv 3 · WebAR-Prototyp (360°)
// Der QR-Code auf dem Plakat führt hierher. Nach dem Tipp öffnet sich das Kamerabild, und rund um dich bricht
// ein Casino-Sturm los: Automaten, Leuchtschilder, Neon, Chips, Geld. Umsehen per Bewegungssensor (iPhone + Android).
// Storyboard ca. 15 s: 0–1 s alles taucht auf · 1–7 s Gewinnrausch · 7–9 s Kipp-Moment · 9–12 s alles fällt, Mahnungen · 12–15 s Auflösung.
// ?demo=1 ohne Kamera: dunkler Raum, der Blick dreht sich langsam (ziehen zum Umsehen) – für Tests und Bildschirmaufnahmen.
import * as THREE from 'three';
import { PROPS, addLights, SPINS, JACKPOTS, NEON_DIE, PINK, GOLD, makeCanvas, tex } from './props.js';

const DEMO = new URLSearchParams(location.search).has('demo');
const END_AT = 12, DUR = 15;

const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = v => 1 - Math.pow(1 - clamp(v), 3);
const back = v => { const x = clamp(v) - 1; return 1 + 2.70158 * x * x * x + 1.70158 * x * x; };
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const deg = THREE.MathUtils.degToRad;

// ---------- Texturen ----------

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

const MAHNUNGEN = ['LETZTE MAHNUNG', 'KONTO ÜBERZOGEN', 'ZAHLUNGSERINNERUNG', 'INKASSO', 'RÜCKLASTSCHRIFT'];
const NEON = [['JACKPOT!', PINK], ['WIN', GOLD], ['777', PINK], ['BONUS', GOLD], ['MEGA WIN', PINK]];

// Wo was steht: Winkel in Grad (0 = Blickrichtung beim Start, positiv = rechts), Abstand und Höhe in Metern, Größe
const LAYOUT = [
  { prop: 'slot', az: 0, d: 2.3, y: -.2, s: 2.6 },
  { prop: 'sign', az: -50, d: 2.5, y: .45, s: 2.3 },
  { prop: 'neon', az: 48, d: 2.6, y: .55, s: 2.4 },
  { prop: 'slot', az: 115, d: 2.6, y: -.15, s: 2.6 },
  { prop: 'sign', az: 172, d: 2.8, y: .5, s: 2.5 },
  { prop: 'slot', az: 238, d: 2.5, y: -.2, s: 2.6 },
  { prop: 'neon', az: 290, d: 2.4, y: -.3, s: 2.2 },
  { prop: 'neon', az: 140, d: 3.0, y: 1.15, s: 2.6 },
  { prop: 'sign', az: 330, d: 3.2, y: 1.2, s: 2.0 },
];
const CHIPS = 16, RAIN = 110;
const onRing = (az, d, y) => new THREE.Vector3(Math.sin(deg(az)) * d, y, -Math.cos(deg(az)) * d);

// ---------- Welt ----------
class World {
  constructor(root, sound) {
    this.root = root; this.sound = sound; this.t = -1; this.ended = false;
    this.texSeven = T.seven(); this.texCoin = T.coin(); this.texBill = T.billFront();
    this.texNeon = NEON.map(([s, col]) => T.neon(s, col));
  }
  async load() {
    await document.fonts.load('100px Anton');
    addLights(this.root);
    this.props = LAYOUT.map((L, i) => {
      const p = new PROPS[L.prop](); p.reset?.(); this.root.add(p.group);
      p.userData = { ...L, home: onRing(L.az, L.d, L.y), delay: i * .07, sway: rnd(0, 6) }; return p;
    });
    this.chips = Array.from({ length: CHIPS }, () => {
      const p = new PROPS.chip(); p.reset?.(); p.sparks.forEach(s => s.visible = false); this.root.add(p.group);
      p.userData = { a0: rnd(0, Math.PI * 2), r: rnd(1.2, 2.3), y: rnd(-.8, 1.2), w: rnd(.25, .6) * (Math.random() < .5 ? -1 : 1),
        s: rnd(1.3, 1.9), delay: rnd(.3, .9), tilt: rnd(-.6, .6), ph: rnd(0, 6), fall: rnd(.9, 1.5) };
      return p;
    });
    const slots = this.props.filter(p => p.userData.prop === 'slot');
    this.burst = [];
    for (const sl of slots) for (let i = 0; i < 28; i++) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(.15, .15), new THREE.MeshBasicMaterial({ map: this.texCoin, transparent: true, depthWrite: false }));
      c.userData = { slot: sl, j: JACKPOTS[i % 2], v: new THREE.Vector3(rnd(-.9, .9), rnd(1.3, 2.4), rnd(.3, 1.1)), spin: rnd(4, 9) };
      c.visible = false; c.renderOrder = 4; this.root.add(c); this.burst.push(c);
    }
    this.parts = Array.from({ length: RAIN }, (_, i) => this.makePart(i));
    this.reset();
  }
  makePart(i) {
    const kind = i % 10 < 3 ? 'seven' : i % 10 < 6 ? 'coin' : i % 10 < 9 ? 'bill' : 'neon';
    const mat = map => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.FrontSide });
    let obj;
    if (kind === 'bill') {
      obj = new THREE.Group();
      const geo = new THREE.PlaneGeometry(.42, .2);
      const front = new THREE.Mesh(geo, mat(this.texBill));
      const backside = new THREE.Mesh(geo, mat(T.billBack(pick(MAHNUNGEN)))); backside.rotation.y = Math.PI;
      obj.add(front, backside); obj.userData.mats = [front.material, backside.material];
    } else {
      const size = kind === 'seven' ? [.22, .28] : kind === 'coin' ? [.16, .16] : [.62, .19];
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
        ts: rnd(.8, 5.5), a0: rnd(0, Math.PI * 2), R: rnd(1, 3.2), y0: rnd(-1, 1.6), w: rnd(.3, .9) * (Math.random() < .5 ? -1 : 1),
        flip: rnd(7, 8.6), kill: rnd(7.2, 9), spin: rnd(-2, 2), fallAt: null,
      });
      p.visible = false; p.rotation.set(0, 0, 0); p.userData.mats.forEach(m => m.opacity = 1);
    }
    for (const p of [...this.props, ...this.chips]) { p.reset?.(); p.group.visible = false; }
    $('dim').classList.remove('on');
  }
  start() { this.reset(); this.t = 0; this.ended = false; $('end').classList.add('hidden'); this.sound.start(); }
  get done() { return this.t >= DUR; }
  update(dt) {
    if (this.t < 0) return;
    const t = (this.t += dt);
    // Große Objekte: fliegen aus der Ferne heran, drehen sich zu dir, spielen – und stürzen ab
    for (const p of this.props) {
      const u = p.userData, g = p.group, a = t - u.delay;
      g.visible = a > 0; if (!g.visible) continue;
      g.scale.setScalar(Math.max(.001, u.s * back(a / .9)));
      g.position.copy(u.home).multiplyScalar(lerp(3, 1, ease(a / 1.1)));
      if (t < 9) g.position.y += Math.sin(t * 1.6 + u.sway) * .04;
      g.lookAt(0, g.position.y, 0); g.rotateY(Math.sin(t * .8 + u.sway) * .18);
      if (t >= 9) { const k = clamp((t - 9) / 3); g.position.y -= 1.8 * k * k; g.rotateZ((u.sway > 3 ? 1 : -1) * .6 * ease(k)); g.rotateX(.7 * ease(k)); }
      p.update(t, dt);
    }
    // Chips kreisen um dich
    for (const p of this.chips) {
      const u = p.userData, g = p.group, a = t - u.delay;
      g.visible = a > 0; if (!g.visible) continue;
      const ang = u.a0 + u.w * t * (t < 7 ? 1 : 1 - .5 * clamp((t - 7) / 2));
      g.scale.setScalar(Math.max(.001, u.s * back(a / .7)));
      g.position.set(Math.sin(ang) * u.r, u.y + Math.sin(t * 1.3 + u.ph) * .1, -Math.cos(ang) * u.r);
      if (t >= 9) { const k = t - 9; g.position.y -= u.fall * k * k; }
      g.lookAt(0, g.position.y, 0); g.rotateX(u.tilt);
      p.update(t, dt);
    }
    // Jackpot: jeder Automat spuckt Münzen
    for (const c of this.burst) {
      const u = c.userData, a = t - u.j; c.visible = a > 0 && a < 1.8; if (!c.visible) continue;
      const sp = u.slot.group.position, inward = sp.clone().setY(0).normalize().multiplyScalar(-1);
      const side = new THREE.Vector3(-inward.z, 0, inward.x);
      c.position.copy(sp).addScaledVector(inward, .3 + u.v.z * a).addScaledVector(side, u.v.x * a);
      c.position.y = sp.y + .4 + u.v.y * a - 3 * a * a;
      c.lookAt(0, c.position.y, 0); c.rotateZ(a * u.spin); c.material.opacity = clamp(2 * (1.8 - a));
    }
    // Gewinnregen rundum
    for (const p of this.parts) {
      const u = p.userData; if (t < u.ts) { p.visible = false; continue; }
      p.visible = true; const a = t - u.ts, g = ease(a / .9);
      if (u.fallAt) {                                   // Mahnungen sinken zu Boden
        const f = t - 9; p.position.set(u.fallAt.x + Math.sin(f * 2 + u.a0) * .12, u.fallAt.y - .45 * f * f, u.fallAt.z);
        p.lookAt(0, p.position.y, 0); p.rotateY(Math.PI); p.rotateZ(Math.sin(f * 1.5 + u.a0) * .5); p.rotateX(Math.sin(f * 3 + u.a0) * .4);
        const op = t < END_AT ? 1 : clamp(1 - (t - END_AT)); u.mats.forEach(m => m.opacity = op); continue;
      }
      const ang = u.a0 + u.w * a, r = u.R * lerp(2.5, 1, g);
      p.position.set(Math.sin(ang) * r, u.y0 + Math.sin(a * 2 + u.a0) * .08, -Math.cos(ang) * r);
      p.lookAt(0, p.position.y, 0);
      if (u.kind === 'bill') {
        p.rotateZ(Math.sin(a + u.a0) * .4);
        p.rotateY(t < u.flip ? Math.sin(a * 2.2) * .7 : Math.PI * ease((t - u.flip) / .5));   // Schein dreht sich → Mahnung
        if (t >= 9) u.fallAt = p.position.clone();
      } else {
        p.rotateZ(u.kind === 'coin' ? a * 4 : Math.sin(a * 2) * .3);
        const op = t < 7 ? 1 : t < u.kill ? (Math.random() < .5 ? .15 : 1) : 0;    // flackert aus, eins nach dem anderen
        u.mats.forEach(m => m.opacity = op);
      }
    }
    if (t >= 9) $('dim').classList.add('on');
    if (t >= END_AT && !this.ended) { this.ended = true; $('end').classList.remove('hidden'); }
  }
}

// ---------- Blick: Bewegungssensor, sonst Ziehen ----------
const look = { yaw: 0, pitch: 0, o: null, a0: null, drag: null, lastDrag: -9 };
const _e = new THREE.Euler(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(-Math.sqrt(.5), 0, 0, Math.sqrt(.5)), _z = new THREE.Vector3(0, 0, 1);
addEventListener('deviceorientation', e => { if (e.alpha != null) look.o = e; });
function applyLook(cam, dt) {
  const e = look.o;
  if (e && !DEMO) {
    if (look.a0 === null) look.a0 = e.alpha;
    const orient = deg(screen.orientation?.angle ?? window.orientation ?? 0);
    _e.set(deg(e.beta), deg(e.alpha - look.a0), -deg(e.gamma), 'YXZ');
    cam.quaternion.setFromEuler(_e).multiply(_q1).multiply(_q0.setFromAxisAngle(_z, -orient));
    if (look.yaw) cam.quaternion.premultiply(_q0.setFromAxisAngle(new THREE.Vector3(0, 1, 0), look.yaw));
    return;
  }
  if (DEMO && performance.now() / 1000 - look.lastDrag > 2.5) look.yaw -= dt * .22;
  cam.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
}
function enableDrag(el) {
  el.addEventListener('pointerdown', e => { look.drag = [e.clientX, e.clientY]; });
  addEventListener('pointerup', () => look.drag = null);
  addEventListener('pointermove', e => {
    if (!look.drag) return;
    look.yaw += (e.clientX - look.drag[0]) * .005;
    if (!look.o || DEMO) look.pitch = clamp(look.pitch + (e.clientY - look.drag[1]) * .004, -1.2, 1.2);
    look.drag = [e.clientX, e.clientY]; look.lastDrag = performance.now() / 1000;
  });
}

// ---------- Start ----------
const sound = new Sound();
let world, renderer, scene, camera, clock = new THREE.Clock();

async function startCamera() {
  if (DEMO) return false;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    const v = $('cam'); v.srcObject = stream; await v.play(); return true;
  } catch (e) { console.warn('Kamera nicht verfügbar', e); return false; }
}

$('go').addEventListener('click', async () => {
  // Erlaubnis für Bewegungssensor (iPhone) und Ton muss direkt im Tipp angefragt werden
  const motion = window.DeviceOrientationEvent?.requestPermission ? DeviceOrientationEvent.requestPermission().catch(() => 'denied') : Promise.resolve('granted');
  const audio = sound.init();
  $('go').disabled = true; $('go').textContent = 'WIRD FREIGESCHALTET …';
  const [, , cam] = await Promise.all([motion, audio, startCamera()]);
  document.body.classList.toggle('nocam', !cam);
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace; $('stage').appendChild(renderer.domElement);
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .05, 60);
  const root = new THREE.Group(); scene.add(root);
  world = new World(root, sound); await world.load();
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
  enableDrag(renderer.domElement);
  $('start').classList.add('hidden');
  $('scan').textContent = look.o && !DEMO ? 'Schau dich um!' : 'Wischen zum Umsehen';
  $('scan').classList.remove('hidden'); setTimeout(() => $('scan').classList.add('hidden'), 3500);
  world.start();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05);
    applyLook(camera, dt); world.update(dt); renderer.render(scene, camera);
  });
});
$('again').addEventListener('click', () => world.start());

// Für Stills/Tests: window.NES.seek(Sekunden), window.NES.look(yawGrad)
window.NES = { seek: s => { if (world) { world.start(); world.update(s); } }, look: d => { look.yaw = -deg(d); look.lastDrag = performance.now() / 1000; } };

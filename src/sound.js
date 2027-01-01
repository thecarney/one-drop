// All sound is made in the browser: wind, a low chord, rain, thunder, and a chime for each wisp.
export class Sound {
  constructor() { this.on = true; this.step = 0; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = (this.ctx = new C()), out = (this.out = c.createGain()); out.gain.value = this.on ? 0.8 : 0;
    const lim = c.createDynamicsCompressor(); out.connect(lim).connect(c.destination);
    const len = c.sampleRate * 3, nb = (this.noise = c.createBuffer(1, len, c.sampleRate)), d = nb.getChannelData(0); let b = 0;
    for (let i = 0; i < len; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 5; }
    const ib = c.createBuffer(2, c.sampleRate * 3.2, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ib.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 2.6); }
    this.verb = c.createConvolver(); this.verb.buffer = ib; const vg = c.createGain(); vg.gain.value = 0.5; this.verb.connect(vg).connect(out);
    const loop = (type, freq, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(0, Math.random() * 2); return { f, g }; };
    this.wind = loop('bandpass', 380, 0.7); this.low = loop('lowpass', 130, 0.4); this.rain = loop('highpass', 2600, 0.3); this.brook = loop('bandpass', 1100, 0.5);
    this.hum = [55, 82.5, 110.6].map((f) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = 0; o.connect(g).connect(out); o.start(); return { o, g }; });
    this.pads = [73.42, 110, 146.83, 174.61, 220].map((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (i % 2 ? 5 : -5); g.gain.value = 0; o.connect(g); g.connect(out); g.connect(this.verb); o.start(); return { o, g }; });
  }
  set(p, v, t = 0.4) { p.setTargetAtTime(v, this.ctx.currentTime, t); }
  update(speed, storm, light, creek = 0) {
    if (!this.ctx) return; this.hushRiver(); for (const h of this.hum) this.set(h.g.gain, 0, 0.6);
    this.set(this.wind.g.gain, 0.10 + speed * 0.22); this.set(this.wind.f.frequency, 260 + speed * 620); this.set(this.low.g.gain, 0.12 + storm * 0.3); this.set(this.rain.g.gain, storm * 0.12); this.set(this.brook.g.gain, creek * (0.25 + 0.5 * speed)); this.set(this.brook.f.frequency, 1100 - 500 * speed);
    const chord = light > 0.5 ? [73.42, 110, 146.83, 185, 220] : [73.42, 110, 146.83, 174.61, 220];
    this.pads.forEach((p, i) => { this.set(p.o.frequency, chord[i], 1); this.set(p.g.gain, (i < 2 ? 0.05 : 0.022) * (0.6 + 0.9 * light), 1.2); });
  }
  // Under water: nearly nothing, then a roar and the note of the machine
  under(hush, roar, hum) {
    if (!this.ctx) return; this.hushRiver(); this.set(this.wind.g.gain, 0.02 + 0.30 * roar); this.set(this.wind.f.frequency, 170 + 420 * roar); this.set(this.low.g.gain, 0.10 + 0.75 * roar); this.set(this.rain.g.gain, 0.05 * roar * roar); this.set(this.brook.g.gain, 0);
    this.hum.forEach((h, i) => { this.set(h.o.frequency, [55, 82.5, 110.6][i] * (0.8 + 0.2 * hum), 0.8); this.set(h.g.gain, hum * [0.12, 0.07, 0.04][i]); }); [55, 82.41, 123.47, 164.81, 246.94].forEach((f, i) => { this.set(this.pads[i].o.frequency, f, 1.5); this.set(this.pads[i].g.gain, (i < 2 ? 0.045 : 0.020) * hush, 1.2); });
  }
  // The River has no steady note anywhere. Water that swells and fades, bubbles, birds in the open air, and a few plucked notes with room between them
  makeStream() {
    const c = this.ctx, len = c.sampleRate * 11, nb = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = nb.getChannelData(ch); let a = 0, b = 0, e = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; a = 0.997 * a + 0.029 * w; b = 0.985 * b + 0.032 * w; e = 0.95 * e + 0.048 * w; d[i] = (a + b + e + w * 0.05) * 1.6; } const n = c.sampleRate; for (let i = 0; i < n; i++) { const k = i / n; d[len - n + i] = d[len - n + i] * Math.sqrt(1 - k) + d[i] * Math.sqrt(k); } }
    const bus = c.createGain(); bus.gain.value = 0; bus.connect(this.out); const band = (f, q, at) => { const s = c.createBufferSource(), hp = c.createBiquadFilter(), p = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; s.loopStart = 1; s.loopEnd = 11; hp.type = 'highpass'; hp.frequency.value = 190; p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q; g.gain.value = 0; s.connect(hp).connect(p).connect(g).connect(bus); s.start(0, at); return { f: p, g, base: f, next: 0 }; };
    this.stream = { bus, bands: [band(330, 0.8, 1), band(620, 1.1, 4), band(1500, 0.9, 7), band(3600, 0.7, 2)], bubble: 0, note: 1.5, bird: 0, at: 0 };
  }
  river(over, speed, white, s, place) {
    if (!this.ctx) return; if (!this.stream) this.makeStream(); const w = this.stream, now = this.ctx.currentTime, ran = Math.random; this.set(w.bus.gain, 1, 0.8);
    for (const h of this.hum) this.set(h.g.gain, 0, 0.3); for (const p of this.pads) this.set(p.g.gain, 0, 0.4); for (const l of [this.wind, this.low, this.rain, this.brook]) this.set(l.g.gain, 0, 0.3);
    // Each band of water breathes on its own slow, uneven time, so it never settles into a hum
    const level = over ? [0.05, 0.16, 0.20, 0.10] : [0.15, 0.10, 0.018, 0]; w.bands.forEach((b, i) => { if (now < b.next && over === w.over) return; b.next = now + 0.7 + ran() * 2.2; const v = level[i] * (0.25 + 0.85 * ran()) * (1 + (over ? 2.0 : 1.2) * white); this.set(b.g.gain, v, over === w.over ? 0.5 + ran() * 0.9 : 0.12); this.set(b.f.frequency, b.base * (0.75 + 0.6 * ran()), 0.8); }); w.over = over;
    if (now > w.bubble) { const near = over ? 0.35 : 1, n = 1 + (ran() * (2 + 3 * white) | 0); let t = 0; for (let i = 0; i < n; i++) { this.blip(320 + ran() * 620, t, 0.020 * near * (0.4 + ran())); t += 0.05 + ran() * 0.13; } w.bubble = now + (0.5 + ran() * 1.9) / (1 + 2.5 * white); }
    if (over && now > w.bird) { w.bird = now + 0.7 + ran() * 1.8; const f = 2300 + ran() * 1500; for (let i = 0; i < 2 + ran() * 3; i++) this.tone(f * (1 + 0.09 * (i % 2)), 0.13, 0.010, 'sine', i * 0.1); }
    // Two or three soft notes, then quiet. Each reach of the river has its own small set
    if (now > w.note) { const set = place ? { delta: [261.63, 329.63, 392, 493.88, 587.33], sea: [220, 277.18, 329.63, 440, 554.37], cut: [246.94, 293.66, 369.99, 493.88, 587.33], dusk: [293.66, 369.99, 440, 554.37, 739.99], night: [220, 261.63, 329.63, 392, 523.25], dawn: [293.66, 369.99, 493.88, 587.33, 739.99] }[place] : s < 500 ? [293.66, 369.99, 440, 554.37, 659.25] : s < 930 ? [329.63, 392, 493.88, 587.33, 739.99] : s < 1190 ? [293.66, 349.23, 440, 523.25, 659.25] : s < 1600 ? [293.66, 369.99, 440, 587.33, 739.99] : s < 2000 ? [246.94, 293.66, 369.99, 440, 554.37] : [293.66, 369.99, 440, 587.33, 659.25], i = ran() * 3 | 0; this.pluck(set[i], 0, 0.050); this.pluck(set[i + 1], 0.42 + ran() * 0.2, 0.036); if (ran() < 0.55) this.pluck(set[Math.min(4, i + 2 + (ran() * 2 | 0))], 0.95 + ran() * 0.3, 0.030); w.note = now + 4.2 + ran() * 3.6; }
  }
  whale() {   // three long slides, far off
    if (!this.ctx) return; const c = this.ctx; [[210, 330, 0, 2.2], [300, 170, 2.6, 2.8], [190, 420, 6.2, 2.4]].forEach(([a, b, at, d]) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = 'sine'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + d * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(this.out); g.connect(this.verb); o.start(t); o.stop(t + d + 0.05); });
  }
  hushRiver() { if (this.stream && this.ctx) this.set(this.stream.bus.gain, 0, 0.5); }
  pluck(f, at, vol) { this.tone(f, 3.4, vol, 'sine', at); this.tone(f * 2, 1.5, vol * 0.22, 'sine', at); this.tone(f * 3.01, 0.5, vol * 0.08, 'sine', at); }
  blip(f, at, vol) { if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at, d = 0.05 + Math.random() * 0.07; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (1.5 + Math.random() * 0.7), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(this.out); g.connect(this.verb); o.start(t); o.stop(t + d + 0.02); }
  tone(freq, dur, vol, type = 'sine', at = 0) {
    if (!this.ctx) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(this.out); g.connect(this.verb); o.start(t); o.stop(t + dur + 0.05);
  }
  chime() { if (!this.ctx) return; const n = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][this.step++ % 10], f = 587.33 * Math.pow(2, n / 12); this.tone(f, 1.5, 0.075); this.tone(f * 2.01, 0.7, 0.02); }
  dry() { if (this.ctx) this.tone(196, 0.9, 0.05, 'triangle'); }
  hiss(type, f0, f1, dur, vol) { if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = 0.8;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g); g.connect(this.out); g.connect(this.verb); s.start(t, Math.random()); s.stop(t + dur + 0.05); }
  knock(k = 1) { if (this.ctx) { this.tone(130, 0.35, 0.16 * k, 'triangle'); this.tone(82, 0.5, 0.12 * k); } }
  swell() { [146.83, 220, 293.66, 369.99].forEach((f, i) => setTimeout(() => this.tone(f, 2.8, 0.045), i * 130)); this.hiss('lowpass', 300, 900, 1.8, 0.35); }
  surge() { [110, 165, 220, 330, 440, 660].forEach((f, i) => setTimeout(() => this.tone(f, 3.6, 0.07 - i * 0.006, i < 2 ? 'triangle' : 'sine'), i * 290)); this.hiss('bandpass', 220, 2400, 1.6, 0.35); }
  brush() { this.hiss('bandpass', 1500, 700, 0.35, 0.16); this.tone(196, 0.4, 0.025); }
  whoosh() { this.hiss('bandpass', 500, 1500, 0.8, 0.5); }
  splash(k = 1) { this.hiss('bandpass', 1800, 260, 0.9 * k + 0.3, 1.1 * k); }
  settle() { this.tone(293.66, 4, 0.06); this.tone(440, 4, 0.04); this.tone(587.33, 5, 0.03); }
  thunder(delay = 0.9) {
    if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + delay; s.buffer = this.noise; s.loop = true; f.type = 'lowpass';
    f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(55, t + 3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + 4);
    s.connect(f).connect(g); g.connect(this.out); g.connect(this.verb); s.start(t, Math.random()); s.stop(t + 4.2);
  }
  toggle() { this.on = !this.on; if (this.ctx) this.set(this.out.gain, this.on ? 0.8 : 0, 0.1); return this.on; }
  pause(p) { if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); }
}

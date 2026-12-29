(() => {
  const root = document.documentElement, $ = (s, el = document) => el.querySelector(s);
  root.classList.add('js');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  // menu on small screens
  const top = $('.top'), menu = $('.menu');
  const setMenu = open => { top.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.textContent = open ? 'Close' : 'Menu'; };
  menu.addEventListener('click', () => setMenu(!top.classList.contains('open')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('open')) { setMenu(false); menu.focus(); } });

  // where the flashlight points, in the window
  const hand = { x: innerWidth * 0.5, y: innerHeight * 0.45, at: -1e9 };
  const grab = e => { hand.x = e.clientX; hand.y = e.clientY; hand.at = performance.now(); };
  addEventListener('pointermove', grab, { passive: true });
  addEventListener('pointerdown', grab, { passive: true });
  const sway = t => still ? [0, 0] : [Math.sin(t / 1300) * 0.05 + Math.sin(t / 470) * 0.008, Math.cos(t / 1700) * 0.035];

  // ---- lights off, all over the building ----
  $('.tools').hidden = false;
  const lights = $('#lights'); let dark = null;
  const setDark = off => {
    lights.setAttribute('aria-pressed', off); lights.textContent = off ? 'Lights on' : 'Lights off';
    if (off && !dark) { dark = document.createElement('div'); dark.id = 'dark'; dark.setAttribute('aria-hidden', 'true'); document.body.append(dark); }
    if (!off && dark) { dark.remove(); dark = null; }
    try { sessionStorage.setItem('dark', off ? 1 : ''); } catch (e) { /* private window */ }
    kick();
  };
  lights.addEventListener('click', () => setDark(!dark));

  // ---- sound, only when asked ----
  const soundBtn = $('#sound'); let au = null, beat = 0;
  const makeSound = () => {
    const c = new (window.AudioContext || window.webkitAudioContext)(), out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
    const echo = c.createDelay(1), back = c.createGain(), wet = c.createGain(); echo.delayTime.value = 0.31; back.gain.value = 0.48; wet.gain.value = 0.5; echo.connect(back); back.connect(echo); echo.connect(wet); wet.connect(out);
    const from = document.body.dataset.sounds; if (from) return realSound(c, out, echo, from);
    // the empty room
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3; }
    const room = c.createBufferSource(); room.buffer = n; room.loop = true; const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 240; const rg = c.createGain(); rg.gain.value = 0.5; room.connect(low).connect(rg).connect(out); room.start();
    // the lights
    const hum = c.createGain(); hum.gain.value = 0.014; hum.connect(out);
    for (const [f, g] of [[120, 1], [240, 0.5], [361, 0.22]]) { const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; og.gain.value = g; o.connect(og).connect(hum); o.start(); }
    const tone = (f1, f2, len, vol, type = 'sine', far = 1) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out); if (far) g.connect(echo); o.start(); o.stop(t + len + 0.05); };
    const drip = () => { if (!au) return; if (!document.hidden) { const f = 700 + Math.random() * 700; tone(f, f * 1.9, 0.09, 0.09); if (Math.random() < 0.14) { tone(95, 44, 0.5, 0.35, 'triangle'); setTimeout(() => au && tone(88, 42, 0.5, 0.25, 'triangle'), 520); } } au.t = setTimeout(drip, 1400 + Math.random() * 4200); };
    const heart = () => { if (!au) return; if (beat > 0 && !document.hidden) { tone(62, 38, 0.16, 0.7 * beat, 'sine', 0); setTimeout(() => au && tone(54, 34, 0.18, 0.5 * beat, 'sine', 0), 190); } au.h = setTimeout(heart, 1150 - 520 * beat); };
    out.gain.linearRampToValueAtTime(0.8, c.currentTime + 1.5);
    au = { c, out, hum, tone }; au.t = setTimeout(drip, 900); heart();
  };
  // the pool's own sounds, fetched the first time somebody turns sound on
  const LOOP = { hall: 32, tube: 12 };
  const realSound = (c, out, echo, from) => {
    const got = {}, need = n => got[n] ||= fetch(from + n + '.mp3').then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => c.decodeAudioData(b));
    const me = au = { c, out }, mine = () => au === me;
    const cue = async (n, vol = 0.6, far = 0.4) => { try { const b = await need(n); if (!mine() || c.state !== 'running') return; const s = c.createBufferSource(), g = c.createGain(), e = c.createGain(); s.buffer = b; g.gain.value = vol; e.gain.value = far; s.connect(g); g.connect(out); g.connect(e); e.connect(echo); s.start(); } catch (e) { /* missing one sound is fine */ } };
    const loop = async (n, vol) => { const g = c.createGain(); g.gain.value = vol; g.connect(out); try { const b = await need(n); if (!mine()) return g; const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0.5; s.loopEnd = 0.5 + LOOP[n]; s.connect(g); s.start(0, 0.5); } catch (e) { /* no loop then */ } return g; };
    me.cue = cue; loop('hall', 0.9); me.tube = c.createGain(); loop('tube', 0.45).then(g => { me.tube = g; if (beat) g.gain.value = 0; });
    const drip = () => { if (!mine()) return; if (!document.hidden) { cue('drip' + (1 + Math.floor(Math.random() * 4)), 0.12 + Math.random() * 0.25); if (Math.random() < 0.07) setTimeout(() => cue(Math.random() < 0.5 ? 'knock' : 'water', 0.3), 900); } me.t = setTimeout(drip, 1800 + Math.random() * 5000); };
    const thump = (f, v, wait) => { const t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.17); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g).connect(out); o.start(t); o.stop(t + 0.2); };
    const heart = () => { if (!mine()) return; if (beat > 0 && !document.hidden) { thump(62, 0.6 * beat, 0); thump(54, 0.42 * beat, 0.19); } me.h = setTimeout(heart, 1150 - 520 * beat); };
    out.gain.linearRampToValueAtTime(0.8, c.currentTime + 1.5); me.t = setTimeout(drip, 1500); heart();
    for (const n of ['power', 'water', 'knock', 'dread', 'thread', 'chair', 'rise']) need(n).catch(() => {});
  };
  let vib = 0; const buzz = () => { if (beat > 0 && navigator.vibrate && !still && !document.hidden && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate([22, 150, 16]); };
  addEventListener('cue', e => { if (au && au.cue) au.cue(e.detail.n, e.detail.vol); });
  addEventListener('pulse', e => { beat = e.detail; clearInterval(vib); if (beat > 0) vib = setInterval(buzz, 1150 - 520 * beat); });
  const setSound = on => {
    try { sessionStorage.setItem('sound', on ? 1 : ''); } catch (e) { /* private window */ }
    soundBtn.setAttribute('aria-pressed', on); soundBtn.textContent = on ? 'Sound off' : 'Sound on';
    if (on && !au) makeSound();
    if (!on && au) { clearTimeout(au.t); clearTimeout(au.h); au.c.close(); au = null; }
  };
  soundBtn.addEventListener('click', () => setSound(!au));
  // you asked for sound on the last page, so it comes back with your first click or key on this one
  let had = ''; try { had = sessionStorage.getItem('sound'); } catch (e) { /* private window */ }
  if (had) { const again = e => { for (const k of ['pointerup', 'keydown']) removeEventListener(k, again, true); if (!au && !(e.target.closest && e.target.closest('#sound, #quiet'))) setSound(true); }; for (const k of ['pointerup', 'keydown']) addEventListener(k, again, true); }
  document.addEventListener('visibilitychange', () => { if (au) document.hidden ? au.c.suspend() : au.c.resume(); });

  // ---- the walk ----
  const walk = $('#walk'); let w = null;
  if (walk && !still) {
    walk.classList.add('live');
    w = { img: $('.cam img', walk), cam: $('.cam', walk), beam: $('.beam', walk), black: $('.black', walk), lines: [...walk.querySelectorAll('.lines p')], seg: -1 };
  }
  // how far away she is each time the light comes back: size, across, how deep in the picture she stands
  const near4 = [null, [0.2, 0.62, 0.57], [0.42, 0.58, 0.75], [0.86, 0.55, 1.1], null], alone = w && window.alive && alive.find(walk);
  if (alone) { alone.snap = true; alone.beam = 0; }
  if (w && !alone) { w.img.srcset = ''; w.img.src = 'img/hero-1920.webp'; } // no moving picture here, so she's in the plain one
  const cuts = [0.2, 0.44, 0.66, 0.88], zoom = [1, 1.35, 1.95, 2.75, 2.75];
  const stepWalk = t => {
    const r = walk.getBoundingClientRect(), W = innerWidth, H = $('.stage', walk).clientHeight; if (r.top > H || r.bottom < 0) { if (beat) beat = 0; return false; }
    const p = clamp(-r.top / (r.height - H)); let seg = 0; while (seg < 4 && p >= cuts[seg]) seg++;
    const from = seg ? cuts[seg - 1] : 0, to = seg < 4 ? cuts[seg] : 1, q = (p - from) / (to - from);
    // where her head is on the screen, whatever shape the screen is
    const iw = w.img.naturalWidth || 2560, ih = w.img.naturalHeight || 960, s = Math.max(W / iw, H / ih), hx = (W - iw * s) * 0.25 + iw * s * 0.755, hy = (H - ih * s) * 0.5 + ih * s * 0.36;
    w.cam.style.transformOrigin = `${hx}px ${hy}px`; w.cam.style.transform = `scale(${(zoom[seg] * (1 + q * 0.12)).toFixed(4)})`;
    // black around every cut, and for good at the end
    let near = 1; for (const c of cuts) near = Math.min(near, Math.abs(p - c)); w.black.style.opacity = seg === 4 ? 1 : clamp(1.5 - near / 0.022);
    if (alone && alone.shown) {
      const n = near4[seg], phone = W < H, s = n ? n[0] * (1 + q * 0.07) : 0; w.cam.style.transform = ''; w.beam.style.opacity = 0;
      alone.keep = true; alone.zoom = [1, 1.12, 1.16, 1.12, 1.12][seg] * (1 + q * 0.09); alone.cx = n ? n[1] + 0.02 : phone ? 0.36 : 0.5; alone.cy = n ? 0.5 : 0.52; alone.amb = seg ? 0.13 : 1; alone.beam = seg ? 1.25 : 0; alone.spot = n ? [n[1] + (seg === 1 ? 0.05 : 0.03), n[2] - s * 0.62] : [0.4, 0.5];
      alone.fig = n ? { s, x: n[1] - 0.744, y: n[2] - 1, a: 1 } : { s: 1, x: 0, y: 0, a: 0 };
      if (n && n[2] < 1 && t > (w.ring || 0)) { w.ring = t + 2300; alone.rings.unshift([n[1], n[2], 0.05, 0.5]); alone.rings.length = Math.min(4, alone.rings.length); }
    } else w.beam.style.opacity = seg ? 1 : 0;
    const fresh = performance.now() - hand.at < 2500, [sx, sy] = sway(t); const bx = fresh ? hand.x : hx + (sx + 0.03) * W, by = fresh ? hand.y - Math.max(0, r.top) : hy + (sy + 0.03) * H;
    w.bx = w.bx === undefined ? bx : w.bx + (bx - w.bx) * 0.16; w.by = w.by === undefined ? by : w.by + (by - w.by) * 0.16;
    w.beam.style.transform = `translate(${(w.bx - W / 2).toFixed(1)}px,${(w.by - H / 2).toFixed(1)}px)`;
    if (seg !== w.seg) {
      w.seg = seg; w.lines.forEach((l, i) => l.classList.toggle('on', i === seg)); beat = [0, 0.25, 0.6, 1, 0][seg];
      if (au && au.cue) { au.tube.gain.setTargetAtTime(seg ? 0 : 0.45, au.c.currentTime, 0.03); if (seg) au.cue(['', 'power', 'water', 'knock', 'dread'][seg], [0, 0.8, 0.7, 0.6, 0.8][seg]); }
      else if (au) { au.hum.gain.value = seg ? 0 : 0.014; if (seg) au.tone(150, 46, 0.35, 0.4, 'square'); }
    }
    return true;
  };

  // ---- the front door: she only moves when your light isn't on her ----
  const front = window.alive && $('.hero') && alive.find($('.hero')), hint = $('#hint');
  if (front) {
    const steps = [[1, 0, 0], [1.14, -0.01, 0.05], [1.34, -0.03, 0.14], [1.75, -0.07, 0.36]], say = ['Keep your light on her.', 'She moved.', 'She does that when you look away.', 'Put the light back on her. Now.'];
    let n = 0, want = 0, off = 0, on = 0; hint.textContent = say[0]; front.img.addEventListener('alive', () => { hint.hidden = false; root.classList.add('lit'); }, { once: true });
    const cue = (n, vol) => dispatchEvent(new CustomEvent('cue', { detail: { n, vol } }));
    front.step = (o, dt) => {
      const W = alive.wires; o.fig.s = steps[n][0]; o.fig.x = steps[n][1]; o.fig.y = steps[n][2];
      if (want !== n) { if (W.dip > 0 && W.dip < 0.55 && W.deep > 0.85) { n = want; hint.textContent = say[n]; cue(n > 1 ? 'knock' : 'water', 0.7); } else if (!W.dip) { W.force = 0.96; W.next = 0; } return; }
      if (!o.lamp || performance.now() - alive.hand.at > 3500) { off = Math.max(0, off - dt); return; }
      const fx = 0.744 + 0.012 * o.fig.s + o.fig.x, fy = 1 - 0.64 * o.fig.s + o.fig.y, far = Math.hypot((o.lamp[0] - fx) * 16 / 9, o.lamp[1] - fy);
      if (far < 0.26 * o.fig.s) { on += dt; off = 0; if (on > 2.5 && n) { want = n - 1; on = 0; } } else { off += dt; on = 0; if (off > 3.2 && n < 3) { want = n + 1; off = 0; } }
    };
  }

  // ---- pictures you light up yourself ----
  const lamps = [...document.querySelectorAll('.lamp')].map(el => {
    const beam = document.createElement('div'); beam.className = 'beam'; beam.setAttribute('aria-hidden', 'true'); el.append(beam); el.classList.add('live'); const pic = $('img[data-map]', el); if (pic) pic.addEventListener('alive', () => beam.remove(), { once: true });
    const [ax, ay] = el.dataset.at.split(' ').map(v => v / 100), o = { el, beam, ax, ay, over: false };
    const move = e => { o.over = true; o.t = performance.now(); }; el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move); el.addEventListener('pointerleave', () => { o.over = false; });
    return o;
  });
  // some of them only move while they're off your screen
  for (const el of document.querySelectorAll('[data-creep]')) { let n = 0, seen = false; new IntersectionObserver(([e]) => { if (e.isIntersecting) seen = true; else if (seen && n < 3) { seen = false; el.dataset.creep = ++n; } }).observe(el); }
  const stepLamp = (o, t) => {
    const r = o.el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return false;
    const on = o.over && performance.now() - o.t < 4000, [sx, sy] = sway(t + o.ax * 9000), x = on ? hand.x - r.left : (o.ax + sx * 1.3) * r.width, y = on ? hand.y - r.top : (o.ay + sy) * r.height;
    o.x = o.x === undefined ? x : o.x + (x - o.x) * 0.16; o.y = o.y === undefined ? y : o.y + (y - o.y) * 0.16;
    o.beam.style.transform = `translate(${(o.x - r.width / 2).toFixed(1)}px,${(o.y - r.height / 2).toFixed(1)}px)`; return true;
  };

  // one loop for everything that moves, asleep when nothing's on screen
  let going = false, dx, dy;
  const tick = t => {
    let busy = false;
    if (w && stepWalk(t)) busy = true;
    for (const o of lamps) if (stepLamp(o, t)) busy = true;
    if (dark) { dx = dx === undefined ? hand.x : dx + (hand.x - dx) * 0.2; dy = dy === undefined ? hand.y : dy + (hand.y - dy) * 0.2; dark.style.transform = `translate(${(dx - innerWidth / 2).toFixed(1)}px,${(dy - innerHeight / 2).toFixed(1)}px)`; busy = true; }
    going = busy && !document.hidden; if (going) requestAnimationFrame(tick);
  };
  function kick() { if (!going) { going = true; requestAnimationFrame(tick); } }
  addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); addEventListener('load', kick); document.addEventListener('visibilitychange', kick); kick();
  let was = ''; try { was = sessionStorage.getItem('dark'); } catch (e) { /* private window */ } if (was) setDark(true);

  // ---- it can hear you: the same sums the game uses ----
  const hears = $('#hears');
  if (hears) {
    const ear = window.alive && alive.find($('.face', hears)), face = $('.face img', hears), cover = $('.face .black', hears), bar = $('.meter i', hears), say = $('#heard'), listen = $('#listen'), noise = $('#noise');
    if (ear) { ear.cx = 0.5; ear.cy = 0.42; ear.img.addEventListener('alive', () => { cover.style.opacity = 0; }, { once: true }); }
    let mic = null, floor = 0.01, smooth = 0, loud = 0, held = false, run = false, last = 0, state = -1, caught = 0;
    $('.try', hears).hidden = false;
    const words = ["Quiet. They haven’t moved.", 'They turned their head.', 'They know somebody is here. Shh.', "They heard that. They’re coming."];
    const tell = (s, text) => { if (s !== state) { if (au && au.cue && s < 3 && s > state && s > 0) au.cue(s === 1 ? 'thread' : 'chair', 0.7); state = s; say.textContent = text; } };
    const hush = v => { if (au) { const g = au.out.gain; g.cancelScheduledValues(0); g.setTargetAtTime(v, au.c.currentTime, 0.1); } }; // or they'd hear the site instead of you
    const stop = text => { if (mic) { hush(0.8); mic.stream.getTracks().forEach(k => k.stop()); mic.c.close(); mic = null; } listen.textContent = 'Let them listen'; if (text) tell(9, text); };
    const loop = t => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; let level = 0;
      if (mic) { mic.an.getFloatTimeDomainData(mic.buf); for (const v of mic.buf) level += Math.abs(v); level /= mic.buf.length; }
      floor = level < floor ? floor + (level - floor) * (1 - Math.exp(-3 * dt)) : floor + (Math.min(level, 0.05) - floor) * (1 - Math.exp(-0.05 * dt));
      smooth += (level - smooth) * (1 - Math.exp(-(level > smooth ? 14 : 5) * dt));
      const over = smooth / Math.max(0.006, floor * 1.6), mine = mic && over > 1 ? clamp(Math.log2(over) / 4.5) : 0;
      loud = held ? clamp(loud + dt * 0.55) : mic ? mine : clamp(loud - dt * 0.8);
      if (caught) { if (t > caught) { caught = 0; } } else if (loud > 0.82) { caught = t + 2600; if (au && au.cue) { au.cue('rise', 0.9); au.cue('dread', 0.6); } else if (au) au.tone(70, 30, 0.9, 0.9, 'sawtooth'); }
      const show = caught ? 1 : loud;
      bar.style.transform = `scaleX(${loud.toFixed(3)})`;
      if (ear && ear.shown) { cover.style.opacity = 0; ear.zoom = 1 + show * 0.75; ear.cx = 0.5; ear.cy = 0.42 - show * 0.09; ear.amb = 0.42 + show * 0.43; ear.live = 1 + show * 1.6; } else cover.style.opacity = (0.7 - show * 0.7).toFixed(3); face.style.transform = still ? '' : `scale(${(1 + show * 0.32).toFixed(3)})`;
      if (mic || held || loud > 0.02 || caught) tell(caught ? 3 : loud > 0.5 ? 2 : loud > 0.22 ? 1 : 0, words[caught ? 3 : loud > 0.5 ? 2 : loud > 0.22 ? 1 : 0]);
      run = !!mic || held || loud > 0.005 || !!caught; if (run) requestAnimationFrame(loop); else tell(8, 'It’s quiet again. They’re still listening.');
    };
    const go = () => { if (!run) { run = true; last = performance.now(); requestAnimationFrame(loop); } };
    listen.addEventListener('click', async () => {
      if (mic) { stop('Okay. They stopped listening.'); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const c = new (window.AudioContext || window.webkitAudioContext)(), an = c.createAnalyser(); an.fftSize = 1024; c.createMediaStreamSource(stream).connect(an); // never joined to the speakers, never kept
        mic = { stream, c, an, buf: new Float32Array(an.fftSize) }; floor = 0.01; smooth = 0; listen.textContent = 'Stop listening'; hush(0.06); go();
      } catch (e) { tell(9, "No microphone, so they can’t hear you. The other button works without one."); }
    });
    const press = on => e => { if (e.type.startsWith('key') && e.key !== ' ' && e.key !== 'Enter') return; if (e.type.startsWith('key')) e.preventDefault(); held = on; if (on) go(); };
    noise.addEventListener('pointerdown', press(true)); noise.addEventListener('keydown', press(true)); noise.addEventListener('keyup', press(false)); noise.addEventListener('blur', () => { held = false; }); noise.addEventListener('contextmenu', e => e.preventDefault());
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { held = false; });
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && mic) stop('They stopped listening when you walked off.'); }).observe(hears);
    addEventListener('pagehide', () => stop()); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  }

  // the tally by the door. Each browser is counted once, and only on the real site
  const tally = $('#tally');
  (async () => {
    const real = location.hostname === tally.dataset.home, box = real ? localStorage : sessionStorage, key = 'my-number';
    let mine = Number(box.getItem(key)) || 0, total = Number(sessionStorage.getItem('came-in')) || 0;
    const ask = async what => { const r = await fetch(`${tally.dataset.from}/${what}/${tally.dataset.key}`, { referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw r.status; return (await r.json()).value; };
    if (real && !mine && !navigator.webdriver) { total = mine = await ask('hit'); box.setItem(key, mine); }
    else if (!total) total = await ask('get');
    if (!(total > 0)) return;
    sessionStorage.setItem('came-in', total);
    const wheels = document.createElement('span'); wheels.className = 'wheels'; wheels.setAttribute('aria-hidden', 'true');
    for (const n of String(total).padStart(6, '0')) { const w = document.createElement('i'); w.textContent = n; wheels.append(w); }
    const words = document.createElement('p'), heard = document.createElement('span'); heard.className = 'said'; heard.textContent = `${total} `;
    words.append(heard, total === 1 ? 'person came in.' : 'people came in.', document.createElement('br'), mine ? `You were number ${mine}. Nobody’s signed out.` : 'Nobody’s signed out.');
    tally.append(wheels, words); tally.hidden = false;
  })().catch(() => { /* no counter today, so the page just doesn't show one */ });

  // the doors that aren't open yet
  for (const li of document.querySelectorAll('[data-door]')) {
    const lines = li.dataset.door.replace(/'/g, '\u2019').split('|'), b = document.createElement('button'), out = document.createElement('p'); let n = 0;
    b.type = 'button'; b.className = 'plainbtn'; b.textContent = 'Try the door'; b.setAttribute('aria-label', `Try the door: ${li.querySelector('b').textContent}`); out.className = 'answer'; out.setAttribute('role', 'status'); li.append(b, out);
    b.addEventListener('click', () => { out.textContent = lines[Math.min(n, lines.length - 1)]; if (au && au.cue) au.cue(n ? 'chair' : 'knock', 0.8); n++; if (n === lines.length) { b.textContent = 'Leave it alone'; b.disabled = true; } if (!still) { const name = li.querySelector('b'); name.classList.remove('jolt'); void name.offsetWidth; name.classList.add('jolt'); } });
  }

  // it's the middle of the night where you are
  const hero = $('.hero-text h1'), hour = new Date().getHours();
  if (hero && hour < 5) { const p = document.createElement('p'); p.className = 'note'; p.textContent = `It’s ${hour || 12}:${String(new Date().getMinutes()).padStart(2, '0')}. You should be asleep.`; const box = document.createElement('div'); hero.replaceWith(box); box.append(p, hero); }

  // the one on the wall doesn't like being looked at
  const peek = $('.peek'); let back;
  peek.addEventListener('pointerenter', () => { peek.classList.add('duck'); clearTimeout(back); back = setTimeout(() => peek.classList.remove('duck'), 2600); });

  // and somebody notices when you leave
  const name = document.title; document.addEventListener('visibilitychange', () => { document.title = document.hidden ? 'Where did you go?' : name; });
})();

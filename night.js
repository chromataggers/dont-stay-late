(() => {
  const $ = s => document.querySelector(s), night = $('#night'), cv = $('#pool'), desk = $('#desk'), hud = $('#hud'), say = $('#say'), got = $('#got'), record = $('#record');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const cue = (n, vol = 0.7) => dispatchEvent(new CustomEvent('cue', { detail: { n, vol } })), pulse = v => dispatchEvent(new CustomEvent('pulse', { detail: v }));
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) { $('#clockin').hidden = $('#quiet').hidden = true; record.textContent = 'This browser can’t draw the pool, sorry. It works in any recent phone or computer browser.'; return; }

  // where everybody is in the pictures: middle of the figure, the eye that shines, and how big that eye is
  const WHO = {
    hag_far_left: { at: [0.075, 0.67], eye: [0.087, 0.637], r: 0.0025 }, hag_far_right: { at: [0.45, 0.67], eye: [0.4476, 0.617], r: 0.0032 },
    hag_far: { at: [0.275, 0.68], eye: [0.2734, 0.65], r: 0.0025 }, hag_mid: { at: [0.3, 0.61], eye: [0.3042, 0.5655], r: 0.0045 }, hag_near: { at: [0.33, 0.52], eye: [0.339, 0.415], r: 0.009 },
    lg_up: { at: [0.64, 0.33], eye: [0.6176, 0.1975], r: 0.006 }, lg_mid: { at: [0.64, 0.4], eye: [0.6238, 0.263], r: 0.009 }, lg_near: { at: [0.57, 0.42], eye: [0.529, 0.302], r: 0.019 },
  };
  const FAR = ['hag_far', 'hag_far_left', 'hag_far_right'], herPic = h => [null, h.far, 'hag_mid', 'hag_near'][h.s], LG = [null, 'lg_up', 'lg_mid', 'lg_near'], WET = 0.72;

  // ---- the pool, drawn on the graphics chip so the water can really move ----
  const vs = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const fs = `precision highp float;varying vec2 v;uniform sampler2D E,H,L;uniform vec4 win;uniform vec2 lamp;uniform float power,amb,hm,lm,t,calm,top;uniform vec4 ring[6];uniform vec3 eyeH,eyeL;
  const float Y=${WET.toFixed(3)};
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  vec2 floorAt(vec2 u){float z=.06/max(u.y-Y+.012,.004);return vec2((u.x-.32)*1.78*z*6.,z*6.);}
  float eye(vec2 u,vec3 e){vec2 d=(u-e.xy)*vec2(1.7778,1.);float q=dot(d,d)/(e.z*e.z);return exp(-q*2.2)+.16*exp(-q*.09);}
  void main(){
    vec2 u=win.xy+v*win.zw;float edge=u.x<.36?Y:Y+(u.x-.36)*.225;float wet=smoothstep(edge+.004,edge+.03,u.y),deep=clamp((u.y-Y)/.28,0.,1.);float s=0.,k=0.;
    if(wet>0.){vec2 f=floorAt(u);
      s=calm*(sin(f.x*9.+t*1.1)*sin(f.y*14.-t*1.7)*.35+sin(f.x*21.-t*2.3+f.y*17.)*.2);
      for(int i=0;i<6;i++){vec4 r=ring[i];if(r.w>0.){float d=length(f-floorAt(r.xy)),w=d-r.z*.55;float a=r.w*exp(-w*w*26.)*exp(-r.z*.8);s+=a*sin(w*38.)*1.6;k+=a*max(0.,cos(w*38.));}}
    }
    vec2 q=u+vec2(s*.003,s*.009)*wet*(.25+deep);
    vec3 e=texture2D(E,q).rgb,c=e;vec3 h=texture2D(H,q).rgb-e,l=texture2D(L,q).rgb-e;float hO=hm*smoothstep(.02,.09,length(h)),lO=lm*smoothstep(.02,.09,length(l));c+=hm*h*(1.-lO*top)+lm*l*(1.-hO*(1.-top));c=max(c,0.);
    vec2 d=(u-lamp)*vec2(1.7778,1.);float r=length(d),b=smoothstep(.33,.02,r);b*=b;float halo=exp(-r*r*9.)*.16;
    vec3 warm=mix(vec3(1.),vec3(1.12,1.,.82),power);
    vec3 o=c*(vec3(.8,1.,1.05)*amb+warm*power*(b*2.15+halo));
    o+=vec3(.9,.95,.8)*k*wet*power*(b*.5+halo*.25)+vec3(.05,.045,.03)*power*b*.5;
    o+=vec3(.95,1.,.86)*(eye(u,eyeH)*hm*(1.-lO*top)+eye(u,eyeL)*lm)*(.34+power*b*.4);
    float m=max(o.r,max(o.g,o.b));if(m>.5)o*=(.5+.46*(1.-exp(-(m-.5)/.8)))/m;
    o+=(hash(v*917.+fract(t))-.5)*.022;gl_FragColor=vec4(o,1.);}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let U, tex = {};
  const setup = () => {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); gl.useProgram(p); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    U = n => U[n] ||= gl.getUniformLocation(p, n); ['E', 'H', 'L'].forEach((n, i) => gl.uniform1i(U(n), i)); tex = {};
  };
  setup();
  const pics = {};
  const need = n => pics[n] ||= new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => { delete pics[n]; no(n); }; im.src = `img/night/${n}.webp`; });
  const load = async n => { const im = await need(n); if (tex[n]) return; const x = tex[n] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; });
  cv.addEventListener('webglcontextrestored', async () => { const was = Object.keys(tex); setup(); await Promise.all(was.map(load)); wake(); });

  // ---- your hands ----
  const aim = { x: 0.63, y: 0.27 }, lamp = { x: 0.63, y: 0.27 }, view = { x: 0.63, w: 1, h: 1 }, keys = new Set(); let turns = [], dir = 0, turnAt = 0, holding = false;
  const point = e => {
    const r = cv.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width), y = clamp((e.clientY - r.top) / r.height), dx = x - aim.x; aim.x = x; aim.y = y;
    // a quick back and forth is a shake
    if (Math.abs(dx) > 0.004) { const s = Math.sign(dx); if (s !== dir) { if (Math.abs(x - turnAt) > 0.035) { const now = performance.now(); turns = turns.filter(v => now - v < 480); turns.push(now); if (turns.length >= 3) { turns = []; if (g && g.oil < 0.75) shake(); } } dir = s; turnAt = x; } }
  };
  cv.addEventListener('pointermove', point); cv.addEventListener('pointerdown', e => { point(e); const u = spot(); if (u[1] > WET + 0.03 && u[1] > WET + 0.03 + (u[0] - 0.36) * 0.225) { ripple(u[0], u[1], 0.6); if (g) g.noise += 0.08; } });
  const spot = () => [view.x + (aim.x - 0.5) * view.w, clamp(0.5 + (aim.y - 0.5) * view.h, 0, 1)];
  const rings = []; const ripple = (x, y, a) => { rings.unshift([x, y, 0, a]); rings.length = Math.min(rings.length, 6); };

  // ---- the shift ----
  let g = null, raf = 0, last = 0, clockT = 0, power = 0, amb = 0.3, wantAmb = 0.3, hm = 0, lm = 0, hShow = null, lShow = null, shiftNo = 1, best = null, words = 0;
  try { best = JSON.parse(localStorage.getItem('best-night')); shiftNo = best ? Math.max(1, best.next || 1) : 1; } catch (e) { /* private window */ }
  const LONG = 78, time = s => { const m = Math.min(360, Math.floor(s / LONG * 36) * 10), h = Math.floor(m / 60) || 12; return `${h}:${String(m % 60).padStart(2, '0')}`; };
  const tell = (text, keep = 3.2) => { if (say.textContent !== text) say.textContent = text; words = keep; };
  const showBest = () => { if (best) record.textContent = `Your best so far: ${best.done ? `${best.done} ${best.done === 1 ? 'night' : 'nights'} finished` : `${best.time} on your first night`}.`; };
  showBest();
  const start = async sound => {
    const b = $('#sound'); if (sound === false) try { sessionStorage.setItem('sound', ''); } catch (e) { /* private window */ }
    if (sound !== null && (b.getAttribute('aria-pressed') === 'true') !== sound) b.click();
    $('#clockin').disabled = true; $('#clockin').textContent = 'One second';
    try { await Promise.all(['empty', ...Object.keys(WHO)].map(load)); } catch (e) { $('#clockin').disabled = false; $('#clockin').textContent = 'Try again'; record.textContent = 'The pool didn’t load. Check your connection and try again.'; return; }
    $('#clockin').disabled = false; desk.hidden = true; hud.hidden = false; got.className = 'got'; got.replaceChildren(); night.classList.remove('over'); night.classList.add('on'); $('#shiftno').textContent = `Night ${shiftNo}`;
    const quick = shiftNo === 1 ? 0.8 : Math.min(1.9, 1 + (shiftNo - 1) * 0.16);
    if (aim.x === 0.63 && aim.y === 0.27) { aim.x = 0.35; aim.y = 0.6; }  // hasn't touched it yet
    g = { t: 0, oil: 1, air: 1, noise: 0, quick, hag: { far: FAR[0], s: 0, t: 0, lit: 0, next: 5 / quick }, lg: { s: 0, t: 0, calm: 0, next: rnd(11, 14) / quick }, gasp: false, told: {}, over: null };
    wantAmb = 0.045; power = 0; keys.clear(); holding = false; cue('power', 0.8); tell('Lights out. Watch the water.', 4); night.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); cv.focus({ preventScroll: true }); wake();
  };
  const once = (k, text) => { if (g && !g.told[k]) { g.told[k] = 1; tell(text, 3.6); } };
  const shake = () => { if (!g || g.over || holding) return; g.oil = Math.min(1, g.oil + 0.24); g.noise = Math.min(1.4, g.noise + 0.26); cue('thread', 0.6); power = 1.25; if (navigator.vibrate && !still) navigator.vibrate(18); $('#shake').classList.remove('jolt'); void $('#shake').offsetWidth; $('#shake').classList.add('jolt'); };
  const hold = on => { if (!g || g.over) { holding = false; return; } if (on && (g.gasp || g.air < 0.12)) return; if (on !== holding) { holding = on; $('#cover').classList.toggle('down', on); if (on) once('cover', 'Shh.'); } };

  // some app browsers block the clipboard, so there's an old-fashioned way too, and the words themselves if that fails
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); return; } catch (e) { /* try the other way */ }
    const t = document.createElement('textarea'); t.value = text; t.readOnly = true; t.className = 'offpage'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); $('#tellone').focus({ preventScroll: true });
    if (!ok) { record.textContent = text; throw new Error('blocked'); }
  };
  const caught = who => {
    const at = time(g.t); g.over = who; wantAmb = 0; pulse(0); cue('rise', 0.95); cue('dread', 0.8); if (navigator.vibrate && !still) navigator.vibrate([60, 40, 160]);
    const im = new Image(); im.alt = ''; im.src = who === 'hag' ? 'img/hag-900.webp' : 'img/lifeguard-900.webp'; got.replaceChildren(im); got.className = 'got ' + who + (still ? '' : ' lunge'); save(at, false);
    finish(who === 'hag' ? 'She got you' : 'He found you', `${at} on night ${shiftNo}. ${who === 'hag' ? 'Keep your light on the water, even when nothing’s there.' : 'When his head comes up, cover your mouth and wait it out.'}`, 'Clock in again', at);
  };
  const morning = () => { g.over = 'morning'; pulse(0); wantAmb = 1; hm = lm = 0; cue('power', 0.5); const n = shiftNo; save('6:00', true); shiftNo++; finish('Six o’clock', n === 1 ? 'You can go home. The next night’s a bit faster.' : `That’s ${n} nights. They’re getting faster.`, `Start night ${shiftNo}`, '6:00', n); };
  const save = (at, done) => { const mins = s => { const [h, m] = s.split(':').map(Number); return (h % 12) * 60 + m; }; const was = best || { done: 0, time: '12:00' }; best = { done: done ? Math.max(was.done, shiftNo) : was.done, time: mins(at) > mins(was.time) ? at : was.time, next: done ? shiftNo + 1 : shiftNo }; try { localStorage.setItem('best-night', JSON.stringify(best)); } catch (e) { /* private window */ } };
  const finish = (title, text, again, at, n = shiftNo) => { night.classList.add('over'); setTimeout(() => {
    hud.hidden = true; desk.hidden = false; desk.classList.add('done'); $('#desk h1').textContent = title; $('#desk .lead').textContent = text; $('#clockin').textContent = again; showBest();
    let tellBtn = $('#tellone'); if (!tellBtn) { tellBtn = document.createElement('button'); tellBtn.id = 'tellone'; tellBtn.type = 'button'; tellBtn.className = 'plainbtn'; $('#quiet').replaceWith(tellBtn); }
    tellBtn.textContent = 'Send this to a friend';
    tellBtn.onclick = async () => { const line = at === '6:00' ? `I finished night ${n} at the pool. Your turn.` : `I made it to ${at} on night ${n} at the pool. Do better.`, url = location.href.split(/[?#]/)[0]; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text: line, url }); else { await copy(`${line} ${url}`); tellBtn.textContent = 'Copied. Paste it anywhere.'; } } catch (e) { if (e.name !== 'AbortError') tellBtn.textContent = 'Copy the line below'; } };
    night.classList.remove('on'); g = null; if (title !== 'Six o’clock') wantAmb = 0.02; $('#clockin').focus({ preventScroll: true });
  }, title === 'Six o’clock' ? 2200 : 1500); };

  const lightOn = k => { const w = WHO[k]; return power > 0.3 && Math.hypot((lamp.x - w.at[0]) * 1.78, lamp.y - w.at[1]) < 0.17; }, onHim = () => power > 0.3 && Math.hypot((lamp.x - 0.63) * 1.78, lamp.y - 0.36) < 0.24;
  const step = dt => {
    g.t += dt; if (g.t >= LONG) return morning();
    // lantern, breath and noise
    if (!holding) g.oil = Math.max(0, g.oil - dt / 19); g.noise = Math.max(0, g.noise - dt * 0.24);
    if (holding) { g.air -= dt / 4.6; if (g.air <= 0) { g.air = 0; g.gasp = true; holding = false; $('#cover').classList.remove('down'); g.noise += 0.55; tell('You had to breathe.', 2.5); cue('chair', 0.5); } } else { g.air = Math.min(1, g.air + dt / 13); if (g.air > 0.25) g.gasp = false; }
    if (g.oil < 0.28) once('oil', 'Your lantern’s going. Shake it.');
    const h = g.hag, l = g.lg, both = holding ? 1.2 + 0.1 * Math.min(6, shiftNo) : l.s > 0 ? 0.8 : 1, easy = shiftNo === 1, need = easy ? 0.6 : Math.min(1.7, 0.8 + 0.1 * shiftNo);  // the first night's a gentle one
    // her: moves when you're not looking, sinks when you are
    h.t += dt * both;
    if (h.s === 0) { if (h.t > h.next) { h.s = 1; h.t = 0; h.lit = 0; const other = FAR.filter(n => n !== h.far); h.far = other[Math.floor(Math.random() * other.length)]; const a = WHO[h.far].at; ripple(a[0], WET + 0.03, 0.9); cue('water', 0.55); once('hag', 'Something moved in the water.'); } }
    else {
      if (lightOn(herPic(h))) { h.lit += dt; h.t = Math.max(0, h.t - dt); if (h.lit > need * (0.7 + 0.3 * h.s)) { ripple(WHO[herPic(h)].at[0], WET + 0.03 + h.s * 0.05, 1); cue('drip' + (1 + Math.floor(Math.random() * 4)), 0.6); h.s = 0; h.t = 0; h.lit = 0; h.next = rnd(2.2, 4.4) / g.quick; once('sunk', 'She went back under.'); } }
      else { h.lit = Math.max(0, h.lit - dt * (easy ? 0.15 : 0.5)); const wait = [0, 3.9, 3.1, 2.3][h.s] / g.quick; if (h.t > wait) { h.t = 0; h.s++; if (h.s > 3) return caught('hag'); ripple(WHO[herPic(h)].at[0], WET + 0.04 + h.s * 0.05, 1); cue('water', 0.45 + h.s * 0.15); if (h.s === 2) once('near', easy ? 'She’s closer. Hold your light on her.' : 'She’s closer.'); } }
    }
    // him: wakes up for noise, and when nobody's kept an eye on him
    if (l.s === 0) { if (h.s < 2) l.t = Math.max(0, l.t + (onHim() ? -2.2 * dt : dt)); if (g.noise > 0.68 || l.t > l.next) { l.s = 1; l.t = 0; l.calm = 0; cue('chair', 0.9); tell(g.told.up ? 'He’s awake.' : 'He’s awake. Cover your mouth.', 3); g.told.up = 1; } }
    else {
      if (holding) { l.calm += dt; if (l.calm > Math.min(2.8, 1.7 + 0.12 * shiftNo)) { l.s = 0; l.t = 0; l.calm = 0; l.next = rnd(8, 11.5) / g.quick; g.noise = 0; cue('thread', 0.7); tell('His head dropped again.', 2.4); } }
      else { l.calm = Math.max(0, l.calm - dt); l.t += dt * (g.noise > 0.45 ? 1.5 : 1) * (lightOn(LG[l.s]) ? 1.35 : 1); if (l.t > [0, 3.8, 3, 2.1][l.s] / g.quick) { l.t = 0; l.s++; if (l.s > 3) return caught('lg'); cue('chair', 0.8); } }
    }
    pulse(Math.max([0, 0.15, 0.5, 1][h.s], [0, 0.35, 0.7, 1][l.s]));
  };
  // pictures swap in the dark: fade out, change, fade in
  const swap = (m, show, want, dt, fast) => { const v = dt * fast; if (show !== want) { m -= v; if (m <= 0 || !show) { m = 0; show = want; } } else if (want) m = Math.min(1, m + v); return [m, show]; };
  const digits = [...$('#clock').querySelectorAll('i')]; let shown = '';
  const frame = now => {
    raf = 0; watch(now - last); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; clockT += dt;
    if (g && !g.over) {
      const v = dt * 0.75; if (keys.has('ArrowLeft')) aim.x = clamp(aim.x - v); if (keys.has('ArrowRight')) aim.x = clamp(aim.x + v); if (keys.has('ArrowUp')) aim.y = clamp(aim.y - v); if (keys.has('ArrowDown')) aim.y = clamp(aim.y + v);
      step(dt); if (words > 0 && (words -= dt) <= 0) say.textContent = '';
    }
    const W = cv.width, H = cv.height, a = W / H; view.h = 0.94; view.w = Math.min(1, view.h * a / 1.7778); if (view.w === 1) view.h = Math.min(1, 1.7778 / a);
    const goal = view.w / 2 + aim.x * (1 - view.w); view.x += (goal - view.x) * (still ? 1 : 1 - Math.exp(-dt * 7));
    const [sx, sy] = spot(), idle = !g && !desk.classList.contains('done') && !still ? Math.sin(clockT * 0.5) * 0.07 : 0, ease = 1 - Math.exp(-dt * 13); lamp.x += (sx + idle - lamp.x) * ease; lamp.y += (sy - lamp.y) * ease;
    let want = !g ? 0.85 : g.over ? 0 : holding ? 0 : g.oil <= 0 ? 0 : 0.35 + 0.65 * Math.min(1, g.oil * 2.2); if (g && !g.over && g.oil < 0.2 && g.oil > 0) want *= 0.8 + 0.2 * Math.sin(clockT * 5); if (wantAmb === 1) want = 0;
    power += (want - power) * (1 - Math.exp(-dt * (want < power ? 9 : 6))); amb += (wantAmb - amb) * (1 - Math.exp(-dt * (wantAmb === 1 ? 1.4 : 3)));
    const live = g && g.over !== 'morning'; [hm, hShow] = swap(hm, hShow, live ? herPic(g.hag) : null, dt, 3.2); [lm, lShow] = swap(lm, lShow, live ? LG[g.lg.s] : null, dt, 3.2);
    for (const r of rings) r[2] += dt; while (rings.length && rings[rings.length - 1][2] > 5) rings.pop();
    gl.viewport(0, 0, W, H); const bind = (i, n) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[n] || tex.empty); }; bind(0, 'empty'); bind(1, hShow || 'empty'); bind(2, lShow || 'empty');
    gl.uniform4f(U('win'), view.x - view.w / 2, 0.5 - view.h / 2, view.w, view.h); gl.uniform2f(U('lamp'), lamp.x, lamp.y); for (const [n, x] of [['power', power], ['amb', amb], ['hm', hm], ['lm', lm], ['t', clockT % 600], ['calm', still ? 0 : 0.5], ['top', lShow === 'lg_near' && hShow !== 'hag_near' ? 1 : 0]]) gl.uniform1f(U(n), x);
    const flat = new Float32Array(24); rings.forEach((r, i) => flat.set(r, i * 4)); gl.uniform4fv(U('ring'), flat);
    for (const [n, k] of [['eyeH', hShow], ['eyeL', lShow]]) { const w = WHO[k]; w ? gl.uniform3f(U(n), w.eye[0], w.eye[1], w.r) : gl.uniform3f(U(n), -9, -9, 0.001); }
    if (tex.empty) gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (g) { const c = time(g.t).padStart(5, '0').replace(':', ''); if (c !== shown) { shown = c; digits.forEach((d, i) => { d.textContent = c[i]; }); } $('#oil').style.transform = `scaleX(${g.oil.toFixed(3)})`; $('#air').style.transform = `scaleX(${g.air.toFixed(3)})`; }
    wake();
  };
  // a slow phone gets fewer dots instead of a jerky lantern
  let fine = 1, slow = 0; const watch = ms => { if (ms > 200) return; slow = clamp(slow + (ms > 40 ? 1 : -1), 0, 90); if (slow === 90 && fine > 0.65) { fine -= 0.2; slow = 0; size(); } };
  let seen = true; const wake = () => { if (!raf && seen && !document.hidden && tex.empty) raf = requestAnimationFrame(frame); };
  const size = () => { const r = cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 1.5, 1700 / Math.max(1, r.width)) * fine; cv.width = Math.max(2, Math.round(r.width * k)); cv.height = Math.max(2, Math.round(r.height * k)); };
  new ResizeObserver(size).observe(cv); size();
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) { holding = false; pulse(0); } last = performance.now(); wake(); }, { threshold: 0.2 }).observe(cv);
  document.addEventListener('visibilitychange', () => { last = performance.now(); hold(false); wake(); });

  $('#clockin').addEventListener('click', () => start(desk.classList.contains('done') ? null : true)); $('#quiet').addEventListener('click', () => start(false));
  $('#shake').addEventListener('click', shake);
  const cover = $('#cover'); cover.addEventListener('pointerdown', e => { e.preventDefault(); cv.focus({ preventScroll: true }); hold(true); }); cover.addEventListener('contextmenu', e => e.preventDefault()); for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => hold(false));
  addEventListener('keydown', e => {
    if (!g || g.over || !seen) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k.startsWith('Arrow')) { keys.add(k); e.preventDefault(); } else if (k === ' ') { e.preventDefault(); hold(true); } else if (k === 's' && !e.repeat && !e.ctrlKey && !e.metaKey) shake(); else if (k === 'Enter' && e.target === cover) { e.preventDefault(); hold(true); }
  });
  addEventListener('keyup', e => { keys.delete(e.key); if (e.key === ' ' || e.key === 'Enter') { if (g) e.preventDefault(); hold(false); } });
  load('empty').then(() => { wake(); const rest = () => Object.keys(WHO).forEach(n => need(n).catch(() => {})); 'requestIdleCallback' in window ? requestIdleCallback(rest) : setTimeout(rest, 1500); }).catch(() => {});
})();

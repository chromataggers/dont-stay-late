// The pictures on this site are drawn live: water moves, lungs work, and the flashlight throws real shadows.
// Every picture has a small map beside it. Red says how near something is, green is water, blue is a body.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !document.querySelector('img[data-map]')) return;
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl || gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision < 20) return;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;
  uniform sampler2D P,M,F;uniform vec4 win,fig;uniform vec3 at;uniform vec2 lamp,tilt,px,chest;uniform float asp,amb,power,beam,reach,t,lay,hor,seed,k,live;uniform vec4 ring[4];
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float lum(vec3 c){return dot(c,vec3(.3,.55,.15));}
  vec2 body(vec2 u){float up=clamp((chest.y+.35-u.y)*1.3,0.,1.);
    vec2 o=vec2(sin(t*.47+seed)*.0036+sin(t*.19+seed*2.)*.003,0.)*up;o+=(chest-u)*(sin(t*1.3+seed)*.5+.5)*.0085;return o*live;}
  float in1(vec2 h){return step(h.y,1.)*step(0.,h.y)*step(0.,h.x)*step(h.x,1.);}
  // the flat picture, seen from a little to the side
  vec2 lean(vec2 u,float mid,float amt){vec2 q=u;for(int i=0;i<4;i++)q=u+tilt*(texture2D(M,q).r-mid)*amt;return q;}
  vec2 home(vec2 u){return at.xy+(u-at.xy-fig.yz)/fig.x;}
  float near(vec2 u){float z=texture2D(M,u).r;if(lay>.5){vec2 h=home(u);z=max(z,texture2D(M,h).b*fig.w*in1(h));}return z;}
  float dust(vec2 u,float n,float sp){vec2 g=u*n+vec2(t*.05*sp,-t*.035*sp+sin(t*.2)*.1);vec2 c=floor(g);float h=hash(c+n);if(h<.62)return 0.;vec2 o=vec2(hash(c+3.1),hash(c+7.7))*.7+.15+.12*vec2(sin(t*.5+h*40.),cos(t*.4+h*30.));float d=length(g-c-o);return smoothstep(.05*h,.0,d)*(.4+.6*sin(t*.8+h*50.));}
  void main(){
    vec2 u=win.xy+v*win.zw;vec4 m=texture2D(M,u);
    if(lay<.5)u+=body(u)*m.b;
    vec2 q=lean(u,lay>.5?0.:.3,lay>.5?.03:.05);vec4 g=texture2D(M,q);
    float wet=g.g,glint=0.;
    if(wet>.02){float d=max(q.y-hor,.012),z=.1/d;vec2 f=vec2((q.x-.5)*asp*z*5.,z*7.);
      float a=sin(f.x*3.1+t*.9)*sin(f.y*5.-t*1.3)+.6*sin(f.x*7.-t*1.7+f.y*6.)+.35*sin(f.x*13.+t*2.3-f.y*9.);
      for(int i=0;i<4;i++){vec4 r=ring[i];if(r.w>0.){float zr=.1/max(r.y-hor,.012);float l=length(f-vec2((r.x-.5)*asp*zr*5.,zr*7.)),w=l-r.z*1.6;float e=r.w*exp(-w*w*5.)*exp(-r.z*.7);a+=e*sin(w*16.)*5.;glint+=e*max(0.,cos(w*16.));}}
      q+=wet*vec2(a*.0011,a*.0034)*clamp(d*5.,.25,1.6);glint+=pow(clamp(a*.5,0.,1.),3.)*.35;}
    vec3 c=texture2D(P,q).rgb;float z=g.r,fa=0.;vec2 e=px*2.2;
    float hx=lum(texture2D(P,q+vec2(e.x,0.)).rgb)-lum(texture2D(P,q-vec2(e.x,0.)).rgb),hy=lum(texture2D(P,q+vec2(0.,e.y)).rgb)-lum(texture2D(P,q-vec2(0.,e.y)).rgb);
    float bx=texture2D(M,q+vec2(.016,0.)).r-texture2D(M,q-vec2(.016,0.)).r,by=texture2D(M,q+vec2(0.,.016)).r-texture2D(M,q-vec2(0.,.016)).r,flesh=g.b;
    if(lay>.5){vec2 h=home(u);h+=body(h);h+=tilt*.011;vec2 h0=h;for(int i=0;i<3;i++)h=h0+tilt*.06*(max(texture2D(M,h).b,.72)-.76);float base=1.+fig.z;vec4 s=texture2D(F,h);fa=s.a*fig.w*in1(h);
      if(base<.99){fa*=1.-smoothstep(base-.022*fig.x-.004,base,u.y+sin(u.x*150.+t*2.)*.0016);
        if(u.y>base-.01){vec2 w=vec2(q.x+(q.x-u.x)*2.,2.*base-q.y);w=home(w);float ra=texture2D(F,w).a*in1(w)*fig.w*exp(-(u.y-base)*5.)*.72*smoothstep(-.01,.01,u.y-base);c=mix(c,texture2D(F,w).rgb*.45,ra);glint*=1.-ra*.6;}}
      if(fa>.01){c=mix(c,s.rgb,fa);z=mix(z,texture2D(M,h).b,fa);wet*=1.-fa;flesh=fa;
        hx=mix(hx,lum(texture2D(F,h+vec2(e.x,0.)).rgb)-lum(texture2D(F,h-vec2(e.x,0.)).rgb),fa);hy=mix(hy,lum(texture2D(F,h+vec2(0.,e.y)).rgb)-lum(texture2D(F,h-vec2(0.,e.y)).rgb),fa);
        bx=texture2D(M,h+vec2(.016,0.)).b-texture2D(M,h-vec2(.016,0.)).b;by=texture2D(M,h+vec2(0.,.016)).b-texture2D(M,h-vec2(0.,.016)).b;}else flesh=0.;}
    // light it
    vec2 to=(lamp-u)*vec2(asp,1.);float r=length(to);vec3 L=normalize(vec3(to,.42));
    float amt=.35+.65*flesh;vec3 n=normalize(vec3(-vec2(hx,hy)*3.4*amt-vec2(bx,by)*1.5*amt,1.));
    float dif=clamp(dot(n,L)/max(L.z,.35),0.,2.2);
    float sh=0.;for(int i=1;i<7;i++){vec2 s=u+(lamp-u)*float(i)*.045;sh+=smoothstep(.12,.4,near(s)-z);}sh=1.-.8*clamp(sh/3.,0.,1.);
    float b=smoothstep(reach,reach*.1,r);b=b*b+.10*smoothstep(reach*1.05,reach*.85,r)*smoothstep(reach*.6,reach*.9,r);
    float spec=pow(clamp(dot(n,normalize(L+vec3(0.,0.,1.))),0.,1.),38.)*(.1+lum(c))*(.35*flesh+wet*.8);
    vec3 warm=vec3(1.1,1.,.84);float fl=b*beam;
    vec3 o=c*(vec3(.9,1.,1.03)*amb*power*(.86+.14*dif)+warm*fl*dif*sh*k);
    o+=warm*spec*fl*sh*1.1+vec3(.75,.9,.85)*glint*wet*(.04*amb*power+.22*fl);
    o+=warm*fl*.018;float mo=dust(vec2(u.x*asp,u.y)+tilt*.02,9.,1.)+.6*dust(vec2(u.x*asp,u.y)+tilt*.05,17.,1.7);o+=vec3(.9,.86,.72)*mo*(fl*.42+.045*amb*power);
    float mx=max(o.r,max(o.g,o.b));if(mx>.62)o*=(.62+.36*(1.-exp(-(mx-.62)/.6)))/mx;
    o+=(hash(v*813.+fract(t*7.))-.5)*.026;gl_FragColor=vec4(o,1.);}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog, spots, tex = new Map(), lost = false;
  const U = n => spots[n] ||= gl.getUniformLocation(prog, n);
  const setup = () => {
    prog = gl.createProgram(); spots = {}; gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ['P', 'M', 'F'].forEach((n, i) => gl.uniform1i(U(n), i)); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); tex.clear();
  };
  try { setup(); } catch (e) { return; }
  const texture = im => {
    if (tex.has(im)) return tex.get(im);
    const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, x); const max = Math.min(2560, gl.getParameter(gl.MAX_TEXTURE_SIZE)); let from = im;
    if (im.naturalWidth > max) { from = document.createElement('canvas'); from.width = max; from.height = Math.round(max * im.naturalHeight / im.naturalWidth); from.getContext('2d').drawImage(im, 0, 0, from.width, from.height); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    tex.set(im, x); return x;
  };
  const fetched = {}, get = src => fetched[src] ||= new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => { delete fetched[src]; no(src); }; im.src = src; });

  // ---- your hand, your head, and the building's wiring ----
  const hand = { x: innerWidth / 2, y: innerHeight / 2, at: -1e9 }, grab = e => { const p = e.touches ? e.touches[0] : e; if (!p) return; hand.x = p.clientX; hand.y = p.clientY; hand.at = performance.now(); wake(); };
  for (const k of ['pointermove', 'pointerdown', 'touchmove']) addEventListener(k, grab, { passive: true });
  const head = { x: 0, y: 0, gx: 0, gy: 0, g: 0 }; let rest = null;
  addEventListener('deviceorientation', e => { if (e.gamma === null) return; rest = rest || [e.gamma, e.beta]; rest[0] += (e.gamma - rest[0]) * 0.01; rest[1] += (e.beta - rest[1]) * 0.01; head.gx = clamp((e.gamma - rest[0]) / 18, -1, 1); head.gy = clamp((e.beta - rest[1]) / 18, -1, 1); head.g = 1; }, { passive: true });
  // tubes on their way out: a hum you can see, and now and then a slow dip. Never a strobe
  const wires = { v: 1, dip: 0, next: 3, len: 0.5, deep: 0.5 };
  const wire = (t, dt) => { wires.next -= dt; if (wires.next < 0 && !wires.dip) { wires.dip = 1; wires.len = wires.force ? 0.8 : 0.45 + Math.random() * 0.5; wires.deep = wires.force || 0.25 + Math.random() * 0.4; wires.force = 0; wires.next = 2.5 + Math.random() * 6; } wires.dip = Math.max(0, wires.dip - dt / wires.len); wires.v = 1 - Math.sin(wires.dip * Math.PI) * wires.deep - 0.025 * Math.sin(t * 31) * Math.sin(t * 7); };

  // ---- the pictures ----
  const all = [];
  const make = img => {
    const c = document.createElement('canvas'), d = img.dataset, spot = (d.at || '50 45').split(' ').map(v => v / 100), room = 'room' in d;
    const o = { img, c, ctx: c.getContext('2d'), seen: false, ready: false, t: Math.random() * 90, spot, room, zoom: 1, cx: null, cy: null, amb: +(d.amb || (room ? 0.92 : 0.6)), beam: 1, power: 1, k: +(d.lit || (room ? 1.5 : 1.35)), reach: +(d.reach || 0.42), live: +(d.live || 1), seed: all.length * 1.7, lamp: null, tilt: [0, 0], rings: [], figs: null, fig: { s: 1, x: 0, y: 0, a: 1 }, on: null, hor: +(d.hor || 0.6), chest: (d.chest || '50 70').split(' ').map(v => v / 100), over: false, creep: img.closest('[data-creep]') };
    if (o.creep) { o.cx = o.spot[0]; o.cy = 0.42; }
    c.className = 'alive'; c.setAttribute('aria-hidden', 'true'); img.after(c);
    const place = () => { const w = img.offsetWidth, h = img.offsetHeight; if (!w || !h) return; const s = getComputedStyle(img); Object.assign(c.style, { left: img.offsetLeft + 'px', top: img.offsetTop + 'px', width: w + 'px', height: h + 'px' }); c.style.maskImage = c.style.webkitMaskImage = s.maskImage || s.webkitMaskImage || 'none'; const p = s.objectPosition.split(' ').map(v => v.endsWith('%') ? parseFloat(v) / 100 : 0.5); o.ox = p[0]; o.oy = p[1]; if (d.tall) o.cx = /tall/.test(img.currentSrc) ? d.tall / 100 : null; const q = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(1.5e6 / (w * h))) * fine; o.w = c.width = Math.max(2, Math.round(w * q)); o.h = c.height = Math.max(2, Math.round(h * q)); o.box = null; wake(); };
    o.place = place; new ResizeObserver(place).observe(img);
    new IntersectionObserver(([e]) => { o.seen = e.isIntersecting; if (o.seen) { start(o); wake(); } }, { rootMargin: '900px' }).observe(img);
    const box = img.closest('.lamp') || img.parentNode; box.addEventListener('pointermove', () => { o.over = performance.now(); }, { passive: true }); box.addEventListener('pointerdown', e => { o.over = performance.now(); splash(o, e.clientX, e.clientY); }, { passive: true }); box.addEventListener('pointerleave', () => { o.over = 0; });
    all.push(o); return o;
  };
  const start = async o => { const d = o.img.dataset;
    if (o.ready || o.busy) return; o.busy = true;
    try {
      if (!o.img.complete || !o.img.naturalWidth) await new Promise((ok, no) => { o.img.addEventListener('load', ok, { once: true }); o.img.addEventListener('error', no, { once: true }); });
      if (!o.map) { o.pic = o.img; o.map = await get(d.map); const n = /tall/.test(o.img.currentSrc) ? 1920 : +(/-(\d+)\.webp/.exec(o.img.currentSrc) || [0, 1920])[1]; if (d.bg) o.pic = await get(`${d.bg}-${n}.webp`); if (d.fig) o.figure = await get(`${d.fig}-${n}.webp`); }
      o.place(); o.ready = true; o.fade = o.snap ? 0.99 : 0; o.go = 0; wake();
    } catch (e) { /* it stays a plain picture */ } o.busy = false;
  };
  const view = o => { const iw = o.pic.naturalWidth, ih = o.pic.naturalHeight, a = o.w / o.h, b = iw / ih, z = o.zoom, w = Math.min(1, a / b) / z, h = Math.min(1, b / a) / z; let x = o.cx === null ? (1 - w) * o.ox : clamp(o.cx - w / 2, 0, 1 - w), y = o.cy === null ? (1 - h) * o.oy : clamp(o.cy - h / 2, 0, 1 - h); return [x, y, w, h]; };
  const splash = (o, X, Y) => { if (!o.ready || !o.wet) return; const r = o.c.getBoundingClientRect(), f = o.win; o.rings.unshift([f[0] + (X - r.left) / r.width * f[2], f[1] + (Y - r.top) / r.height * f[3], 0, 1]); o.rings.length = Math.min(4, o.rings.length); dispatchEvent(new CustomEvent('cue', { detail: { n: 'drip' + (1 + Math.floor(Math.random() * 4)), vol: 0.35 } })); };
  const draw = (o, t, dt) => {
    const r = o.c.getBoundingClientRect(); if (r.bottom < -40 || r.top > innerHeight + 40) return false;
    o.t += dt; if (o.creep) o.zoom = [1, 1.12, 1.28, 1.5][o.creep.dataset.creep || 0]; if (o.step) o.step(o, dt); if (o.fade < 1) { o.fade = Math.min(1, o.fade + dt * 2.5); o.c.style.opacity = o.fade; } else o.go = Math.min(1, o.go + dt * 0.6);
    const go = o.go * o.go * (3 - 2 * o.go); // it starts exactly where the still picture was
    let f = view(o); f = [f[0] + Math.sin(o.t * 0.23) * 0.004 * go, f[1] + Math.sin(o.t * 0.31) * 0.003 * go, f[2], f[3]]; const tight = 1 - 0.015 * go; f[0] += f[2] * (1 - tight) / 2; f[1] += f[3] * (1 - tight) / 2; f[2] *= tight; f[3] *= tight; f[0] = clamp(f[0], 0, 1 - f[2]); f[1] = clamp(f[1], 0, 1 - f[3]); o.win = f;
    const mine = performance.now() - hand.at < 3500 && (o.room || performance.now() - o.over < 5000), e = 1 - Math.exp(-dt * 9), T = o.t;
    // nobody's holding it? then it wanders over them by itself
    const gx = mine ? f[0] + (hand.x - r.left) / r.width * f[2] : o.spot[0] + (Math.sin(T * 0.55) * 0.13 + Math.sin(T * 1.7) * 0.012) * f[2] * 1.2, gy = mine ? f[1] + (hand.y - r.top) / r.height * f[3] : o.spot[1] + Math.sin(T * 0.41 + 1) * 0.09 * f[3];
    o.lamp = o.lamp ? [o.lamp[0] + (gx - o.lamp[0]) * (mine ? e : e * 0.35), o.lamp[1] + (gy - o.lamp[1]) * (mine ? e : e * 0.35)] : [gx, gy];
    const lx = clamp(((o.lamp[0] - f[0]) / f[2] - 0.5) * 2, -1, 1), ly = clamp(((o.lamp[1] - f[1]) / f[3] - 0.5) * 2, -1, 1), sy = clamp((r.top + r.height / 2 - innerHeight / 2) / innerHeight, -1, 1);
    const tx = (head.g ? head.gx * 0.9 + lx * 0.4 : lx) + Math.sin(T * 0.37) * 0.22, ty = (head.g ? head.gy * 0.7 : ly * 0.5) + sy * 0.8, s = 1 - Math.exp(-dt * 3.5); o.tilt[0] += (tx - o.tilt[0]) * s; o.tilt[1] += (ty - o.tilt[1]) * s;
    for (const g of o.rings) g[2] += dt; while (o.rings.length && o.rings[o.rings.length - 1][2] > 5) o.rings.pop();
    const W = o.w, H = o.h; if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, W); cv.height = Math.max(cv.height, H); }
    gl.viewport(0, 0, W, H); const fg = o.figure || o.map, set = (i, im) => { const x = texture(im); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); }; set(0, o.pic); set(1, o.map); set(2, fg);
    const iw = o.pic.naturalWidth, ih = o.pic.naturalHeight; gl.uniform4f(U('win'), ...f); gl.uniform4f(U('fig'), o.fig.s, o.fig.x, o.fig.y, o.fig.a); gl.uniform3f(U('at'), o.chest[0], 1, 0); gl.uniform2f(U('lamp'), ...o.lamp); gl.uniform2f(U('tilt'), -o.tilt[0] * go, -o.tilt[1] * go); gl.uniform2f(U('px'), 1 / Math.min(iw, 1400), iw / ih / Math.min(iw, 1400)); gl.uniform2f(U('chest'), ...o.chest);
    for (const [n, x] of [['asp', iw / ih], ['amb', o.room && !o.keep ? 0.95 + (o.amb - 0.95) * go : o.amb], ['power', o.power * wires.v], ['beam', o.beam * go], ['reach', o.reach], ['t', T], ['lay', o.figure ? 1 : 0], ['hor', o.hor], ['seed', o.seed], ['k', o.k], ['live', o.live * go]]) gl.uniform1f(U(n), x);
    const flat = new Float32Array(16); o.rings.forEach((g, i) => flat.set(g, i * 4)); gl.uniform4fv(U('ring'), flat);
    gl.drawArrays(gl.TRIANGLES, 0, 3); o.ctx.drawImage(cv, 0, cv.height - H, W, H, 0, 0, W, H); if (!o.shown) { o.shown = true; o.img.classList.add('drawn'); o.img.dispatchEvent(new Event('alive')); }
    return true;
  };
  // a slow phone gets fewer dots, not a jerky light
  let raf = 0, last = 0, fine = 1, slow = 0;
  const frame = now => {
    raf = 0; const gap = now - last, dt = Math.min(0.05, gap / 1000 || 0.016); last = now; if (lost) return; wire(now / 1000, dt); let busy = false;
    for (const o of all) if (o.seen && o.ready && draw(o, now / 1000, dt)) busy = true;
    if (gap < 250) { slow = clamp(slow + (gap > 36 ? 1 : -1), 0, 50); if (slow === 50 && fine > 0.5) { fine *= 0.8; slow = 0; all.forEach(o => o.place()); } }
    if (busy) wake();
  };
  function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', wake); addEventListener('scroll', wake, { passive: true }); new ResizeObserver(() => { for (const o of all) if (o.shown) { o.c.style.top = o.img.offsetTop + 'px'; o.c.style.left = o.img.offsetLeft + 'px'; } }).observe(document.body);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => { lost = false; setup(); wake(); });

  const find = el => all.find(o => o.img === el || el.contains(o.img));
  for (const img of document.querySelectorAll('img[data-map]')) { const o = make(img); o.wet = 'wet' in img.dataset; }
  window.alive = { find, wake, wires, hand };
})();

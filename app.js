/* Stargaze — live sky overlay PWA (stargaze.observer)
 * Coordinates: everything is converted to ENU unit vectors (x = East, y = North, z = Up).
 * The camera is a basis {r (screen right), u (screen up), f (forward)} in ENU.
 * Projection is gnomonic (rectilinear), so great circles (constellation lines, horizon, grid meridians) are straight lines.
 */
(() => {
  'use strict';
  const A = window.Astronomy;
  const D = window.SKY_DATA;
  const X = window.SKY_EXTRA;
  const INS = window.SKY_INSIGHTS;
  const DEG = Math.PI / 180;
  const SG = window.SG = { onSky: [], drawBack: [], drawFront: [], onFrame: [], cards: {}, cardExtras: [], explore: [], onReady: [], cardTargets: [] };

  // ---------- state ----------
  const LAYERS = [
    ['lines', 'Constellation lines', true],
    ['art', 'Constellation art', false],
    ['labels', 'Names', true],
    ['dso', 'Deep sky objects', true],
    ['azgrid', 'Alt/Az grid', false],
    ['eqgrid', 'Equatorial grid + ecliptic', false],
    ['milkyway', 'Milky Way', true],
    ['meteors', 'Meteor showers', true],
    ['sats', 'Space stations', true],
    ['probes', 'Spacecraft, comets & asteroids', true],
    ['satsall', 'Satellites (brightest)', false],
    ['starlink', 'Starlink only', false],
    ['planes', 'Planes overhead', false],
    ['exo', 'Stars with planets', false],
    ['msgs', 'Messages to the stars', false],
  ];
  const state = {
    lat: 39.7392, lon: -104.9903, locLabel: 'Denver (default)', locReal: false,
    timeOffsetMin: 0, baseTime: null, event: null, home: null, placeTz: null, placePicked: false,
    mode: 'drag',            // 'sensors' | 'drag'
    camera: false, night: false,
    layers: Object.fromEntries(LAYERS.map(l => [l[0], l[2]])),
    fov: 70,                 // vertical field of view, degrees
    yaw: 180, pitch: 35,     // drag mode: azimuth / altitude of view centre
    calib: 0,                // user yaw correction in sensor mode (deg)
    selected: null, target: null,
  };
  const STORE = 'stargaze';
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || '{}');
    if (typeof s.calib === 'number') state.calib = s.calib;
    if (s.night) state.night = true;
    if (s.layers) Object.assign(state.layers, s.layers);
  } catch (e) {}
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ calib: state.calib, night: state.night, layers: state.layers })); } catch (e) {} };

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
  const rotZ = (v, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return [c*v[0] - s*v[1], s*v[0] + c*v[1], v[2]]; };
  const azAltToEnu = (az, alt) => [Math.cos(alt*DEG)*Math.sin(az*DEG), Math.cos(alt*DEG)*Math.cos(az*DEG), Math.sin(alt*DEG)];
  const enuToAzAlt = (v) => ({ az: (Math.atan2(v[0], v[1]) / DEG + 360) % 360, alt: Math.asin(Math.max(-1, Math.min(1, v[2]))) / DEG });
  const radecToEqj = (raDeg, decDeg) => [Math.cos(decDeg*DEG)*Math.cos(raDeg*DEG), Math.cos(decDeg*DEG)*Math.sin(raDeg*DEG), Math.sin(decDeg*DEG)];
  const compass = (az) => ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(az / 22.5) % 16];
  const now = () => new Date((state.baseTime ?? Date.now()) + state.timeOffsetMin * 60000);
  const pad = (n) => String(n).padStart(2, '0');
  let toastT; const toast = (msg, ms = 2200) => { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); };

  function bvToColor(bv) {
    const t = Math.max(-0.4, Math.min(2.0, bv));
    let r, g, b;
    if (t < 0)        { r = 0.75 + 0.25*(t+0.4)/0.4; g = 0.82 + 0.13*(t+0.4)/0.4; b = 1; }
    else if (t < 0.4) { r = 1; g = 0.95 + 0.03*(0.4-t)/0.4; b = 1 - 0.25*t/0.4; }
    else if (t < 1.0) { r = 1; g = 0.95 - 0.2*(t-0.4)/0.6; b = 0.75 - 0.35*(t-0.4)/0.6; }
    else              { r = 1; g = 0.75 - 0.25*Math.min(1,(t-1.0)/0.8); b = 0.4 - 0.2*Math.min(1,(t-1.0)/0.8); }
    return `rgb(${Math.round(r*255)},${Math.round(g*255)},${Math.round(b*255)})`;
  }
  function colorWord(bv) {
    if (bv < 0) return 'hot blue-white';
    if (bv < 0.3) return 'white';
    if (bv < 0.6) return 'yellow-white';
    if (bv < 0.85) return 'yellow, like the Sun';
    if (bv < 1.4) return 'orange';
    return 'red';
  }
  const GREEK = { 'α':'Alpha','β':'Beta','γ':'Gamma','δ':'Delta','ε':'Epsilon','ζ':'Zeta','η':'Eta','θ':'Theta','ι':'Iota','κ':'Kappa','λ':'Lambda','μ':'Mu','ν':'Nu','ξ':'Xi','ο':'Omicron','π':'Pi','ρ':'Rho','σ':'Sigma','τ':'Tau','υ':'Upsilon','φ':'Phi','χ':'Chi','ψ':'Psi','ω':'Omega' };
  const SUP = { '¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9' };

  // ---------- catalog prep ----------
  const conName = {}, conById = {};
  D.cons.forEach(c => { conName[c.id] = c.name; conById[c.id] = c; });
  const stars = D.stars.map(s => {
    const [ra, dec, mag, bv, name, desig] = s;
    const con = desig ? desig.split(' ').pop() : '';
    return { kind: 'star', ra, dec, mag, bv, name, desig, con, eqj: radecToEqj(ra, dec), enu: [0,0,0], color: bvToColor(bv) };
  });
  const lines = [];
  D.cons.forEach(c => c.lines.forEach(seg => { for (let i = 0; i < seg.length - 1; i++) lines.push({ con: c.id, a: radecToEqj(seg[i][0], seg[i][1]), b: radecToEqj(seg[i+1][0], seg[i+1][1]), ea: [0,0,0], eb: [0,0,0] }); }));
  const conLabels = D.cons.map(c => ({ kind: 'con', id: c.id, name: c.name, en: X.en[c.id] || '', rank: c.rank, eqj: radecToEqj(c.ra, c.dec), enu: [0,0,0] }));
  const PLANETS = ['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'];
  const planets = PLANETS.map(n => ({ kind: 'planet', name: n, enu: [0,0,1], alt: 0, az: 0, mag: 0 }));
  const PRAD = { Sun: 696000, Moon: 1737.4, Mercury: 2439.7, Venus: 6051.8, Mars: 3389.5, Jupiter: 71492, Saturn: 60268, Uranus: 25559, Neptune: 24764 }; // km
  const PCOL = { Sun: '#ffe9a8', Moon: '#f2f0e6', Mercury: '#d8cfc0', Venus: '#fff6dc', Mars: '#ff9a6b', Jupiter: '#f3dcb4', Saturn: '#efd9a0', Uranus: '#bfe9ef', Neptune: '#9db8ff' };
  const DSO_TYPE = { s: 'Spiral galaxy', sd: 'Galaxy', e: 'Elliptical galaxy', i: 'Irregular galaxy', gc: 'Globular cluster', oc: 'Open cluster', en: 'Emission nebula', rn: 'Reflection nebula', sfr: 'Star-forming nebula', pn: 'Planetary nebula', snr: 'Supernova remnant', pos: 'Star field' };
  const dsos = X.dsos.map(d => ({ kind: 'dso', ...d, eqj: radecToEqj(d.ra, d.dec), enu: [0,0,0] }));
  let marks = []; // temporary markers for history events (e.g. faded supernovae)
  const art = Object.entries(X.art).map(([id, a]) => ({ id, src: a.f, anchors: a.a.map(([ra, dec, px, py]) => ({ eqj: radecToEqj(ra, dec), enu: [0,0,0], px, py })), img: null, ready: false }));

  // grids
  const azGrid = [];
  for (let alt = 15; alt <= 75; alt += 15) { const pl = []; for (let az = 0; az <= 360; az += 4) pl.push(azAltToEnu(az, alt)); azGrid.push({ pts: pl, alt }); }
  for (let az = 0; az < 360; az += 15) { const pl = []; for (let alt = 0; alt <= 90; alt += 5) pl.push(azAltToEnu(az, alt)); azGrid.push({ pts: pl, az }); }
  const eqGrid = [];
  const eqLine = (pts, meta) => eqGrid.push({ ...meta, eqj: pts, enu: pts.map(() => [0,0,0]) });
  for (let dec = -75; dec <= 75; dec += 15) { const pl = []; for (let ra = 0; ra <= 360; ra += 4) pl.push(radecToEqj(ra, dec)); eqLine(pl, { dec }); }
  for (let ra = 0; ra < 360; ra += 15) { const pl = []; for (let dec = -88; dec <= 88; dec += 4) pl.push(radecToEqj(ra, dec)); eqLine(pl, { ra }); }
  { const eps = 23.4393 * DEG, pl = []; for (let l = 0; l <= 360; l += 4) pl.push([Math.cos(l*DEG), Math.sin(l*DEG)*Math.cos(eps), Math.sin(l*DEG)*Math.sin(eps)]); eqLine(pl, { ecliptic: true }); }

  // ---------- sky update (positions), ~1 Hz ----------
  let eclipse = 0;
  let sunAlt = -30, lastSkyUpdate = 0, moonInfo = null, lstHours = 0;
  function updateSky() {
    const date = now();
    const time = A.MakeTime(date);
    const obs = new A.Observer(state.lat, state.lon, 0);
    const rot = A.Rotation_EQJ_HOR(time, obs).rot;
    SG.enuToEqj = (e) => { const h = [e[1], -e[0], e[2]]; return [0, 1, 2].map(j => rot[j][0] * h[0] + rot[j][1] * h[1] + rot[j][2] * h[2]); };
    // HOR: x=north, y=west, z=up  ->  ENU: (-y, x, z)
    const toEnu = (v, out) => {
      const hx = rot[0][0]*v[0] + rot[1][0]*v[1] + rot[2][0]*v[2];
      const hy = rot[0][1]*v[0] + rot[1][1]*v[1] + rot[2][1]*v[2];
      const hz = rot[0][2]*v[0] + rot[1][2]*v[1] + rot[2][2]*v[2];
      out[0] = -hy; out[1] = hx; out[2] = hz; return out;
    };
    for (const s of stars) toEnu(s.eqj, s.enu);
    for (const l of lines) { toEnu(l.a, l.ea); toEnu(l.b, l.eb); }
    for (const c of conLabels) toEnu(c.eqj, c.enu);
    for (const d of dsos) toEnu(d.eqj, d.enu);
    for (const m of marks) toEnu(m.eqj, m.enu);
    for (const a of art) for (const an of a.anchors) toEnu(an.eqj, an.enu);
    for (const g of eqGrid) g.eqj.forEach((v, i) => toEnu(v, g.enu[i]));
    for (const p of planets) {
      const body = A.Body[p.name];
      const eq = A.Equator(body, time, obs, true, true);
      const hor = A.Horizon(time, obs, eq.ra, eq.dec, 'normal');
      p.alt = hor.altitude; p.az = hor.azimuth; p.enu = azAltToEnu(hor.azimuth, hor.altitude);
      p.distAu = eq.dist;
      try { p.mag = A.Illumination(body, time).mag; } catch (e) { p.mag = p.name === 'Sun' ? -26.7 : 0; }
    }
    sunAlt = state.forceNight ? Math.min(planets[0].alt, -20) : planets[0].alt;
    { const sp = Math.acos(Math.max(-1, Math.min(1, dot(planets[0].enu, planets[1].enu)))) / DEG; eclipse = sunAlt > -2 ? Math.max(0, Math.min(1, (0.56 - sp) / 0.5)) : 0; }
    moonInfo = { phaseAng: A.MoonPhase(time), frac: A.Illumination(A.Body.Moon, time).phase_fraction };
    lstHours = ((A.SiderealTime(time) + state.lon / 15) % 24 + 24) % 24;
    for (const f of SG.onSky) { try { f(toEnu, time, obs, date); } catch (e) { console.error(e); } }
    lastSkyUpdate = performance.now();
  }
  function moonPhaseName(a) {
    if (a < 10 || a >= 350) return 'New Moon';
    if (a < 80) return 'Waxing crescent';
    if (a < 100) return 'First quarter';
    if (a < 170) return 'Waxing gibbous';
    if (a < 190) return 'Full Moon';
    if (a < 260) return 'Waning gibbous';
    if (a < 280) return 'Last quarter';
    return 'Waning crescent';
  }

  // ---------- orientation ----------
  let cam = { r: [1,0,0], u: [0,0,1], f: [0,1,0] };
  let target = null, headingCorr = null, haveAbsolute = false, sensorEvents = 0;
  let anim = null; // drag-mode fly-to animation

  function basisFromEuler(alpha, beta, gamma) {
    // W3C: R = Rz(alpha) * Rx(beta) * Ry(gamma); device axes in earth frame are R's columns.
    const a = alpha*DEG, b = beta*DEG, g = gamma*DEG;
    const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
    return {
      x: [cA*cG - sA*sB*sG, sA*cG + cA*sB*sG, -cB*sG],
      y: [-sA*cB, cA*cB, sB],
      z: [cA*sG + sA*sB*cG, sA*sG - cA*sB*cG, cB*cG],
    };
  }
  function onOrientation(e, isAbsoluteEvent) {
    if (e.alpha == null || e.beta == null || e.gamma == null) return;
    if (haveAbsolute && !isAbsoluteEvent) return;
    sensorEvents++;
    const B = basisFromEuler(e.alpha, e.beta, e.gamma);
    let f = [-B.z[0], -B.z[1], -B.z[2]], u = B.y;
    if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) {
      // iOS: alpha is relative. Anchor it slowly to the compass, keeping the gyro's smoothness.
      const ref = Math.hypot(f[0], f[1]) > Math.hypot(u[0], u[1]) * 0.6 ? f : u;
      const corr = e.webkitCompassHeading * DEG - Math.atan2(ref[0], ref[1]);
      if (headingCorr === null) headingCorr = corr;
      else headingCorr += Math.atan2(Math.sin(corr - headingCorr), Math.cos(corr - headingCorr)) * 0.03;
    }
    const ang = -((headingCorr || 0) + state.calib * DEG);
    f = rotZ(f, ang); u = rotZ(u, ang);
    const so = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (window.orientation || 0);
    if (so) {
      const r = cross(f, u), t = so * DEG;
      // landscape: angle 90 = phone turned counter-clockwise, so the device's right edge (+x = r) is now 'up' on screen
      u = [Math.sin(t)*r[0] + Math.cos(t)*u[0], Math.sin(t)*r[1] + Math.cos(t)*u[1], Math.sin(t)*r[2] + Math.cos(t)*u[2]];
    }
    target = { f, u };
  }
  function startSensors() {
    return new Promise((resolve) => {
      const go = () => {
        if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute', (e) => { haveAbsolute = true; onOrientation(e, true); });
        window.addEventListener('deviceorientation', (e) => { if (e.absolute === true && !('ondeviceorientationabsolute' in window)) haveAbsolute = true; onOrientation(e, e.absolute === true); });
        resolve(true);
      };
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission().then(r => r === 'granted' ? go() : resolve(false)).catch(() => resolve(false));
      } else if (typeof DeviceOrientationEvent !== 'undefined') go();
      else resolve(false);
    });
  }
  function dragBasis() {
    const f = azAltToEnu(state.yaw, state.pitch);
    const r = norm([Math.cos(state.yaw*DEG), -Math.sin(state.yaw*DEG), 0]);
    return { r, u: cross(r, f), f };
  }
  function updateCamera() {
    if (anim) {
      const t = Math.min(1, (performance.now() - anim.t0) / 900), e = t < 0.5 ? 2*t*t : 1 - (-2*t + 2)**2 / 2;
      const dy = ((anim.yaw - anim.y0 + 540) % 360) - 180;
      state.yaw = (anim.y0 + dy * e + 360) % 360; state.pitch = anim.p0 + (anim.pitch - anim.p0) * e;
      if (t >= 1) anim = null;
    }
    if (state.mode === 'drag' || !target) { cam = dragBasis(); return; }
    const k = 0.25;
    const f = norm([cam.f[0] + (target.f[0]-cam.f[0])*k, cam.f[1] + (target.f[1]-cam.f[1])*k, cam.f[2] + (target.f[2]-cam.f[2])*k]);
    let u = [cam.u[0] + (target.u[0]-cam.u[0])*k, cam.u[1] + (target.u[1]-cam.u[1])*k, cam.u[2] + (target.u[2]-cam.u[2])*k];
    const r = norm(cross(f, u)); u = cross(r, f);
    cam = { r, u, f };
  }
  function flyTo(v) {
    const { az, alt } = enuToAzAlt(v);
    // aim a little below the object so it sits in the upper part of the screen, clear of the info card
    anim = { t0: performance.now(), y0: state.yaw, p0: state.pitch, yaw: az, pitch: Math.max(-89, Math.min(89, alt - state.fov * 0.2)) };
  }

  // ---------- rendering ----------
  const cv = $('sky'); const ctx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1, F = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  const NEAR = 0.02;
  const toCam = (v) => [dot(v, cam.r), dot(v, cam.u), dot(v, cam.f)];
  const proj = (c) => [W/2 + F*c[0]/c[2], H/2 - F*c[1]/c[2]];
  function project(v) { const c = toCam(v); if (c[2] < NEAR) return null; const p = proj(c); return (p[0] < -200 || p[0] > W+200 || p[1] < -200 || p[1] > H+200) ? null : p; }
  function segment(a, b) {
    let ca = toCam(a), cb = toCam(b);
    if (ca[2] < NEAR && cb[2] < NEAR) return null;
    if (ca[2] < NEAR || cb[2] < NEAR) {
      const t = (NEAR - ca[2]) / (cb[2] - ca[2]);
      const m = [ca[0] + (cb[0]-ca[0])*t, ca[1] + (cb[1]-ca[1])*t, NEAR];
      if (ca[2] < NEAR) ca = m; else cb = m;
    }
    return [proj(ca), proj(cb)];
  }
  function polyline(pts) { for (let i = 0; i < pts.length - 1; i++) { const s = segment(pts[i], pts[i+1]); if (s) { ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); } } }
  const onScreen = (p, m = 0) => !!p && p[0] >= -m && p[0] <= W + m && p[1] >= -m && p[1] <= H + m;

  const pink = () => !!(state.event && state.event.theme === 'pink');
  function skyBackground() {
    if (state.camera) { ctx.clearRect(0, 0, W, H); if (pink()) { ctx.fillStyle = 'rgba(255, 90, 170, 0.12)'; ctx.fillRect(0, 0, W, H); } return; }
    if (pink()) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1c0820'); g.addColorStop(0.6, '#3a1036'); g.addColorStop(1, '#6a1f52');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); return;
    }
    const t = Math.max(0, Math.min(1, (sunAlt + 18) / 24)) * (1 - 0.93 * eclipse ** 3);
    const lerp = (a, b) => Math.round(a + (b - a) * t);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgb(${lerp(5,40)},${lerp(7,90)},${lerp(13,170)})`);
    g.addColorStop(1, `rgb(${lerp(12,120)},${lerp(16,160)},${lerp(34,215)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function drawArt() {
    if (!state.layers.art) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const a of art) {
      const pts = a.anchors.map(an => project(an.enu));
      if (pts.some(p => !p)) continue;
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      if (Math.max(...xs) < -W*0.6 || Math.min(...xs) > W*1.6 || Math.max(...ys) < -H*0.6 || Math.min(...ys) > H*1.6) continue;
      if (!a.img) { a.img = new Image(); a.img.onload = () => { a.ready = true; }; a.img.src = a.src; }
      if (!a.ready) continue;
      // affine map: image px -> screen px, solved from the three anchor-star pairs
      const [p0, p1, p2] = a.anchors, [s0, s1, s2] = pts;
      const det = (p1.px - p0.px) * (p2.py - p0.py) - (p2.px - p0.px) * (p1.py - p0.py);
      if (Math.abs(det) < 1e-6) continue;
      const ux = ((s1[0]-s0[0])*(p2.py-p0.py) - (s2[0]-s0[0])*(p1.py-p0.py)) / det;
      const vx = ((s2[0]-s0[0])*(p1.px-p0.px) - (s1[0]-s0[0])*(p2.px-p0.px)) / det;
      const uy = ((s1[1]-s0[1])*(p2.py-p0.py) - (s2[1]-s0[1])*(p1.py-p0.py)) / det;
      const vy = ((s2[1]-s0[1])*(p1.px-p0.px) - (s1[1]-s0[1])*(p2.px-p0.px)) / det;
      const ex = s0[0] - ux*p0.px - vx*p0.py, ey = s0[1] - uy*p0.px - vy*p0.py;
      if (Math.sqrt(Math.abs(ux*vy - uy*vx)) > 40) continue;
      const sel = state.selected && (state.selected.id === a.id || state.selected.con === a.id);
      ctx.globalAlpha = sel ? 0.55 : 0.32;
      ctx.setTransform(DPR*ux, DPR*uy, DPR*vx, DPR*vy, DPR*ex, DPR*ey);
      ctx.drawImage(a.img, 0, 0);
    }
    ctx.restore(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function drawGrids() {
    ctx.lineWidth = 1;
    if (state.layers.azgrid) {
      ctx.strokeStyle = 'rgba(120, 220, 160, 0.22)'; ctx.beginPath(); azGrid.forEach(g => polyline(g.pts)); ctx.stroke();
      ctx.font = '11px -apple-system, system-ui, sans-serif'; ctx.fillStyle = 'rgba(140, 230, 170, 0.75)'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      const vaz = enuToAzAlt(cam.f).az;
      for (const g of azGrid) if (g.alt !== undefined) { const p = project(azAltToEnu(vaz + 4, g.alt)); if (onScreen(p)) ctx.fillText(g.alt + '°', p[0] + 3, p[1] - 2); }
      for (let az = 0; az < 360; az += 30) { if (az % 90 === 0) continue; const p = project(azAltToEnu(az, 4)); if (onScreen(p)) ctx.fillText(az + '°', p[0] + 3, p[1]); }
    }
    if (state.layers.eqgrid) {
      ctx.strokeStyle = 'rgba(150, 140, 255, 0.24)'; ctx.beginPath();
      eqGrid.forEach(g => { if (!g.ecliptic && g.dec !== 0) polyline(g.enu); }); ctx.stroke();
      ctx.strokeStyle = 'rgba(170, 160, 255, 0.5)'; ctx.beginPath(); eqGrid.forEach(g => { if (g.dec === 0) polyline(g.enu); }); ctx.stroke();
      ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(255, 200, 90, 0.5)'; ctx.beginPath(); eqGrid.forEach(g => { if (g.ecliptic) polyline(g.enu); }); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = '11px -apple-system, system-ui, sans-serif'; ctx.fillStyle = 'rgba(185, 175, 255, 0.85)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const g of eqGrid) if (g.ra !== undefined) { const p = project(g.enu[22]); if (onScreen(p)) ctx.fillText((g.ra / 15) + 'h', p[0], p[1] - 8); }
      let best = null, bd = -2; for (const g of eqGrid) if (g.ra !== undefined) { const d = dot(g.enu[22], cam.f); if (d > bd) { bd = d; best = g; } }
      if (best) for (let dec = -75; dec <= 75; dec += 15) { if (!dec) continue; const p = project(best.enu[Math.round((dec + 88) / 4)]); if (onScreen(p)) ctx.fillText((dec > 0 ? '+' : '') + dec + '°', p[0] + 18, p[1]); }
      const e = eqGrid.find(g => g.ecliptic);
      let ep = null; for (const v of e.enu) { const p = project(v); if (p && p[0] > 60 && p[0] < W - 60 && p[1] > 80 && p[1] < H - 120) { ep = p; break; } }
      if (ep) { ctx.fillStyle = 'rgba(255, 200, 90, 0.85)'; ctx.fillText('ecliptic', ep[0], ep[1] - 9); }
    }
  }

  function drawGround() {
    const U = [0, 0, 1]; const Ur = dot(U, cam.r), Uu = dot(U, cam.u), Uf = dot(U, cam.f);
    const val = (px, py) => (px - W/2) * Ur + (H/2 - py) * Uu + F * Uf;
    const corners = [[0,0],[W,0],[W,H],[0,H]], poly = [];
    for (let i = 0; i < 4; i++) {
      const p = corners[i], q = corners[(i+1)%4], vp = val(p[0], p[1]), vq = val(q[0], q[1]);
      if (vp < 0) poly.push(p);
      if ((vp < 0) !== (vq < 0)) { const t = vp / (vp - vq); poly.push([p[0] + (q[0]-p[0])*t, p[1] + (q[1]-p[1])*t]); }
    }
    if (poly.length >= 3) {
      ctx.beginPath(); poly.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
      // see-through ground: everything below the horizon stays visible, just tinted
      ctx.fillStyle = state.camera ? 'rgba(20, 40, 25, 0.25)' : pink() ? 'rgba(60, 16, 48, 0.5)' : 'rgba(20, 42, 30, 0.5)'; ctx.fill();
    }
  }
  function drawHorizon() {
    const pts = []; for (let az = 0; az <= 360; az += 5) pts.push(azAltToEnu(az, 0));
    ctx.strokeStyle = 'rgba(120, 200, 150, 0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); polyline(pts); ctx.stroke();
    ctx.font = '600 14px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    [['N',0],['NE',45],['E',90],['SE',135],['S',180],['SW',225],['W',270],['NW',315]].forEach(([l, az]) => {
      const p = project(azAltToEnu(az, 0)); if (!p) return;
      ctx.fillStyle = l.length === 1 ? 'rgba(140, 230, 170, 0.95)' : 'rgba(140, 230, 170, 0.55)';
      ctx.fillText(l, p[0], p[1] + 14);
    });
  }

  function drawLines() {
    if (!state.layers.lines) return;
    const sel = state.selected && (state.selected.kind === 'con' ? state.selected.id : state.selected.con);
    ctx.lineWidth = 1; ctx.strokeStyle = pink() ? 'rgba(255, 150, 205, 0.5)' : 'rgba(130, 170, 255, 0.38)'; ctx.beginPath();
    const hi = [];
    for (const l of lines) { const s = segment(l.ea, l.eb); if (!s) continue; if (l.con === sel) { hi.push(s); continue; } ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); }
    ctx.stroke();
    if (hi.length) { ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255, 207, 110, 0.85)'; ctx.beginPath(); hi.forEach(s => { ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); }); ctx.stroke(); }
  }

  let visible = [];
  function drawStars() {
    const zoomBoost = Math.min(2.5, Math.max(0, (70 - state.fov) / 40) + Math.max(0, Math.log10(20 / Math.max(state.fov, 0.05))));
    const limit = (state.camera ? 4.8 : 6.0) + zoomBoost;
    const sizeK = Math.max(0.8, Math.min(1.8, 70 / state.fov));
    const dayDim = Math.max(0, Math.min(1, (sunAlt + 2) / 8)) * (1 - 0.9 * eclipse ** 3);
    for (const s of stars) {
      if (s.mag > limit) break;
      const p = project(s.enu); if (!p || p[0] < -5 || p[0] > W + 5 || p[1] < -5 || p[1] > H + 5) continue;
      const r = Math.max(0.7, Math.pow(6.8 - s.mag, 1.35) * 0.42) * sizeK;
      ctx.globalAlpha = Math.max(0.35, Math.min(1, (limit + 1.2 - s.mag) / 3)) * (s.enu[2] < 0 ? 0.6 : 1) * (1 - dayDim * 0.9);
      ctx.fillStyle = s.color;
      if (s.mag < 1.5) { ctx.shadowColor = s.color; ctx.shadowBlur = 8; }
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      if (s.mag < 4.5 || s.name) visible.push({ obj: s, x: p[0], y: p[1] });
    }
    ctx.globalAlpha = 1;
  }

  function drawDsos() {
    if (!state.layers.dso) return;
    const limit = state.fov > 90 ? 6 : state.fov > 60 ? 8 : 99;
    ctx.lineWidth = 1.2; ctx.font = '11px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const d of dsos) {
      if (d.mag > limit && d !== state.target) continue;
      const p = project(d.enu); if (!onScreen(p, 10)) continue;
      const [x, y] = p, t = d.type;
      ctx.globalAlpha = d.enu[2] < 0 ? 0.6 : 0.85;
      ctx.beginPath();
      if (t === 's' || t === 'e' || t === 'i' || t === 'sd') { ctx.strokeStyle = '#ff9f8a'; ctx.ellipse(x, y, 8, 4, -0.5, 0, Math.PI * 2); }
      else if (t === 'gc') { ctx.strokeStyle = '#ffd98a'; ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6); }
      else if (t === 'oc') { ctx.strokeStyle = '#ffe9a8'; ctx.setLineDash([2, 2]); ctx.arc(x, y, 7, 0, Math.PI * 2); }
      else if (t === 'pn') { ctx.strokeStyle = '#8ff0d0'; ctx.arc(x, y, 4, 0, Math.PI * 2); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.moveTo(x + Math.cos(a)*4, y + Math.sin(a)*4); ctx.lineTo(x + Math.cos(a)*8, y + Math.sin(a)*8); } }
      else if (t === 'pos') { ctx.strokeStyle = '#d9c8ff'; ctx.moveTo(x - 9, y); ctx.lineTo(x - 3, y); ctx.moveTo(x + 3, y); ctx.lineTo(x + 9, y); ctx.moveTo(x, y - 9); ctx.lineTo(x, y - 3); ctx.moveTo(x, y + 3); ctx.lineTo(x, y + 9); }
      else { ctx.strokeStyle = '#8fe3aa'; ctx.rect(x - 6, y - 6, 12, 12); }
      ctx.stroke(); ctx.setLineDash([]);
      if (state.layers.labels && (d.name || state.fov < 50) && !marks.some(m => dot(m.eqj, d.eqj) > 0.9995)) { ctx.fillStyle = 'rgba(255, 215, 190, 0.8)'; ctx.fillText(d.name || d.id, x + 11, y); }
      ctx.globalAlpha = 1;
      visible.push({ obj: d, x, y });
    }
  }

  function drawMarks() {
    for (const m of marks) {
      const p = project(m.enu); if (!p) continue;
      const [x, y] = p, t = performance.now() / 600;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 22);
      g.addColorStop(0, 'rgba(255,250,230,1)'); g.addColorStop(0.25, 'rgba(255,220,150,0.7)'); g.addColorStop(1, 'rgba(255,180,90,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,235,190,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4 + t * 0.1; const L = k % 2 ? 16 : 26; ctx.moveTo(x - Math.cos(a) * L, y - Math.sin(a) * L); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); }
      ctx.stroke();
      ctx.font = '600 12px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe3a8'; ctx.fillText(m.name, x + 24, y);
      visible.push({ obj: m, x, y, pri: 1 });
    }
  }
  const sparkles = Array.from({ length: 28 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 6.28, s: 0.5 + Math.random() }));
  function drawSparkles() {
    const t = performance.now() / 900;
    ctx.save(); ctx.fillStyle = '#ffc4e4';
    for (const k of sparkles) {
      const a = (Math.sin(t * k.s + k.p) + 1) / 2; if (a < 0.4) continue;
      const x = k.x * W, y = k.y * H * 0.8, r = 2 + 3 * a;
      ctx.globalAlpha = a * 0.7; ctx.beginPath();
      ctx.moveTo(x, y - r * 2); ctx.quadraticCurveTo(x, y, x + r * 2, y); ctx.quadraticCurveTo(x, y, x, y + r * 2); ctx.quadraticCurveTo(x, y, x - r * 2, y); ctx.quadraticCurveTo(x, y, x, y - r * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  function drawCorona() {
    if (eclipse < 0.85) return;
    const p = project(planets[0].enu); if (!p) return;
    const r = Math.max(6, 0.53 * DEG * F / 2), a = (eclipse - 0.85) / 0.15;
    const g = ctx.createRadialGradient(p[0], p[1], r * 0.9, p[0], p[1], r * 3.2);
    g.addColorStop(0, `rgba(255,255,245,${0.9 * a})`); g.addColorStop(0.35, `rgba(220,230,255,${0.35 * a})`); g.addColorStop(1, 'rgba(200,210,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r * 3.2, 0, Math.PI * 2); ctx.fill();
  }

  function drawPlanets() {
    const placed = [];
    for (const p of planets) {
      const pt = project(p.enu); if (!pt) continue;
      const big = p.name === 'Sun' || p.name === 'Moon';
      const trueR = p.distAu ? Math.atan((PRAD[p.name] || 0) / (p.distAu * 149597870.7)) * F : 0; // real angular radius in px
      const rr = big ? Math.max(6, trueR) : Math.max(2.5, 4.5 - p.mag * 0.6, trueR);
      ctx.globalAlpha = p.alt < 0 ? 0.65 : 1;
      if (SG.drawPlanetDetail && trueR > 7 && SG.drawPlanetDetail(ctx, p, pt[0], pt[1], trueR)) { /* drawn by zoom.js */ }
      else if (p.name === 'Moon' && moonInfo) drawMoon(pt[0], pt[1], rr);
      else { ctx.fillStyle = PCOL[p.name]; ctx.shadowColor = PCOL[p.name]; ctx.shadowBlur = big ? 24 : 10; ctx.beginPath(); ctx.arc(pt[0], pt[1], rr, 0, Math.PI*2); ctx.fill(); ctx.shadowBlur = 0; }
      ctx.font = '600 12px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      let ly = pt[1]; while (placed.some(q => Math.abs(q[0] - pt[0]) < 70 && Math.abs(q[1] - ly) < 14)) ly += 15;
      placed.push([pt[0], ly]);
      ctx.fillStyle = PCOL[p.name]; ctx.fillText(p.name, pt[0] + rr + 6, ly);
      ctx.globalAlpha = 1;
      visible.push({ obj: p, x: pt[0], y: pt[1], pri: 1 });
    }
  }
  function drawMoon(x, y, r) {
    ctx.save();
    ctx.fillStyle = '#2a2a2e'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
    const k = Math.cos(moonInfo.phaseAng * DEG), side = moonInfo.phaseAng < 180 ? 1 : -1;
    const mc = SG.moonTint ? `rgb(${Math.round(242 - 70 * SG.moonTint)},${Math.round(240 - 150 * SG.moonTint)},${Math.round(230 - 170 * SG.moonTint)})` : '#f2f0e6';
    ctx.fillStyle = mc; ctx.shadowColor = mc; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI/2, Math.PI/2, side < 0);
    ctx.ellipse(x, y, Math.abs(k) * r, r, 0, Math.PI/2, -Math.PI/2, (k > 0) === (side > 0));
    ctx.fill(); ctx.restore();
  }

  function drawLabels() {
    ctx.textBaseline = 'middle';
    if (state.layers.labels) {
      ctx.font = '12px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left';
      const nameLimit = state.fov < 40 ? 3.5 : state.fov < 60 ? 2.4 : 1.8;
      for (const v of visible) { const s = v.obj; if (s.kind !== 'star' || !s.name || s.mag > nameLimit) continue; ctx.fillStyle = s.enu[2] < 0 ? 'rgba(210, 220, 240, 0.55)' : 'rgba(230, 236, 250, 0.8)'; ctx.fillText(s.name, v.x + 6, v.y - 7); }
    }
    if (state.layers.lines || state.layers.art || state.layers.labels) {
      ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center';
      for (const c of conLabels) {
        if (state.fov > 80 && c.rank > 1) continue;
        if (state.fov > 50 && c.rank > 2) continue;
        const p = project(c.enu); if (!onScreen(p)) continue;
        const below = c.enu[2] < -0.03;
        ctx.fillStyle = pink() ? `rgba(255, 175, 215, ${below ? 0.5 : 0.8})` : `rgba(150, 180, 255, ${below ? 0.45 : 0.7})`; ctx.fillText(c.name.toUpperCase(), p[0], p[1]);
        visible.push({ obj: c, x: p[0], y: p[1], label: true });
      }
    }
  }

  function drawSelection() {
    const s = state.selected; if (!s || s.kind === 'con') return;
    const p = project(s.enu); if (!p) return;
    ctx.strokeStyle = 'rgba(255, 207, 110, 0.95)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p[0], p[1], 14, 0, Math.PI*2); ctx.stroke();
  }

  function drawTarget() {
    const t = state.target; if (!t) return;
    const c = toCam(t.enu), margin = 40;
    const p = c[2] > NEAR ? proj(c) : null;
    const tc = pink() ? '#ff8fcb' : '#ffcf6e'; ctx.strokeStyle = tc; ctx.fillStyle = tc; ctx.lineWidth = 2;
    if (p && p[0] > margin && p[0] < W - margin && p[1] > margin + 40 && p[1] < H - margin - 80) {
      const pulse = 18 + 5 * Math.sin(performance.now() / 250);
      ctx.beginPath(); ctx.arc(p[0], p[1], pulse, 0, Math.PI*2); ctx.stroke();
      return;
    }
    // off screen: an arrow on the screen edge pointing the way to turn
    let dx = c[0], dy = -c[1]; if (Math.hypot(dx, dy) < 1e-6) { dx = 1; dy = 0; }
    const L = Math.hypot(dx, dy); dx /= L; dy /= L;
    const hw = W/2 - margin, hh = H/2 - margin - 60;
    const s = Math.min(Math.abs(hw / (dx || 1e-9)), Math.abs(hh / (dy || 1e-9)));
    const x = W/2 + dx * s, y = H/2 + dy * s;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx));
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -11); ctx.lineTo(-3, 0); ctx.lineTo(-8, 11); ctx.closePath();
    ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fill(); ctx.restore();
    const deg = Math.round(Math.acos(Math.max(-1, Math.min(1, c[2]))) / DEG);
    ctx.font = '600 12px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${displayName(t)} · ${deg}°`, Math.max(60, Math.min(W - 60, x - dx * 40)), Math.max(70, Math.min(H - 100, y - dy * 30)));
  }

  function drawReticle() {
    if (state.clean) { $('readout').textContent = ''; return; }
    const cx = W/2, cy = H/2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI*2);
    ctx.moveTo(cx - 28, cy); ctx.lineTo(cx - 22, cy); ctx.moveTo(cx + 22, cy); ctx.lineTo(cx + 28, cy);
    ctx.moveTo(cx, cy - 28); ctx.lineTo(cx, cy - 22); ctx.moveTo(cx, cy + 22); ctx.lineTo(cx, cy + 28);
    ctx.stroke();
    let best = null, bd = 30 * 30;
    for (const v of visible) { if (v.label) continue; const d = (v.x-cx)**2 + (v.y-cy)**2; if (d < bd && (v.obj.kind !== 'star' || v.obj.name || v.obj.mag < 3)) { bd = d; best = v.obj; } }
    const { az, alt } = enuToAzAlt(cam.f);
    $('readout').textContent = (best ? displayName(best) + '  ·  ' : '') + `${compass(az)} ${Math.round(az)}°  alt ${Math.round(alt)}°`;
  }

  function frame() {
    if (performance.now() - lastSkyUpdate > 1000) updateSky();
    updateCamera();
    F = (H / 2) / Math.tan(state.fov * DEG / 2);
    visible = [];
    skyBackground();
    for (const f of SG.drawBack) f(ctx);
    drawGround();
    drawArt();
    drawGrids();
    drawLines();
    drawDsos();
    drawStars();
    drawHorizon();
    drawCorona();
    drawPlanets();
    drawMarks();
    for (const f of SG.drawFront) f(ctx);
    drawLabels();
    drawSelection();
    drawTarget();
    if (pink()) drawSparkles();
    for (const f of SG.onFrame) f();
    drawReticle();
    requestAnimationFrame(frame);
  }

  // ---------- names / info card ----------
  function bayerName(s) { return `${s.desig.split(' ')[0]} ${conById[s.con] ? conById[s.con].gen : s.con}`; }
  function displayName(o) {
    if (o.kind !== 'star' && o.kind !== 'dso') return o.name;
    if (o.kind === 'dso') return o.name || o.id;
    return o.name || (o.desig ? bayerName(o) : `Star (mag ${o.mag.toFixed(1)})`);
  }
  function lightYearLine(ly) {
    if (ly >= 100000) {
      const t = ly >= 1e6 ? `${+(ly / 1e6).toFixed(1)} million` : Math.round(ly).toLocaleString();
      return `About ${t} light-years away. The light reaching you tonight set off ${t} years ago.`;
    }
    const year = new Date().getFullYear() - Math.round(ly);
    const when = year > 0 ? `around ${year}` : `around ${Math.abs(year).toLocaleString()} BCE`;
    return `About ${ly < 20 ? ly : Math.round(ly).toLocaleString()} light-years away. The light you're seeing left it ${when}.`;
  }
  function wikiTitles(o) {
    if (o.kind === 'planet') return [{ Mercury: 'Mercury (planet)' }[o.name] || o.name];
    if (o.kind === 'con') return [`${o.name} (constellation)`, o.name];
    if (o.kind === 'dso') return [o.wiki, o.name].filter(Boolean);
    const out = [];
    if (o.desig && conById[o.con]) {
      const d = o.desig.split(' ')[0];
      out.push(`${[...d].map(ch => GREEK[ch] || SUP[ch] || ch).join('')} ${conById[o.con].gen}`);
    }
    if (o.name) out.push(`${o.name} (star)`, o.name);
    return out;
  }
  const wikiCache = new Map();
  async function wikiSummary(titles) {
    const key = titles.join('|');
    if (wikiCache.has(key)) return wikiCache.get(key);
    for (const t of titles) {
      try {
        const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}?redirect=true`);
        if (!res.ok) continue;
        const j = await res.json();
        if (j.type === 'disambiguation' || !j.extract) continue;
        const out = { title: j.title, extract: j.extract, thumb: j.thumbnail && j.thumbnail.source, url: j.content_urls && j.content_urls.desktop && j.content_urls.desktop.page };
        wikiCache.set(key, out); return out;
      } catch (e) { return null; } // offline or blocked
    }
    wikiCache.set(key, null); return null;
  }
  const wikiUrl = (t) => `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(t)}`;

  let cardToken = 0;
  function openCard(o) {
    if (o.kind === 'mark' && state.event) { openEventCard(state.event); return; }
    // Opening a card selects that thing: a story (sci-fi, mystery) points at its place in the sky;
    // anything else clears a target left over from before.
    if (o.kind !== 'mark') {
      let auto = null; for (const f of SG.cardTargets) { auto = auto || f(o); }
      if (auto) { if (state.target !== auto) setTarget(auto, true); }
      else if (state.target && state.target !== o) clearTarget();
    }
    if (SG.cards[o.kind]) {
      state.selected = o; cardToken++; const r = SG.cards[o.kind](o); $('cardBody').innerHTML = r.html; $('card').classList.add('open'); $('card').scrollTop = 0; if (r.bind) r.bind($('cardBody'));
      const ex = SG.cardExtras.map(f => f(o)).filter(Boolean);
      if (ex.length) {
        const ca = $('cardBody').querySelector('.cardActions'), blocks = ex.filter(e => e.block).map(e => e.html).join(''), pills = ex.filter(e => !e.block).map(e => e.html).join('');
        if (ca) { ca.insertAdjacentHTML('beforebegin', blocks); ca.insertAdjacentHTML('afterbegin', pills); }
        else $('cardBody').insertAdjacentHTML('beforeend', blocks + (pills ? `<div class="cardActions">${pills}</div>` : ''));
        ex.forEach(e => e.bind && e.bind($('cardBody')));
      }
      return;
    }
    state.selected = o;
    const { az, alt } = o.kind === 'planet' ? { az: o.az, alt: o.alt } : enuToAzAlt(o.enu);
    const pos = `<span>${compass(az)} · ${Math.round(az)}°</span><span>${alt >= 0 ? Math.round(alt) + '° up' : 'below horizon'}</span>`;
    let h = '';
    if (o.kind === 'star') {
      const info = o.name && INS.stars[o.name], cn = conName[o.con];
      h += `<h2>${esc(displayName(o))}</h2><div class="sub">${o.name && o.desig ? esc(bayerName(o)) + ' · ' : ''}${cn ? 'in ' + esc(cn) : 'Star'}</div>`;
      h += `<div class="facts"><span>mag ${o.mag.toFixed(2)}</span><span>${colorWord(o.bv)}</span>${pos}</div>`;
      if (info) h += `<p>${esc(info.text)}</p><p class="light">${lightYearLine(info.ly)}</p>`;
      else h += `<p>A ${colorWord(o.bv)} star${o.mag < 2 ? ', one of the brightest in the sky' : o.mag > 5 ? ', near the limit of what eyes can see from a dark site' : ''}.</p>`;
      if (cn) h += `<a class="link" data-con="${esc(o.con)}">About ${esc(cn)} →</a>`;
    } else if (o.kind === 'con') {
      h += `<h2>${esc(o.name)}</h2><div class="sub">Constellation${o.en && o.en !== o.name ? ' · the ' + esc(o.en) : ''}</div><div class="facts">${pos}</div>`;
      h += `<p>${esc(INS.cons[o.id] || 'One of the 88 official constellations recognised by the International Astronomical Union.')}</p>`;
      const bright = stars.filter(s => s.con === o.id && s.name).slice(0, 4).map(s => s.name);
      if (bright.length) h += `<p class="light">Brightest named stars: ${esc(bright.join(', '))}</p>`;
    } else if (o.kind === 'dso') {
      const info = INS.dsos[o.id] || INS.dsos[o.name];
      h += `<h2>${esc(displayName(o))}</h2><div class="sub">${esc(DSO_TYPE[o.type] || 'Deep-sky object')}${o.name ? ' · ' + esc(o.id) : ''}${o.desig && o.desig !== o.id ? ' · ' + esc(o.desig) : ''}</div>`;
      h += `<div class="facts">${o.mag < 50 ? `<span>mag ${o.mag}</span>` : ''}${pos}</div>`;
      if (info) h += `<p>${esc(info.text)}</p><p class="light">${lightYearLine(info.ly)}</p>`;
      else h += `<p>${o.mag <= 6 ? 'Visible to the naked eye from a dark site, and lovely in binoculars.' : o.mag <= 9 ? 'A binocular or small-telescope target from a dark site.' : 'Needs a telescope and dark skies.'}</p>`;
    } else {
      h += `<h2>${esc(o.name)}</h2><div class="sub">${o.name === 'Sun' ? 'Star' : o.name === 'Moon' ? (moonInfo ? `${moonPhaseName(moonInfo.phaseAng)} · ${Math.round(moonInfo.frac*100)}% lit` : 'Moon') : 'Planet'}</div>`;
      h += `<div class="facts"><span>mag ${o.mag.toFixed(1)}</span>${pos}${o.name !== 'Moon' && o.name !== 'Sun' ? `<span>${o.distAu.toFixed(2)} AU away</span>` : ''}</div>`;
      h += `<p>${esc(INS.planets[o.name] || '')}</p>`;
      if (o.name === 'Sun' && eclipse > 0.2) h += `<p class="light">${eclipse > 0.97 ? 'Total solar eclipse in progress: the Moon completely covers the Sun.' : 'The Moon is passing in front of the Sun: a solar eclipse.'}</p>`;
      if (o.name !== 'Sun' && o.name !== 'Moon') { const min = o.distAu * 8.317; h += `<p class="light">Sunlight bouncing off it takes ${min < 60 ? Math.round(min) + ' minutes' : (min/60).toFixed(1) + ' hours'} to reach you.</p>`; }
    }
    const titles = wikiTitles(o);
    h += `<div class="wiki" id="wiki"><span class="muted">Loading from Wikipedia…</span></div>`;
    const extras = SG.cardExtras.map(f => f(o)).filter(Boolean);
    h += extras.filter(x => x.block).map(x => x.html).join('');
    h += `<div class="cardActions"><button class="pill" id="pointBtn">◎ Point me there</button>${extras.filter(x => !x.block).map(x => x.html).join('')}</div>`;
    $('cardBody').innerHTML = h;
    $('card').classList.add('open'); $('card').scrollTop = 0;
    const link = $('cardBody').querySelector('[data-con]');
    if (link) link.addEventListener('click', () => openCard(conLabels.find(c => c.id === link.dataset.con)));
    $('pointBtn').addEventListener('click', () => setTarget(o));
    extras.forEach(x => x.bind && x.bind($('cardBody')));
    const tok = ++cardToken, fallback = titles[0] || displayName(o);
    wikiSummary(titles).then(w => {
      if (tok !== cardToken) return;
      const box = $('wiki'); if (!box) return;
      if (!w) { box.innerHTML = `<a href="${wikiUrl(fallback)}" target="_blank" rel="noopener">Look it up on Wikipedia →</a>`; return; }
      const text = w.extract.length > 600 ? w.extract.slice(0, 600).replace(/\s+\S*$/, '') + '…' : w.extract;
      box.innerHTML = (w.thumb ? `<img src="${esc(w.thumb)}" alt="" onerror="this.remove()">` : '') + `<p>${esc(text)}</p><a href="${esc(w.url || wikiUrl(w.title))}" target="_blank" rel="noopener">Read more on Wikipedia →</a><div class="src">From Wikipedia, CC BY-SA</div>`;
    });
  }
  function closeCard() { $('card').classList.remove('open'); state.selected = null; cardToken++; }
  $('cardClose').addEventListener('click', closeCard);

  function pick(x, y) {
    let best = null, bd = 30 * 30;
    for (const v of visible) {
      if (v.label) continue;
      const d = (v.x - x)**2 + (v.y - y)**2 - (v.pri ? 200 : 0) - (v.obj.kind === 'star' ? Math.max(0, 3 - v.obj.mag) * 40 : 0);
      if (d < bd) { bd = d; best = v.obj; }
    }
    if (!best) { let cd = 70 * 70; for (const v of visible) { if (!v.label) continue; const d = (v.x - x)**2 + (v.y - y)**2; if (d < cd) { cd = d; best = v.obj; } } }
    if (best) openCard(best); else closeCard();
  }

  // ---------- search / target ----------
  const searchIndex = [
    ...planets.map(o => ({ o, keys: [o.name], type: o.name === 'Sun' ? 'Star' : o.name === 'Moon' ? 'Moon' : 'Planet', rank: 0 })),
    ...conLabels.map(o => ({ o, keys: [o.name, o.en, o.id], type: 'Constellation', rank: 1 })),
    ...dsos.map(o => ({ o, keys: [o.name, o.id, o.desig, o.id.replace(/^M(\d+)$/, 'Messier $1')].filter(Boolean), type: DSO_TYPE[o.type] || 'Deep sky', rank: 2 })),
    ...stars.filter(s => s.name).map(o => ({ o, keys: [o.name, o.desig ? bayerName(o) : ''].filter(Boolean), type: 'Star', rank: 3 })),
  ];
  const fold = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const altOf = (o) => o.kind === 'planet' ? o.alt : enuToAzAlt(o.enu).alt;
  SG.addSearch = (o, keys, type, rank = 2) => searchIndex.push({ o, keys, type, rank });
  SG.removeSearch = (pred) => { for (let i = searchIndex.length - 1; i >= 0; i--) if (pred(searchIndex[i].o)) searchIndex.splice(i, 1); };
  let objCands = null;
  // find sky objects named in a piece of text (a headline, say): longest names first, whole words only
  SG.objectsIn = (text) => {
    const t = ' ' + fold(text).replace(/[^a-z0-9*+\- ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
    const out = [], seen = new Set();
    if (!objCands || objCands.n !== searchIndex.length) {
      const c = [];
      for (const e of searchIndex) {
        if (!['planet', 'dso', 'star', 'con', 'probe', 'exohost', 'pulsar'].includes(e.o.kind)) continue;
        for (const k of e.keys) {
          if (e.o.kind === 'con' && k === e.o.en) continue; // "Telescope", "Keel"…: too common in news
          const g = String(k).replace(/[α-ω]/g, (ch) => (GREEK[ch] || '') + ' ');
          const f = fold(g).replace(/[^a-z0-9*+\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
          if (f.length >= 4 || /^m\d+$/.test(f)) c.push([f, e]);
        }
      }
      c.sort((a, b) => b[0].length - a[0].length);
      objCands = { n: searchIndex.length, c };
    }
    const cands = objCands.c;
    let rest = t;
    for (const [f, e] of cands) {
      if (seen.has(e.o) || !rest.includes(' ' + f + ' ')) continue;
      if (e.o.kind === 'planet' && /^(sun|earth)$/.test(f)) continue; // too generic in news headlines
      seen.add(e.o); out.push(e.o); rest = rest.split(' ' + f + ' ').join('  ');
      if (out.length >= 3) break;
    }
    return out;
  };
  function runSearch(q) {
    const ul = $('findResults'); q = fold(q.trim());
    let res;
    if (!q) {
      // suggestions: highlights that are up right now
      res = searchIndex.filter(e => (e.o.kind === 'planet' && e.o.name !== 'Sun' && e.o.alt > 0) || (e.o.kind === 'dso' && INS.dsos[e.o.id || ''] && altOf(e.o) > 10) || (e.o.kind === 'dso' && INS.dsos[e.o.name] && altOf(e.o) > 10)).slice(0, 10);
    } else {
      res = searchIndex.map(e => {
        let sc = 99; for (const k of e.keys) { const f = fold(k); if (f === q) sc = Math.min(sc, 0); else if (f.startsWith(q)) sc = Math.min(sc, 1); else if (f.includes(q)) sc = Math.min(sc, 2); }
        return { e, sc: sc * 10 + e.rank };
      }).filter(x => x.sc < 90).sort((a, b) => a.sc - b.sc).slice(0, 10).map(x => x.e);
    }
    const head = !q && res.length ? '<li class="hd"><span class="t">Up now — worth a look</span></li>' : '';
    ul.innerHTML = head + (res.length ? res.map((e, i) => {
      const alt = altOf(e.o);
      return `<li data-i="${i}"><span>${esc(displayName(e.o))}</span><span class="t">${esc(e.type)} · <span class="${alt > 0 ? 'up' : 'down'}">${alt > 0 ? Math.round(alt) + '° up' : 'below horizon'}</span></span></li>`;
    }).join('') : `<li><span class="t">${q ? 'No matches' : 'Try Jupiter, Orion, Andromeda or Vega'}</span></li>`);
    ul.querySelectorAll('li[data-i]').forEach(li => li.addEventListener('click', () => { const o = res[+li.dataset.i].o; closePanels(); setTarget(o); openCard(o); }));
  }
  function clearTarget() { state.target = null; $('target').classList.remove('on'); }
  function setTarget(o, quiet) {
    state.target = o;
    const t = $('target'); t.textContent = `◎ ${displayName(o)}  ✕`; t.classList.add('on');
    if (state.mode === 'drag') flyTo(o.enu);
    if (quiet) return;
    if (altOf(o) < 0) toast(state.mode === 'sensors' ? `${displayName(o)} is below the horizon: follow the arrow down` : `${displayName(o)} is below the horizon (seen through the ground)`, 3500);
    else if (state.mode === 'sensors') toast(`Follow the arrow to ${displayName(o)}`);
  }
  $('target').addEventListener('click', clearTarget);


  // ---------- dates & history ----------
  const HIST = window.SKY_HISTORY || [];
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const yearStr = (y) => y > 0 ? String(y) : `${1 - y} BCE`;
  function utcMs(a) { const d = new Date(Date.UTC(2000, a[1] - 1, a[2], a[3], a[4])); d.setUTCFullYear(a[0]); return d.getTime(); }
  // local mean solar time at the observer's longitude (used for historical moments, before time zones)
  function solarParts(d) { const t = new Date(d.getTime() + state.lon / 15 * 3600000); return { y: t.getUTCFullYear(), mo: t.getUTCMonth(), da: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes() }; }
  function fmtSolar(d, withTime = true) {
    const p = solarParts(d), h12 = ((p.h + 11) % 12) + 1;
    return `${MONTHS[p.mo]} ${p.da}, ${yearStr(p.y)}` + (withTime ? `, ${h12}:${pad(p.mi)} ${p.h < 12 ? 'am' : 'pm'}` : '');
  }
  function fmtEvent(d, ev) {
    if (ev.tz) return d.toLocaleString([], { timeZone: ev.tz, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
    if (ev.offsetH !== undefined) { const t = new Date(d.getTime() + ev.offsetH * 3600000); const h = t.getUTCHours(); return `${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}, ${yearStr(t.getUTCFullYear())}, ${((h + 11) % 12) + 1}:${pad(t.getUTCMinutes())} ${h < 12 ? 'am' : 'pm'} ship's time`; }
    return fmtSolar(d) + ' local solar time';
  }
  function resolveTarget(ev) {
    const t = ev.target || {};
    if (t.planet) return planets.find(p => p.name === t.planet);
    if (t.star) return stars.find(x => x.name === t.star);
    if (t.dso) return dsos.find(x => x.id === t.dso);
    if (t.con) return conLabels.find(x => x.id === t.con);
    if (t.mark) return marks[0];
    return null;
  }
  function goToEvent(ev) {
    if (!state.event) state.home = { lat: state.lat, lon: state.lon, locLabel: state.locLabel, locReal: state.locReal, placeTz: state.placeTz, placePicked: state.placePicked };
    state.event = ev;
    document.body.classList.toggle('pink', ev.theme === 'pink');
    state.lat = ev.lat; state.lon = ev.lon; state.locLabel = ev.place;
    state.baseTime = utcMs(ev.utc); state.timeOffsetMin = 0; $('timeSlider').value = 0;
    marks = ev.mark ? [{ kind: 'mark', name: ev.mark.name, eqj: radecToEqj(ev.mark.ra, ev.mark.dec), enu: [0,0,0] }] : [];
    updateSky();
    if (ev.fov && state.mode === 'drag') state.fov = ev.fov;
    const tg = resolveTarget(ev);
    if (tg) setTarget(tg, true);
    else { clearTarget(); if (ev.view && state.mode === 'drag') flyTo(azAltToEnu(ev.view.az, ev.view.alt)); }
    closePanels(); openEventCard(ev); updateStatus();
  }
  function openEventCard(ev) {
    state.selected = null; cardToken++;
    const tg = resolveTarget(ev);
    $('cardBody').innerHTML = `<h2>${esc(ev.title)}</h2><div class="sub">${esc(ev.date)} · ${esc(ev.place)}</div><p>${esc(ev.text)}</p>
      <div class="cardActions">${tg ? `<button class="pill" id="evPoint">◎ Point me there</button>` : ''}${tg && tg.kind !== 'mark' ? `<button class="pill" id="evMore">About ${esc(displayName(tg))}</button>` : ''}<button class="pill" id="evShare">↗ Share</button><button class="pill" id="evBack">↺ Back to now</button></div>`;
    $('card').classList.add('open'); $('card').scrollTop = 0;
    if (tg) $('evPoint').addEventListener('click', () => setTarget(tg));
    if ($('evMore')) $('evMore').addEventListener('click', () => openCard(tg));
    $('evBack').addEventListener('click', () => { backToNow(); closeCard(); });
    $('evShare').addEventListener('click', () => SG.shareEvent && SG.shareEvent(ev));
  }
  function backToNow() {
    state.baseTime = null; state.timeOffsetMin = 0; $('timeSlider').value = 0;
    if (state.event && state.home) Object.assign(state, state.home);
    state.event = null; marks = []; clearTarget(); document.body.classList.remove('pink');
    updateSky(); updateStatus(); syncPicker();
  }
  // ----- time zone helpers (for a place picked in the Where search) -----
  function tzParts(ms, tz) {
    try {
      const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', era: 'short' });
      const o = {}; for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
      let y = +o.year; if (o.era && /^B/i.test(o.era)) y = 1 - y;
      return { y, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second };
    } catch (e) { return null; }
  }
  const utcOf = (y, mo, d, h, mi, s = 0) => { const t = new Date(Date.UTC(2000, mo - 1, d, h, mi, s)); t.setUTCFullYear(y); return t.getTime(); };
  // offset (ms) of a zone at an instant; falls back to local solar time before modern time zones
  function tzOffsetMs(ms, tz) {
    const p = tz && tzParts(ms, tz);
    if (!p || p.y < 1850) return state.lon / 15 * 3600000;
    return utcOf(p.y, p.mo, p.d, p.h, p.mi, p.s) - ms;
  }
  // wall-clock time at the chosen place -> real instant
  function placeWallToMs(y, mo, d, h, mi) {
    const guess = utcOf(y, mo, d, h, mi);
    const off1 = tzOffsetMs(guess, state.placeTz), t1 = guess - off1;
    const off2 = tzOffsetMs(t1, state.placeTz);
    return guess - off2;
  }
  function placeWall(ms) { // the reverse, for showing times at the place
    const t = new Date(ms + tzOffsetMs(ms, state.placeTz));
    return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), s: t.getUTCSeconds() };
  }
  function fmtPlace(ms, withTime = true, withSec = false) {
    const p = placeWall(ms), h12 = ((p.h + 11) % 12) + 1;
    let zone = '';
    if (state.placeTz && p.y >= 1850) { try { zone = ' ' + new Intl.DateTimeFormat('en-US', { timeZone: state.placeTz, timeZoneName: 'short' }).formatToParts(new Date(ms)).find(x => x.type === 'timeZoneName').value; } catch (e) {} }
    else if (withTime) zone = ' solar time';
    return `${MONTHS[p.mo - 1]} ${p.d}, ${yearStr(p.y)}` + (withTime ? `, ${h12}:${pad(p.mi)}${withSec ? ':' + pad(p.s) : ''} ${p.h < 12 ? 'am' : 'pm'}${zone}` : '');
  }

  // ----- Where: search any place on Earth (Open-Meteo geocoding, free, no key) -----
  let placeTimer = null, placeResults = [];
  function placeSearch(q) {
    clearTimeout(placeTimer);
    const ul = $('placeRes');
    if (q.trim().length < 2) { ul.innerHTML = ''; return; }
    placeTimer = setTimeout(async () => {
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=6&language=en&format=json`);
        const j = await r.json(); placeResults = j.results || [];
      } catch (e) { placeResults = null; }
      if (placeResults === null) { ul.innerHTML = '<li class="t">Place search needs a connection.</li>'; return; }
      ul.innerHTML = placeResults.length ? placeResults.map((p, i) => `<li data-i="${i}"><b>${esc(p.name)}</b> <span class="t">${esc([p.admin1, p.country].filter(Boolean).join(', '))}</span></li>`).join('') : '<li class="t">No places found</li>';
      ul.querySelectorAll('li[data-i]').forEach(li => li.addEventListener('click', () => pickPlace(placeResults[+li.dataset.i])));
    }, 250);
  }
  function pickPlace(p) {
    // keep the same wall-clock date/time, now read as local time at the new place
    const keepWall = state.baseTime !== null ? placeWall(state.baseTime) : null;
    if (state.event) { state.event = null; marks = []; clearTarget(); document.body.classList.remove('pink'); }
    state.lat = p.latitude; state.lon = p.longitude; state.placeTz = p.timezone || null; state.placePicked = true;
    state.locLabel = [p.name, p.country_code && p.country_code !== 'US' ? p.country : p.admin1].filter(Boolean).join(', ');
    state.locReal = false;
    // Same local clock time at the new place (so 9:30 pm here shows 9:30 pm there),
    // or 9 pm that evening if that would be daylight there.
    let w = keepWall;
    if (!w) { const n = new Date(Date.now() + state.timeOffsetMin * 60000); w = { y: n.getFullYear(), mo: n.getMonth() + 1, d: n.getDate(), h: n.getHours(), mi: n.getMinutes() }; }
    state.timeOffsetMin = 0; $('timeSlider').value = 0;
    state.baseTime = placeWallToMs(w.y, w.mo, w.d, w.h, w.mi);
    updateSky();
    let note = '';
    if (sunAlt > -6) { state.baseTime = placeWallToMs(w.y, w.mo, w.d, 21, 0); updateSky(); note = ' (it\'s daylight then, so here\'s 9 pm)'; }
    $('placeIn').value = ''; $('placeRes').innerHTML = '';
    updateStatus(); syncPicker();
    toast(`${state.locLabel}: ${fmtPlace(state.baseTime)}${note}`, 4500);
  }
  function clearPlace() { state.placeTz = null; state.placePicked = false; }

  function syncPicker() {
    const d = now();
    const w = state.placePicked ? placeWall(d.getTime()) : { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes() };
    $('pickMonth').value = String(w.mo); $('pickDay').value = w.d;
    $('pickYear').value = w.y > 0 ? w.y : 1 - w.y; $('pickEra').value = w.y > 0 ? 'AD' : 'BC';
    $('pickTime').value = `${pad(w.h)}:${pad(w.mi)}`;
    $('placeNow').textContent = state.event ? state.event.place : state.locLabel;
  }
  // local date/time text that also handles BCE years
  function fmtLocal(d, withTime = true) {
    const y = d.getFullYear();
    if (y > 0) return withTime ? d.toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
    const h = d.getHours();
    return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${yearStr(y)}` + (withTime ? `, ${((h + 11) % 12) + 1}:${pad(d.getMinutes())} ${h < 12 ? 'am' : 'pm'}` : '');
  }
  function applyPicker() {
    const tv = $('pickTime').value || '21:00', mo = +$('pickMonth').value, da = +$('pickDay').value, yr = Math.floor(+$('pickYear').value), bc = $('pickEra').value === 'BC';
    if (!yr || yr < 1 || (bc ? yr > 4000 : yr > 9999)) { toast(bc ? 'Pick a year from 1 to 4000 BCE' : 'Pick a year from 1 to 9999'); return; }
    const y = bc ? 1 - yr : yr; // astronomical numbering: 1 BCE = year 0
    const dim = new Date(Date.UTC(2001, mo, 0)).getUTCDate() + (mo === 2 && ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 1 : 0);
    if (!da || da < 1 || da > dim) { toast(`Pick a day from 1 to ${dim}`); return; }
    const [h, mi] = tv.split(':').map(Number);
    let d;
    if (state.placePicked) d = new Date(placeWallToMs(y, mo, da, h, mi));
    else { d = new Date(2000, mo - 1, da, h, mi); d.setFullYear(y); }
    if (isNaN(d)) { toast('That date didn\'t work'); return; }
    if (state.event && state.home && !state.placePicked) Object.assign(state, state.home);
    state.event = null; marks = []; document.body.classList.remove('pink');
    state.baseTime = d.getTime(); state.timeOffsetMin = 0; $('timeSlider').value = 0;
    updateSky(); updateStatus();
    toast(`Showing the sky for ${state.placePicked ? fmtPlace(d.getTime(), false) : fmtLocal(d, false)} from ${state.locLabel}`);
  }
  function renderHistory() {
    $('history').innerHTML = HIST.map((ev, i) => `<li data-i="${i}"${ev.theme ? ` class="${ev.theme}"` : ''}><span class="yr">${esc(ev.year)}</span><span><b>${esc(ev.title)}</b><br><span class="t">${esc(ev.place)}</span></span></li>`).join('');
    $('history').querySelectorAll('li').forEach(li => li.addEventListener('click', () => goToEvent(HIST[+li.dataset.i])));
  }

  // ---------- input: drag / pinch / tap ----------
  const ptrs = new Map(); let dragStart = null, pinchStart = null, moved = false;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false; anim = null;
    if (ptrs.size === 1) dragStart = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch, calib: state.calib };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinchStart = { d: Math.hypot(a.x-b.x, a.y-b.y), fov: state.fov }; } });
  cv.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && pinchStart) { const [a, b] = [...ptrs.values()]; state.fov = Math.max(0.05, Math.min(110, pinchStart.fov * pinchStart.d / Math.hypot(a.x-b.x, a.y-b.y))); moved = true; return; }
    if (ptrs.size !== 1 || !dragStart) return;
    const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
    const degPerPx = state.fov / H;
    if (state.mode === 'drag') {
      state.yaw = ((dragStart.yaw - dx * degPerPx) % 360 + 360) % 360;
      state.pitch = Math.max(-89, Math.min(89, dragStart.pitch + dy * degPerPx));
    } else if (moved) {
      state.calib = dragStart.calib - dx * degPerPx * 0.5;
      toast(`Compass correction ${state.calib >= 0 ? '+' : ''}${state.calib.toFixed(1)}° — line up a known star`);
    }
  });
  const endPtr = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinchStart = null;
    if (ptrs.size === 0) { if (!moved && dragStart) { closePanels(); pick(e.clientX, e.clientY); } if (moved && state.mode === 'sensors') save(); dragStart = null; } };
  cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); state.fov = Math.max(0.05, Math.min(110, state.fov * Math.exp(e.deltaY * 0.0015))); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') { if (e.key === 'Escape') closePanels(); return; }
    if (e.key === '/') { e.preventDefault(); openPanel('findPanel'); return; }
    if (e.key === 'Escape') { closePanels(); closeCard(); return; }
    if (state.mode !== 'drag') return;
    const s = state.fov / 20;
    if (e.key === 'ArrowLeft') state.yaw = (state.yaw - s + 360) % 360;
    if (e.key === 'ArrowRight') state.yaw = (state.yaw + s) % 360;
    if (e.key === 'ArrowUp') state.pitch = Math.min(89, state.pitch + s);
    if (e.key === 'ArrowDown') state.pitch = Math.max(-89, state.pitch - s);
  });

  // ---------- panels / UI ----------
  const PANELS = { timePanel: 'bTime', layersPanel: 'bLayers', findPanel: 'bFind', about: 'bAbout', explorePanel: 'bExplore', sharePanel: 'bShare' };
  function closePanels() { for (const [p, b] of Object.entries(PANELS)) { $(p).classList.remove('open'); $(b).classList.remove('on'); } }
  function openPanel(id) {
    const wasOpen = $(id).classList.contains('open');
    closePanels(); if (wasOpen) return;
    closeCard();
    $(id).classList.add('open'); $(PANELS[id]).classList.add('on');
    if (id === 'findPanel') { $('findInput').value = ''; runSearch(''); setTimeout(() => $('findInput').focus(), 50); }
    if (id === 'timePanel') { updateStatus(); syncPicker(); if (SG.renderSaved) SG.renderSaved(); }
    if (id === 'explorePanel') renderExplore();
    if (id === 'sharePanel' && SG.renderShare) SG.renderShare();
  }
  Object.entries(PANELS).forEach(([p, b]) => $(b).addEventListener('click', () => openPanel(p)));
  $('findInput').addEventListener('input', (e) => runSearch(e.target.value));
  $('findInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const li = $('findResults').querySelector('li[data-i]'); if (li) li.click(); } });

  // Explore: every section folds up. Tap a heading to open or close it; your choice is remembered.
  const XICON = { 'Latest discoveries': '✨', 'Tonight': '☾', 'Northern lights': '🌌', 'Southern lights': '🌌', 'Mysteries of the Universe': '∞', 'Listen to the universe': '🎧', 'Sci-fi in the real sky': '🖖', 'Quests': '🏅',
    'Deep sky up tonight': '🔭', 'Worlds around other stars': '🪐', "Messages we've sent to the stars": '📨', 'Stars that change': '🌗', 'Meteor showers': '☄', 'Space stations': '🛰', 'Rocket launches': '🚀',
    'Deep-space probes': '🛸', 'Talking to space right now': '📡', 'Comets, asteroids & interstellar visitors': '☄️', 'Asteroids passing Earth': '🪨', 'Next eclipses from here': '◐', 'For you': '🎂',
    'My stargazing log': '👁', 'How dark is my sky?': '🌃', 'Your named stars': '♥' };
  let xOpen; try { xOpen = new Set(JSON.parse(localStorage.getItem('stargaze-explore-open') || '["Tonight"]')); } catch (e) { xOpen = new Set(['Tonight']); }
  const saveX = () => { try { localStorage.setItem('stargaze-explore-open', JSON.stringify([...xOpen])); } catch (e) {} };
  function renderSection(sec, el) {
    const body = el.querySelector('.xbody');
    try { sec.render(body); } catch (e) { console.error(e); body.textContent = 'Something went wrong here.'; }
  }
  function renderExplore() {
    const box = $('exploreBody'), panel = $('explorePanel'), keep = panel.scrollTop;
    // a section with a sound playing is kept as it is, so a background refresh never cuts the sound off
    const keepEls = {}; box.querySelectorAll('.xsec.open').forEach(el => { if (el.querySelector('.snd-now')) keepEls[el.dataset.title] = el; });
    box.innerHTML = '';
    const bar = document.createElement('div'); bar.className = 'xtools';
    bar.innerHTML = `<span class="muted">${SG.explore.length} topics · tap one to open it</span><button data-all>${xOpen.size ? 'Close all' : 'Open all'}</button>`;
    bar.querySelector('[data-all]').onclick = () => { if (xOpen.size) xOpen.clear(); else SG.explore.forEach(s => xOpen.add(s.title)); saveX(); renderExplore(); };
    box.appendChild(bar);
    for (const sec of SG.explore) {
      const open = xOpen.has(sec.title);
      if (open && keepEls[sec.title]) { box.appendChild(keepEls[sec.title]); continue; }
      const el = document.createElement('section'); el.className = 'xsec' + (open ? ' open' : ''); el.dataset.title = sec.title;
      el.innerHTML = `<button class="xhead" aria-expanded="${open}"><span class="xic">${XICON[sec.title] || '✦'}</span><h3>${sec.title}</h3><span class="chev" aria-hidden="true">›</span></button><div class="xbody"></div>`;
      el.querySelector('.xhead').onclick = () => toggleSection(sec, el);
      box.appendChild(el);
      if (open) renderSection(sec, el); // closed sections aren't built (or loaded) until opened
    }
    panel.scrollTop = keep;
  }
  function toggleSection(sec, el, force) {
    const open = force != null ? force : !el.classList.contains('open');
    el.classList.toggle('open', open); el.querySelector('.xhead').setAttribute('aria-expanded', open);
    if (open) { xOpen.add(sec.title); if (!el.querySelector('.xbody').childNodes.length) renderSection(sec, el); el.querySelector('.xhead').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    else { xOpen.delete(sec.title); el.querySelector('.xbody').innerHTML = ''; }
    saveX();
    const all = $('exploreBody').querySelector('[data-all]'); if (all) all.textContent = xOpen.size ? 'Close all' : 'Open all';
  }
  // open Explore at one section (used by the feature tour and links)
  SG.openExploreSection = (title) => {
    if (!$('explorePanel').classList.contains('open')) openPanel('explorePanel');
    const sec = SG.explore.find(s => s.title === title || (title === 'Northern lights' && s.title === 'Southern lights'));
    if (!sec) return;
    const el = [...$('exploreBody').querySelectorAll('.xsec')].find(x => x.dataset.title === sec.title);
    if (el) { if (!el.classList.contains('open')) toggleSection(sec, el, true); setTimeout(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); }
  };
  function renderToggles() {
    $('toggles').innerHTML = LAYERS.map(([k, label]) => `<button data-k="${k}" class="${state.layers[k] ? 'on' : ''}">${state.layers[k] ? '✓ ' : ''}${label}</button>`).join('');
    $('toggles').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { const k = b.dataset.k; state.layers[k] = !state.layers[k]; if (state.layers[k] && k === 'starlink') state.layers.satsall = false; if (state.layers[k] && k === 'satsall') state.layers.starlink = false; save(); renderToggles(); if (window.SG && window.SG.onLayer) window.SG.onLayer(k, state.layers[k]); }));
  }
  renderToggles();

  function setMode(m) {
    state.mode = m;
    $('bSensors').classList.toggle('on', m === 'sensors');
    $('mode').textContent = m === 'sensors' ? 'Point' : 'Drag';
    if (m === 'drag') { const { az, alt } = enuToAzAlt(cam.f); state.yaw = az; state.pitch = Math.max(-89, Math.min(89, alt)); }
  }
  const fmtLat = (v) => `${Math.abs(v).toFixed(3)}° ${v >= 0 ? 'N' : 'S'}`;
  const fmtLon = (v) => `${Math.abs(v).toFixed(3)}° ${v >= 0 ? 'E' : 'W'}`;
  function updateStatus() {
    const d = now();
    const t = state.event ? (state.event.julian && !state.timeOffsetMin ? state.event.julian : fmtEvent(d, state.event).replace(/ local solar time| ship's time/, '')) : state.placePicked ? fmtPlace(d.getTime()) : state.baseTime !== null ? fmtLocal(d) : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    $('status').innerHTML = `<b>${esc(t)}</b>${state.timeOffsetMin && state.baseTime === null ? ' (shifted)' : ''} · ${esc(state.locLabel)}`;
    $('timeLive').textContent = state.event ? `History: ${state.event.title}` : state.baseTime !== null ? 'Custom date (clock paused)' : 'Live';
    $('timeNow').style.display = (state.baseTime !== null || state.timeOffsetMin) ? '' : 'none';
    const m = state.timeOffsetMin;
    $('timeLabel').textContent = m === 0 ? '±0' : `${m > 0 ? '+' : '−'}${Math.floor(Math.abs(m)/60)}h ${Math.abs(m)%60}m`;
    if (!$('timePanel').classList.contains('open')) return;
    let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    const local = state.event ? fmtEvent(d, state.event) : state.placePicked ? fmtPlace(d.getTime(), true, true) : d.getFullYear() < 1 ? fmtLocal(d) : d.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
    if (state.placePicked && !state.event) tz = state.placeTz && placeWall(d.getTime()).y >= 1850 ? state.placeTz : 'Local solar time';
    if (state.event) tz = state.event.tz || (state.event.offsetH !== undefined ? 'Ship\'s time' : 'Local solar time (before time zones)');
    const utc = `${yearStr(d.getUTCFullYear())}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`;
    const lst = `${pad(Math.floor(lstHours))}h ${pad(Math.floor((lstHours % 1) * 60))}m`;
    const jd = (d.getTime() / 86400000 + 2440587.5).toFixed(4);
    const sky = sunAlt > 0 ? 'Daylight' : sunAlt > -6 ? 'Civil twilight' : sunAlt > -12 ? 'Nautical twilight' : sunAlt > -18 ? 'Astronomical twilight' : 'Full dark';
    const rows = [
      ['Local', local], ['Time zone', tz], ...(state.event && state.event.julian ? [['Calendar', `${state.event.julian} in the Julian calendar used then`]] : []), ['UTC', utc], ['Local sidereal', lst], ['Julian date', jd],
      ['Latitude', fmtLat(state.lat)], ['Longitude', fmtLon(state.lon)],
      ['Sky', `${sky} (Sun ${Math.round(sunAlt)}°)`],
      ['Moon', moonInfo ? `${moonPhaseName(moonInfo.phaseAng)}, ${Math.round(moonInfo.frac * 100)}% lit` : '—'],
    ];
    $('timeInfo').innerHTML = rows.map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join('');
    $('locNote').textContent = state.event ? `Viewing from ${state.event.place}` : state.placePicked ? `Viewing from ${state.locLabel}` : state.locReal ? 'Using your location' : 'Default location: Denver';
  }
  setInterval(updateStatus, 1000);

  async function enableSensors() {
    const ok = await startSensors();
    if (!ok) { toast('Motion sensors unavailable — using drag mode'); setMode('drag'); return; }
    setMode('sensors');
    setTimeout(() => {
      if (sensorEvents < 3) { toast('No motion sensor data — using drag mode', 3000); setMode('drag'); }
      else if (!haveAbsolute && headingCorr === null) toast('No compass found: drag sideways to line up the sky', 4000);
    }, 1500);
  }
  function getLocation(quiet) {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => {
      const loc = { lat: p.coords.latitude, lon: p.coords.longitude, locReal: true, locLabel: `${p.coords.latitude.toFixed(2)}°, ${p.coords.longitude.toFixed(2)}°`, placeTz: null, placePicked: false };
      if (state.event) state.home = loc;
      else if (state.placePicked && quiet !== false) return; // don't override a place the user picked
      else Object.assign(state, loc);
      if (!quiet) syncPicker();
      updateSky(); updateStatus();
    }, () => { if (!quiet) toast('Location unavailable — showing the sky from Denver', 3000); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 3600000 });
  }
  async function toggleCamera() {
    const v = $('video');
    if (state.camera) { state.camera = false; document.body.classList.remove('camera'); if (v.srcObject) { v.srcObject.getTracks().forEach(t => t.stop()); v.srcObject = null; } $('bCamera').classList.remove('on'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      v.srcObject = stream; await v.play().catch(() => {});
      state.camera = true; document.body.classList.add('camera'); $('bCamera').classList.add('on');
      toast('Pinch to match the overlay to your camera');
    } catch (e) { toast('Camera not available'); }
  }

  $('goSensors').addEventListener('click', async () => { $('start').remove(); getLocation(); await enableSensors(); });
  $('goExplore').addEventListener('click', () => { $('start').remove(); getLocation(); setMode('drag'); });
  $('bSensors').addEventListener('click', () => { closePanels(); if (state.mode === 'sensors') setMode('drag'); else if (sensorEvents > 0) setMode('sensors'); else enableSensors(); });
  $('mode').addEventListener('click', () => $('bSensors').click());
  $('bCamera').addEventListener('click', () => { closePanels(); toggleCamera(); });
  $('bNight').addEventListener('click', () => { state.night = !state.night; document.body.classList.toggle('night', state.night); $('bNight').classList.toggle('on', state.night); save(); });
  $('timeSlider').addEventListener('input', (e) => { state.timeOffsetMin = +e.target.value; updateSky(); updateStatus(); });
  $('timeNow').addEventListener('click', () => { backToNow(); closeCard(); });
  $('pickGo').addEventListener('click', applyPicker);
  $('placeIn').addEventListener('input', (e) => placeSearch(e.target.value));
  $('placeIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const li = $('placeRes').querySelector('li[data-i]'); if (li) li.click(); } });
  ['pickDay', 'pickYear'].forEach(id => $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') applyPicker(); }));
  renderHistory();
  $('locBtn').addEventListener('click', () => getLocation(false));
  if (state.night) { document.body.classList.add('night'); $('bNight').classList.add('on'); }

  cam = dragBasis();
  setMode('drag'); updateSky(); updateStatus(); requestAnimationFrame(frame);
  // service worker + "new version ready" prompt
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const showUpdate = (w) => {
      if (document.getElementById('updateBar')) return;
      const bar = document.createElement('div'); bar.id = 'updateBar';
      bar.innerHTML = '<span>✦ A new version of Stargaze is ready</span><button class="pill go">Update</button><button class="pill" aria-label="Later">Later</button>';
      document.body.appendChild(bar);
      const [go, later] = bar.querySelectorAll('button');
      go.onclick = () => { go.textContent = 'Updating…'; w.postMessage({ type: 'SKIP_WAITING' }); };
      later.onclick = () => bar.remove();
    };
    navigator.serviceWorker.register('sw.js').then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing; if (!w) return;
        w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w); });
      });
      // look for new versions when the app comes back to the foreground, and every 30 minutes
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
      setInterval(() => reg.update().catch(() => {}), 30 * 60000);
    }).catch(() => {});
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloading && document.getElementById('updateBar')) { reloading = true; location.reload(); } });
  }

  Object.assign(SG, { A, DEG, state, stars, planets, dsos, conLabels, conName, conById, project, segment, polyline, toCam, onScreen, radecToEqj, azAltToEnu, enuToAzAlt, dot, cross, norm, esc, toast, setTarget, clearTarget, openCard, closeCard, closePanels, openPanel, now, updateSky, flyTo, displayName, compass, wikiSummary, goToEvent, backToNow, setMode, getLocation, altOf, renderExplore, lightYearLine, colorWord,
    ctx: () => ctx, size: () => ({ W, H, F, DPR }), cam: () => cam, sunAlt: () => sunAlt, moon: () => moonInfo, updateStatus: () => updateStatus(), addVisible: (obj, x, y, pri) => visible.push({ obj, x, y, pri }), pink, fmtLat, fmtLon, save });
  for (const f of SG.onReady) { try { f(); } catch (e) { console.error(e); } }
  SG.pickPlace = pickPlace;
  window.__sky = { goToEvent, backToNow, state, stars, planets, dsos, conLabels, openCard, setTarget, openPanel, runSearch };
})();

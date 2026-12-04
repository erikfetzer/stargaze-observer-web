/* Stargaze — deep zoom.
 * - 36,000 fainter stars (to magnitude 8) load in as you zoom.
 * - Planets drawn at their true size: Jupiter's bands and its four big moons, Saturn's rings,
 *   phases of Venus, Mercury and the Moon.
 * - The ISS and Hubble drawn as real-size silhouettes when you zoom in on them.
 * - Telescope view: real photographs of the sky (DSS, Pan-STARRS, SDSS, 2MASS…) via Aladin Lite (CDS),
 *   zoomable down to fine detail.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { A, state, esc } = SG;
  const DEG = Math.PI / 180, AU_KM = 149597870.7;
  const $ = (id) => document.getElementById(id);
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

  // ---------------------------------------------------------------
  // 1. Faint stars (6 < mag ≤ 8), loaded when zoomed in
  // ---------------------------------------------------------------
  let faint = null, faintLoading = false;
  function loadFaint() {
    if (faint || faintLoading) return; faintLoading = true;
    fetch('data/stars8.json').then(r => r.json()).then(a => {
      const n = a.length / 4, eqj = new Float32Array(n * 3), mag = new Float32Array(n), col = new Array(n);
      for (let i = 0; i < n; i++) {
        const ra = a[i * 4] / 100 * DEG, dec = a[i * 4 + 1] / 100 * DEG;
        eqj[i * 3] = Math.cos(dec) * Math.cos(ra); eqj[i * 3 + 1] = Math.cos(dec) * Math.sin(ra); eqj[i * 3 + 2] = Math.sin(dec);
        mag[i] = a[i * 4 + 2] / 10;
        const bv = a[i * 4 + 3] / 10; col[i] = bv < 0.3 ? '#cfdcff' : bv < 0.7 ? '#fffaf0' : bv < 1.2 ? '#ffe2b8' : '#ffc79a';
      }
      faint = { n, eqj, mag, col, enu: new Float32Array(n * 3) };
      SG.updateSky();
    }).catch(() => { faintLoading = false; });
  }
  SG.onSky.push((toEnu) => {
    if (!faint) return;
    const v = [0, 0, 0], o = [0, 0, 0];
    for (let i = 0; i < faint.n; i++) { v[0] = faint.eqj[i * 3]; v[1] = faint.eqj[i * 3 + 1]; v[2] = faint.eqj[i * 3 + 2]; toEnu(v, o); faint.enu[i * 3] = o[0]; faint.enu[i * 3 + 1] = o[1]; faint.enu[i * 3 + 2] = o[2]; }
  });
  SG.drawBack.push((ctx) => {
    if (state.fov > 32) return;
    loadFaint(); if (!faint) return;
    const c = SG.cam(), { W, H, F } = SG.size();
    const limit = Math.min(8, 6.2 + Math.log10(32 / Math.max(state.fov, 0.05)) * 1.3);
    const cosMax = Math.cos(Math.min(89, state.fov * 0.9) * DEG);
    const day = clamp01((SG.sunAlt() + 2) / 8);
    if (day > 0.95 && !state.camera) return;
    const sizeK = Math.min(2.2, Math.max(1, 30 / state.fov) ** 0.25);
    for (let i = 0; i < faint.n; i++) {
      const m = faint.mag[i]; if (m > limit) continue;
      const x = faint.enu[i * 3], y = faint.enu[i * 3 + 1], z = faint.enu[i * 3 + 2];
      const cz = x * c.f[0] + y * c.f[1] + z * c.f[2]; if (cz < cosMax) continue;
      const px = W / 2 + F * (x * c.r[0] + y * c.r[1] + z * c.r[2]) / cz, py = H / 2 - F * (x * c.u[0] + y * c.u[1] + z * c.u[2]) / cz;
      if (px < 0 || px > W || py < 0 || py > H) continue;
      ctx.globalAlpha = Math.max(0.25, Math.min(0.9, (limit + 0.8 - m) / 2.5)) * (z < 0 ? 0.6 : 1) * (1 - day * 0.9);
      ctx.fillStyle = faint.col[i];
      ctx.beginPath(); ctx.arc(px, py, Math.max(0.55, (8.6 - m) * 0.35) * sizeK, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }

  // ---------------------------------------------------------------
  // 2. Planet close-ups
  // ---------------------------------------------------------------
  // north poles (IAU), used to orient Jupiter's bands and Saturn's rings
  const POLE = { Jupiter: SG.radecToEqj(268.057, 64.495), Saturn: SG.radecToEqj(40.589, 83.537), Mars: SG.radecToEqj(317.681, 52.887), Uranus: SG.radecToEqj(257.311, -15.175), Neptune: SG.radecToEqj(299.36, 43.46) };
  const poleEnu = {};
  let ringTilt = 0, illum = {};
  SG.onSky.push((toEnu, time) => {
    for (const k in POLE) toEnu(POLE[k], poleEnu[k] = [0, 0, 0]);
    for (const n of ['Moon', 'Mercury', 'Venus', 'Mars', 'Saturn']) { try { illum[n] = A.Illumination(A.Body[n], time); } catch (e) {} }
    if (illum.Saturn) ringTilt = illum.Saturn.ring_tilt;
  });
  // screen angle (radians, canvas convention) of a direction from a point in the sky
  function screenAngle(fromEnu, towardEnu) {
    const a = SG.project(fromEnu); if (!a) return -Math.PI / 2;
    const v = norm([fromEnu[0] + towardEnu[0] * 0.002, fromEnu[1] + towardEnu[1] * 0.002, fromEnu[2] + towardEnu[2] * 0.002]);
    const b = SG.project(v); if (!b) return -Math.PI / 2;
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  function poleAngle(p) { const pe = poleEnu[p.name]; if (!pe) return -Math.PI / 2; const d = SG.dot(pe, p.enu); return screenAngle(p.enu, [pe[0] - p.enu[0] * d, pe[1] - p.enu[1] * d, pe[2] - p.enu[2] * d]); }
  function sunAngle(p) { const s = SG.planets[0].enu, d = SG.dot(s, p.enu); return screenAngle(p.enu, [s[0] - p.enu[0] * d, s[1] - p.enu[1] * d, s[2] - p.enu[2] * d]); }

  // lit disk with the bright limb toward the Sun (phaseDeg: 0 = full, 180 = new)
  function drawPhase(ctx, x, y, r, phaseDeg, angleToSun, fill, dark) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angleToSun);
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    const k = Math.cos(phaseDeg * DEG);
    ctx.fillStyle = fill; ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);           // sunward half
    if (k >= 0) ctx.ellipse(0, 0, k * r, r, 0, Math.PI / 2, Math.PI * 1.5, false);   // gibbous: bulge away from Sun
    else ctx.ellipse(0, 0, -k * r, r, 0, Math.PI / 2, -Math.PI / 2, true);           // crescent: eat into sunward half
    ctx.fill(); ctx.restore();
  }
  function drawJupiter(ctx, p, x, y, r) {
    const ang = poleAngle(p) + Math.PI / 2; // rotate so the poles are up/down the band direction
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const ry = r * 0.935; // Jupiter is squashed
    ctx.beginPath(); ctx.ellipse(0, 0, r, ry, 0, 0, 7); ctx.clip();
    const g = ctx.createLinearGradient(0, -ry, 0, ry);
    const bands = [[0, '#c9b79c'], [0.18, '#d8c6a8'], [0.28, '#a7805e'], [0.36, '#e9dcc4'], [0.44, '#efe6d4'], [0.5, '#d9c7a6'], [0.56, '#eee3cc'], [0.63, '#9b7455'], [0.7, '#b48d69'], [0.78, '#e6d9c0'], [0.88, '#cdb99a'], [1, '#b8a48a']];
    bands.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g; ctx.fillRect(-r, -ry, 2 * r, 2 * ry);
    if (r > 25) { // Great Red Spot (its longitude drifts; this just shows what it looks like)
      ctx.fillStyle = 'rgba(190, 95, 60, 0.75)'; ctx.beginPath(); ctx.ellipse(r * 0.25, ry * 0.36, r * 0.13, ry * 0.07, 0, 0, 7); ctx.fill();
    }
    const shade = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.02); shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = shade; ctx.fillRect(-r, -ry, 2 * r, 2 * ry);
    ctx.restore();
  }
  function drawSaturn(ctx, p, x, y, r) {
    const ang = poleAngle(p) + Math.PI / 2, B = ringTilt * DEG, sinB = Math.abs(Math.sin(B)) || 0.02;
    const rings = [[2.27, 2.03, 'rgba(205, 190, 160, 0.55)'], [1.95, 1.53, 'rgba(232, 218, 185, 0.9)'], [1.52, 1.24, 'rgba(160, 145, 120, 0.35)']];
    const ringHalf = (front) => {
      for (const [ro, ri, c] of rings) {
        ctx.beginPath();
        // the half of the ring nearer to us is the one below the planet when its north pole tips toward us
        const s0 = front === (B > 0) ? 0 : Math.PI, s1 = s0 + Math.PI;
        ctx.ellipse(0, 0, ro * r, ro * r * sinB, 0, s0, s1, false);
        ctx.ellipse(0, 0, ri * r, ri * r * sinB, 0, s1, s0, true);
        ctx.closePath(); ctx.fillStyle = c; ctx.fill();
      }
    };
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ringHalf(false);
    const ry = r * 0.902; // Saturn is the most squashed planet
    const g = ctx.createLinearGradient(0, -ry, 0, ry);
    g.addColorStop(0, '#c8b27e'); g.addColorStop(0.3, '#e8d6a8'); g.addColorStop(0.5, '#f1e2bb'); g.addColorStop(0.7, '#e0cb98'); g.addColorStop(1, '#b89d6a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, ry, 0, 0, 7); ctx.fill();
    ringHalf(true);
    ctx.restore();
  }
  SG.drawPlanetDetail = (ctx, p, x, y, r) => {
    if (p.name === 'Jupiter') { drawJupiter(ctx, p, x, y, r); return true; }
    if (p.name === 'Saturn') { drawSaturn(ctx, p, x, y, r); return true; }
    if (p.name === 'Moon' || p.name === 'Venus' || p.name === 'Mercury' || p.name === 'Mars') {
      const il = illum[p.name]; if (!il) return false;
      const col = { Moon: '#ece9dd', Venus: '#fbf3dc', Mercury: '#cfc6b8', Mars: '#e0855a' }[p.name];
      drawPhase(ctx, x, y, r, il.phase_angle, sunAngle(p), col, p.name === 'Moon' ? 'rgba(40,40,46,0.9)' : 'rgba(20,20,26,0.9)');
      if (p.name === 'Moon' && r > 40) { // a few big maria so it reads as the Moon (rough positions)
        ctx.save(); ctx.globalAlpha *= 0.18; ctx.fillStyle = '#55524a';
        [[-0.25, -0.3, 0.22], [0.15, -0.35, 0.16], [0.3, 0.05, 0.2], [-0.35, 0.15, 0.25], [0.05, 0.35, 0.14]].forEach(([dx, dy, rr]) => { ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, rr * r, 0, 7); ctx.fill(); });
        ctx.restore();
      }
      return true;
    }
    if (p.name === 'Uranus' || p.name === 'Neptune') {
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, p.name === 'Uranus' ? '#d6f6f7' : '#9fb8ff'); g.addColorStop(1, p.name === 'Uranus' ? '#7fbfc6' : '#3a55b5');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); return true;
    }
    return false;
  };

  // Jupiter's four big moons (Galileo's moons), at their real positions
  const JM = [['io', 'Io', '#f2e19a'], ['europa', 'Europa', '#e9e3d6'], ['ganymede', 'Ganymede', '#cfc3b3'], ['callisto', 'Callisto', '#a99f92']]
    .map(([k, name, col]) => ({ k, name, col, enu: [0, 0, 0], behind: false }));
  SG.onSky.push((toEnu, time) => {
    const J = A.GeoVector(A.Body.Jupiter, time, true), m = A.JupiterMoons(time);
    for (const o of JM) {
      const s = m[o.k]; if (!s) continue;
      const v = [J.x + s.x, J.y + s.y, J.z + s.z], d = Math.hypot(v[0], v[1], v[2]);
      o.behind = d > Math.hypot(J.x, J.y, J.z); o.eqj = [v[0] / d, v[1] / d, v[2] / d];
      toEnu(o.eqj, o.enu);
    }
  });
  SG.drawFront.push((ctx) => {
    const jup = SG.planets.find(p => p.name === 'Jupiter'); if (!jup || !jup.distAu) return;
    const { F } = SG.size(), rJ = Math.atan(71492 / (jup.distAu * AU_KM)) * F;
    if (rJ < 2.2) return; // too small to separate the moons
    const pj = SG.project(jup.enu); if (!SG.onScreen(pj, 200)) return;
    ctx.save(); ctx.font = '11px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const o of JM) {
      const pt = SG.project(o.enu); if (!pt) continue;
      if (o.behind && Math.hypot(pt[0] - pj[0], pt[1] - pj[1]) < rJ) continue; // hidden behind Jupiter
      const rr = Math.max(1.6, rJ * (o.k === 'ganymede' ? 0.037 : o.k === 'callisto' ? 0.034 : o.k === 'io' ? 0.025 : 0.022));
      ctx.fillStyle = o.col; ctx.beginPath(); ctx.arc(pt[0], pt[1], rr, 0, 7); ctx.fill();
      if (rJ > 6) { ctx.fillStyle = 'rgba(230,225,210,0.8)'; ctx.fillText(o.name, pt[0], pt[1] + rr + 3); }
    }
    ctx.restore();
  });

  // ---------------------------------------------------------------
  // 3. ISS / Hubble silhouettes at true size
  // ---------------------------------------------------------------
  const SIZE_M = { 25544: 109, 48274: 55, 20580: 13.2 };
  SG.drawFront.push((ctx) => {
    if (!SG.sats || !window.satellite || !state.layers.sats) return;
    const { F } = SG.size(), d = SG.now(), gd = { latitude: state.lat * DEG, longitude: state.lon * DEG, height: 0 };
    for (const o of SG.sats) {
      if (!o.satrec) continue;
      const pt = SG.project(o.enu); if (!SG.onScreen(pt)) continue;
      const l = SG.satLook(o, d, gd); if (!l || !l.range) continue;
      const len = (SIZE_M[o.id] || 20) / 1000 / l.range * F; // px
      if (len < 10) continue;
      // direction of travel on screen
      const l2 = SG.satLook(o, new Date(d.getTime() + 1000), gd); const p2 = l2 && SG.project(SG.azAltToEnu(l2.az, l2.alt));
      const ang = p2 ? Math.atan2(p2[1] - pt[1], p2[0] - pt[0]) : 0;
      ctx.save(); ctx.translate(pt[0], pt[1]); ctx.rotate(ang);
      ctx.fillStyle = l.sunlit ? '#e8f0f8' : '#7c8794'; ctx.strokeStyle = ctx.fillStyle;
      if (o.id === 25544 || o.id === 48274) {
        // truss with solar wings, plus pressurised modules
        ctx.lineWidth = Math.max(1, len * 0.02); ctx.beginPath(); ctx.moveTo(0, -len / 2); ctx.lineTo(0, len / 2); ctx.stroke();
        ctx.fillStyle = l.sunlit ? 'rgba(190, 150, 70, 0.9)' : '#5c5a52';
        for (const s of [-0.45, -0.33, 0.33, 0.45]) { ctx.fillRect(-len * 0.32, s * len - len * 0.04, len * 0.3, len * 0.08); ctx.fillRect(len * 0.02, s * len - len * 0.04, len * 0.3, len * 0.08); }
        ctx.fillStyle = l.sunlit ? '#f4f6f8' : '#8a949e'; ctx.fillRect(-len * 0.32, -len * 0.04, len * 0.64, len * 0.08);
      } else {
        // Hubble: tube plus two solar panels
        ctx.fillRect(-len * 0.5, -len * 0.16, len, len * 0.32);
        ctx.fillStyle = l.sunlit ? 'rgba(80, 110, 190, 0.9)' : '#3a4256'; ctx.fillRect(-len * 0.1, -len * 0.75, len * 0.2, len * 0.55); ctx.fillRect(-len * 0.1, len * 0.2, len * 0.2, len * 0.55);
      }
      ctx.restore();
    }
  });

  // ---------------------------------------------------------------
  // 4. Telescope view: real photographs of the sky (Aladin Lite, CDS)
  // ---------------------------------------------------------------
  const SURVEYS = [
    ['https://alasky.cds.unistra.fr/DSS/DSSColor/', 'Visible light', 'Digitized Sky Survey (whole sky)'],
    ['https://alasky.cds.unistra.fr/Pan-STARRS/DR1/color-z-zg-g/', 'Deep (Pan-STARRS)', 'Sharper and deeper; north of −30°'],
    ['https://alasky.cds.unistra.fr/SDSS/DR9/color/', 'Deep (SDSS)', 'Sloan survey; parts of the northern sky'],
    ['https://alasky.cds.unistra.fr/2MASS/Color/', 'Infrared', 'Sees through dust (2MASS)'],
    ['https://alasky.cds.unistra.fr/MellingerRGB/', 'Wide view', 'Whole-sky photo mosaic, best zoomed out'],
  ];
  // largest dimension of each deep-sky object, in arcminutes (from d3-celestial's Messier data)
  const DIMS = {"M1":6.0,"M2":13.0,"M3":16.0,"M4":26.0,"M5":17.0,"M6":15.0,"M7":80.0,"M8":90.0,"M9":9.0,"M10":15.0,"M11":14.0,"M12":14.0,"M13":17.0,"M14":12.0,"M15":12.0,"M16":7.0,"M17":46.0,"M18":9.0,"M19":14.0,"M20":29.0,"M21":13.0,"M22":24.0,"M23":27.0,"M24":90.0,"M25":32.0,"M26":15.0,"M27":8.0,"M28":11.0,"M29":7.0,"M30":11.0,"M31":190.0,"M32":9.0,"M33":71.0,"M34":35.0,"M35":28.0,"M36":12.0,"M37":24.0,"M38":21.0,"M39":32.0,"M41":38.0,"M42":66.0,"M43":20.0,"M44":95.0,"M45":110.0,"M46":27.0,"M47":30.0,"M48":54.0,"M49":10.0,"M50":16.0,"M51":11.0,"M52":13.0,"M53":13.0,"M54":9.0,"M55":19.0,"M56":7.0,"M57":1.0,"M58":6.0,"M59":5.0,"M60":7.0,"M61":7.0,"M62":14.0,"M63":13.0,"M64":10.0,"M65":10.0,"M66":9.0,"M67":30.0,"M68":12.0,"M69":7.0,"M70":8.0,"M71":7.0,"M72":6.0,"M74":11.0,"M75":6.0,"M76":2.0,"M77":7.0,"M78":8.0,"M79":9.0,"M80":9.0,"M81":27.0,"M82":11.0,"M83":13.0,"M84":7.0,"M85":7.0,"M86":9.0,"M87":8.0,"M88":7.0,"M89":5.0,"M90":10.0,"M91":5.0,"M92":11.0,"M93":22.0,"M94":11.0,"M95":3.0,"M96":8.0,"M97":3.0,"M98":10.0,"M99":5.0,"M100":7.0,"M101":29.0,"M102":5.0,"M103":6.0,"M104":9.0,"M105":5.0,"M106":19.0,"M107":10.0,"M108":9.0,"M109":8.0,"M110":22.0,"NGC 869/884":60,"NGC 5139":36,"NGC 104":31,"LMC":645,"SMC":320,"NGC 3372":120,"Sgr A*":60,"Mel 25":330};
  let aladin = null, aladinLoading = null, surveyIdx = 0, AL = null;
  function ensureAladin() {
    if (aladinLoading) return aladinLoading;
    // Aladin Lite ships as an ES module; import it on demand so it never loads unless used
    aladinLoading = import('./vendor/aladin.js').then(m => { AL = m.default; return AL.init; });
    return aladinLoading;
  }
  function buildScope() {
    if ($('scope')) return;
    const el = document.createElement('div'); el.id = 'scope';
    el.innerHTML = `<div class="sc-head"><div><b id="scTitle">Telescope view</b><br><span class="muted" id="scSub">Real photographs of the sky. Pinch or scroll to zoom.</span></div><button class="x" id="scClose" aria-label="Close">✕</button></div>
      <div id="aladinBox"><div class="sc-load" id="scLoad">Opening the telescope…</div></div>
      <div class="sc-surveys" id="scSurveys">${SURVEYS.map((s, i) => `<button class="pill${i === 0 ? ' on' : ''}" data-i="${i}" title="${esc(s[2])}">${esc(s[1])}</button>`).join('')}</div>
      <div class="sc-credit">Images: CDS Aladin Lite · DSS / STScI · Pan-STARRS · SDSS · 2MASS · Mellinger</div>`;
    document.body.appendChild(el);
    $('scClose').onclick = () => el.classList.remove('open');
    el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
      surveyIdx = +b.dataset.i; el.querySelectorAll('[data-i]').forEach(x => x.classList.toggle('on', x === b));
      if (aladin) try { aladin.setBaseImageLayer(SURVEYS[surveyIdx][0]); } catch (e) {}
    });
  }
  SG.openScope = (ra, dec, fovDeg, title) => {
    buildScope();
    $('scope').classList.add('open');
    $('scTitle').textContent = title || 'Telescope view';
    $('scSub').textContent = `RA ${(ra / 15).toFixed(2)}h · Dec ${dec >= 0 ? '+' : ''}${dec.toFixed(2)}° · pinch or scroll to zoom`;
    const fov = Math.max(0.05, Math.min(60, fovDeg || 1));
    ensureAladin().then(() => {
      $('scLoad') && $('scLoad').remove();
      if (!aladin) {
        aladin = AL.aladin('#aladinBox', {
          survey: SURVEYS[surveyIdx][0], fov, target: `${ra} ${dec}`, cooFrame: 'ICRS', projection: 'SIN',
          showReticle: true, showZoomControl: false, showFullscreenControl: false, showLayersControl: false, showGotoControl: false,
          showFrame: false, showCooGridControl: false, showSimbadPointerControl: false, showProjectionControl: false,
          showSettingsControl: false, showContextMenu: false, showStatusBar: false, showCooLocation: false,
        });
      } else { aladin.gotoRaDec(ra, dec); aladin.setFoV(fov); }
    }).catch((e) => { console.warn('telescope view', e); aladinLoading = null; const l = $('scLoad'); if (l) l.textContent = 'Couldn\'t open the telescope view (it needs a connection and WebGL 2).'; });
  };
  function radecOf(o) {
    const v = o.eqj || (o.enu && SG.enuToEqj ? SG.enuToEqj(o.enu) : null); if (!v) return null;
    return [((Math.atan2(v[1], v[0]) / DEG) + 360) % 360, Math.asin(Math.max(-1, Math.min(1, v[2]))) / DEG];
  }
  function scopeFov(o) {
    if (o.kind === 'dso') { const d = DIMS[o.id] || DIMS[o.desig]; return d ? Math.max(0.15, d / 60 * 2.2) : 0.6; }
    if (o.kind === 'con') return 30;
    return 0.5;
  }
  // button on star / deep-sky / constellation cards
  SG.cardExtras.push((o) => (o.kind === 'dso' || o.kind === 'star' || o.kind === 'con') ? {
    html: '<button class="pill" data-scope>🔭 Telescope view</button>',
    bind: (el) => { const b = el.querySelector('[data-scope]'); if (b) b.onclick = () => { const rd = radecOf(o); if (rd) SG.openScope(rd[0], rd[1], scopeFov(o), SG.displayName(o)); }; }
  } : null);
  // when zoomed in on empty sky, offer real photos of that spot
  let hintEl = null;
  SG.onFrame.push(() => {
    const show = state.fov < 3 && !(SG.journeyActive && SG.journeyActive()) && !$('scope')?.classList.contains('open') && !document.getElementById('card').classList.contains('open');
    if (!hintEl) {
      hintEl = document.createElement('button'); hintEl.id = 'scopeHint'; hintEl.className = 'pill';
      hintEl.textContent = '🔭 See real telescope photos here';
      hintEl.onclick = () => { const v = SG.enuToEqj && SG.enuToEqj(SG.cam().f); if (!v) return; const ra = ((Math.atan2(v[1], v[0]) / DEG) + 360) % 360, dec = Math.asin(v[2]) / DEG; SG.openScope(ra, dec, Math.max(0.1, state.fov * 1.2), 'This spot in the sky'); };
      document.body.appendChild(hintEl);
    }
    hintEl.style.display = show ? '' : 'none';
  });
  // zoom readout while pinching
  let lastFov = state.fov, fovT = 0;
  SG.onFrame.push(() => {
    if (Math.abs(state.fov - lastFov) / lastFov > 0.01 && state.fov < 10) {
      lastFov = state.fov; clearTimeout(fovT);
      const mag = 60 / state.fov; // vs. the naked-eye ~60° view
      SG.toast(`Zoom ×${mag < 10 ? mag.toFixed(1) : Math.round(mag)} · field ${state.fov >= 1 ? state.fov.toFixed(1) + '°' : (state.fov * 60).toFixed(state.fov < 0.2 ? 1 : 0) + '′'}`, 900);
    } else if (state.fov >= 10) { lastFov = state.fov;
    }
  });
})();

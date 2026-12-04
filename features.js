/* Stargaze — extra features, plugged into app.js through window.SG:
 * Milky Way, meteor showers, space stations, tonight's score, eclipses, quests,
 * deep sky tonight, mysteries, birthday light-year star & real sun sign, named stars, share a sky.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { A, DEG, state, stars, planets, dsos, conLabels, esc } = SG;
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const norm = SG.norm, dot = SG.dot;
  const fmtTime = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const fmtDay = (d) => d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const fmtDate = (d) => d.getFullYear() > 0 ? d.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' }) : `${d.toLocaleDateString([], { month: 'long', day: 'numeric' })}, ${1 - d.getFullYear()} BCE`;
  const relDays = (ms) => { const d = Math.round(ms / 86400000); return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d > 0 ? `in ${d} days` : d === -1 ? 'yesterday' : `${-d} days ago`; };

  // ---------- persistent personal data ----------
  const KEY = 'stargaze-x';
  let me = { bday: '', named: [], quests: {}, badges: [], active: null };
  try { Object.assign(me, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const saveMe = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch (e) {} };

  // ---------- object lookup by name ----------
  function findObj(t) {
    if (!t) return null;
    if (t.planet) return planets.find(p => p.name === t.planet);
    if (t.star) return stars.find(s => s.name === t.star);
    if (t.dso) return dsos.find(d => d.id === t.dso || d.name === t.dso);
    if (t.con) return conLabels.find(c => c.id === t.con || c.name === t.con);
    if (t.radec) return pointObj(t.radec[0], t.radec[1], t.label || 'Here');
    return null;
  }
  const points = []; // free sky points (mystery targets etc.), kept in ENU by onSky
  function pointObj(ra, dec, name) {
    let p = points.find(x => x.name === name);
    if (!p) { p = { kind: 'point', name, eqj: SG.radecToEqj(ra, dec), enu: [0, 0, 0] }; points.push(p); SG.updateSky(); }
    return p;
  }
  SG.onSky.push((toEnu) => { for (const p of points) toEnu(p.eqj, p.enu); });
  SG.cards.point = (o) => ({ html: `<h2>${esc(o.name)}</h2><div class="sub">A spot in the sky</div><div class="cardActions"><button class="pill" data-pt>◎ Point me there</button></div>`, bind: (el) => el.querySelector('[data-pt]').onclick = () => SG.setTarget(o) });

  // =====================================================================
  // 1. MILKY WAY
  // =====================================================================
  const MW = (window.SKY_MW || []).map(level => level.map(ring => ring.map(([ra, dec]) => ({ eqj: SG.radecToEqj(ra, dec), enu: [0, 0, 0] }))));
  SG.onSky.push((toEnu) => { for (const lv of MW) for (const ring of lv) for (const p of ring) toEnu(p.eqj, p.enu); });
  SG.drawBack.push((ctx) => {
    if (!state.layers.milkyway || !MW.length) return;
    const sun = SG.sunAlt(); if (sun > -4) return;
    const fade = clamp((-4 - sun) / 10, 0, 1) * (1 - 0.6 * (SG.moon() ? SG.moon().frac : 0) * (planets[1].alt > 0 ? 1 : 0));
    const { W, H, F } = SG.size(), NEAR = 0.02;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    MW.forEach((lv, li) => {
      ctx.beginPath();
      for (const ring of lv) {
        // clip ring against the near plane in camera space (Sutherland–Hodgman), then project
        const cs = ring.map(p => SG.toCam(p.enu)), out = [];
        for (let i = 0; i < cs.length; i++) {
          const a = cs[i], b = cs[(i + 1) % cs.length], ain = a[2] >= NEAR, bin = b[2] >= NEAR;
          if (ain) out.push(a);
          if (ain !== bin) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
        }
        if (out.length < 3) continue;
        out.forEach((c, i) => { const x = W / 2 + F * c[0] / c[2], y = H / 2 - F * c[1] / c[2]; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.closePath();
      }
      ctx.fillStyle = SG.pink() ? `rgba(255, 170, 220, ${0.035 * fade})` : `rgba(170, 185, 255, ${(li === 0 ? 0.03 : 0.04) * fade})`;
      ctx.fill('evenodd');
    });
    ctx.restore();
  });

  // =====================================================================
  // 2. METEOR SHOWERS
  // =====================================================================
  // Peak dates vary by about a day from year to year. ZHR = rate under ideal dark skies.
  const SHOWERS = [
    { id: 'qua', name: 'Quadrantids', peak: [1, 3], from: [12, 28], to: [1, 12], ra: 230, dec: 49, zhr: 110, parent: 'asteroid 2003 EH1', note: 'A sharp peak lasting only a few hours. Best after midnight.' },
    { id: 'lyr', name: 'Lyrids', peak: [4, 22], from: [4, 14], to: [4, 30], ra: 271, dec: 34, zhr: 18, parent: 'Comet Thatcher', note: 'One of the oldest recorded showers: Chinese observers noted it in 687 BCE.' },
    { id: 'eta', name: 'Eta Aquariids', peak: [5, 6], from: [4, 19], to: [5, 28], ra: 338, dec: -1, zhr: 50, parent: 'Halley\'s Comet', note: 'Bits of Halley\'s Comet. Best in the hour before dawn, especially from the south.' },
    { id: 'sda', name: 'Southern Delta Aquariids', peak: [7, 30], from: [7, 12], to: [8, 23], ra: 340, dec: -16, zhr: 25, parent: 'Comet 96P/Machholz', note: 'Faint but steady, overlapping the start of the Perseids.' },
    { id: 'per', name: 'Perseids', peak: [8, 12], from: [7, 17], to: [8, 24], ra: 48, dec: 58, zhr: 100, parent: 'Comet Swift–Tuttle', note: 'The summer favorite: warm nights and lots of bright meteors with long trails.' },
    { id: 'dra', name: 'Draconids', peak: [10, 8], from: [10, 6], to: [10, 10], ra: 262, dec: 54, zhr: 10, parent: 'Comet Giacobini–Zinner', note: 'Usually quiet, but it has produced surprise storms. Best in the evening.' },
    { id: 'ori', name: 'Orionids', peak: [10, 21], from: [10, 2], to: [11, 7], ra: 95, dec: 16, zhr: 20, parent: 'Halley\'s Comet', note: 'More bits of Halley\'s Comet. Fast meteors, best before dawn.' },
    { id: 'leo', name: 'Leonids', peak: [11, 17], from: [11, 6], to: [11, 30], ra: 152, dec: 22, zhr: 15, parent: 'Comet Tempel–Tuttle', note: 'Famous for storms of thousands per hour, in 1833, 1966 and 1999–2001.' },
    { id: 'gem', name: 'Geminids', peak: [12, 14], from: [12, 4], to: [12, 20], ra: 112, dec: 33, zhr: 150, parent: 'asteroid 3200 Phaethon', note: 'Usually the best shower of the year: bright, slow and colorful, and good from mid-evening.' },
    { id: 'urs', name: 'Ursids', peak: [12, 22], from: [12, 17], to: [12, 26], ra: 217, dec: 76, zhr: 10, parent: 'Comet Tuttle', note: 'A modest shower near the Little Dipper, right around the winter solstice.' },
  ];
  const mdMs = (y, md, h = 0) => new Date(y, md[0] - 1, md[1], h).getTime();
  function showerWindow(sh, ref) {
    // the occurrence whose peak is nearest to ref (this year, last year or next)
    const y = ref.getFullYear(); let best = null;
    for (const yy of [y - 1, y, y + 1]) {
      const peak = mdMs(yy, sh.peak, 2);
      const from = mdMs(sh.from[0] > sh.peak[0] ? yy - 1 : yy, sh.from), to = mdMs(sh.to[0] < sh.peak[0] ? yy + 1 : yy, sh.to, 23);
      if (!best || Math.abs(peak - ref) < Math.abs(best.peak - ref)) best = { peak, from, to };
    }
    return best;
  }
  const radiants = SHOWERS.map(sh => ({ kind: 'radiant', name: sh.name, sh, eqj: SG.radecToEqj(sh.ra, sh.dec), enu: [0, 0, 0], active: false }));
  SG.onSky.push((toEnu, time, obs, date) => {
    for (const r of radiants) { toEnu(r.eqj, r.enu); const w = showerWindow(r.sh, date); r.active = date >= w.from && date <= w.to; r.w = w; }
  });
  radiants.forEach(r => SG.addSearch(r, [r.name, r.name + ' meteor shower'], 'Meteor shower', 2));
  let meteors = [], lastSpawn = 0;
  function unproject(px, py) { const c = SG.cam(), { W, H, F } = SG.size(); const x = px - W / 2, y = H / 2 - py; return norm([c.r[0] * x + c.u[0] * y + c.f[0] * F, c.r[1] * x + c.u[1] * y + c.f[1] * F, c.r[2] * x + c.u[2] * y + c.f[2] * F]); }
  SG.drawFront.push((ctx) => {
    if (!state.layers.meteors) return;
    const dark = SG.sunAlt() < -10;
    ctx.save();
    for (const r of radiants) {
      if (!r.active && r !== state.target) continue;
      const p = SG.project(r.enu); if (!SG.onScreen(p)) continue;
      ctx.strokeStyle = 'rgba(150, 230, 255, 0.85)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; ctx.moveTo(p[0] + Math.cos(a) * 5, p[1] + Math.sin(a) * 5); ctx.lineTo(p[0] + Math.cos(a) * (k % 2 ? 10 : 15), p[1] + Math.sin(a) * (k % 2 ? 10 : 15)); }
      ctx.stroke();
      ctx.font = '600 12px -apple-system, system-ui, sans-serif'; ctx.fillStyle = 'rgba(170, 235, 255, 0.95)'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(r.name, p[0] + 18, p[1]);
      SG.addVisible(r, p[0], p[1], 1);
    }
    // shooting stars from active radiants that are above the horizon
    const now = performance.now();
    const act = radiants.filter(r => r.active && r.enu[2] > 0);
    if (dark && act.length && now - lastSpawn > 900) {
      lastSpawn = now;
      for (const r of act) {
        const daysOff = Math.abs(SG.now() - r.w.peak) / 86400000;
        const rate = r.sh.zhr * Math.max(0.05, Math.exp(-daysOff / 1.5)) * r.enu[2]; // per hour, roughly
        if (Math.random() < rate / 240) { // exaggerated so you see a few: ZHR 150 ≈ one every few seconds near peak
          const { W, H } = SG.size();
          for (let tries = 0; tries < 6; tries++) {
            const d = unproject(Math.random() * W, Math.random() * H * 0.75);
            if (d[2] < 0.05) continue;
            const c = dot(d, r.enu); if (c > 0.985 || c < 0.2) continue;
            const v = norm([d[0] * c - r.enu[0], d[1] * c - r.enu[1], d[2] * c - r.enu[2]]);
            meteors.push({ d, v, t0: now, dur: 450 + Math.random() * 500, len: 0.12 + Math.random() * 0.18 });
            break;
          }
        }
      }
    }
    meteors = meteors.filter(m => now - m.t0 < m.dur);
    for (const m of meteors) {
      const k = (now - m.t0) / m.dur, s1 = m.len * k, s0 = Math.max(0, s1 - 0.08);
      const at = (s) => SG.project(norm([m.d[0] + m.v[0] * s, m.d[1] + m.v[1] * s, m.d[2] + m.v[2] * s]));
      const a = at(s0), b = at(s1); if (!a || !b) continue;
      const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,240,${0.9 * (1 - k * 0.6)})`);
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.restore();
  });
  function showerCard(r) {
    const w = showerWindow(r.sh, SG.now()), peak = new Date(w.peak);
    const moonAt = A.Illumination(A.Body.Moon, A.MakeTime(peak)).phase_fraction;
    const { alt } = SG.enuToAzAlt(r.enu);
    return {
      html: `<h2>${esc(r.name)}</h2><div class="sub">Meteor shower · radiant in ${esc(SG.conName[A.Constellation(r.sh.ra / 15, r.sh.dec).symbol] || '')}</div>
      <div class="facts"><span>peak ~${esc(fmtDay(peak))}</span><span>${relDays(w.peak - SG.now())}</span><span>up to ${r.sh.zhr}/hr</span><span>Moon ${Math.round(moonAt * 100)}% lit at peak</span><span>radiant ${alt > 0 ? Math.round(alt) + '° up' : 'below horizon'}</span></div>
      <p>${esc(r.sh.note)}</p>
      <p class="light">These are dust grains from ${esc(r.sh.parent)}, hitting our air at tens of kilometres per second and burning up 80–100 km overhead. Meteors can appear anywhere in the sky, but their trails all point back to the radiant.</p>
      <p class="muted">Tip: get away from city lights, let your eyes adjust for 20 minutes, lie back and look about halfway up. ${moonAt > 0.6 ? 'This year a bright Moon will wash out the fainter ones.' : ''}</p>
      <div class="cardActions"><button class="pill" data-pt>◎ Point me there</button><button class="pill" data-peak>Show peak night</button><button class="pill" data-share>↗ Share</button></div>`,
      bind: (el) => {
        el.querySelector('[data-pt]').onclick = () => SG.setTarget(r);
        el.querySelector('[data-share]').onclick = () => SG.shareObj(r);
        el.querySelector('[data-peak]').onclick = () => { const t = new Date(w.peak); t.setHours(23, 30, 0, 0); jumpTo(t, `${r.name} peak`, r); };
      }
    };
  }
  SG.cards.radiant = (o) => showerCard(o);

  // jump the clock to a moment at the current place (keeps the clock running so things move)
  function jumpTo(date, label, target) {
    if (state.event) SG.backToNow();
    state.baseTime = null; state.timeOffsetMin = Math.round((date.getTime() - Date.now()) / 60000);
    SG.updateSky(); SG.closePanels();
    if (target) SG.setTarget(target);
    SG.toast(`${label}: ${fmtDay(date)}, ${fmtTime(date)}. Tap Time → Back to now to return.`, 4500);
  }

  // =====================================================================
  // 3. SPACE STATIONS (ISS, Tiangong, Hubble) via satellite.js
  // =====================================================================
  const SATS = [
    { id: 25544, name: 'ISS', full: 'International Space Station', wiki: 'International Space Station', blurb: 'Home to astronauts since November 2000. It\'s as long as a football field and circles Earth about every 92 minutes, so the crew sees 16 sunrises a day. When it catches the sunlight it\'s one of the brightest things in the sky.' },
    { id: 48274, name: 'Tiangong', full: 'Tiangong space station', wiki: 'Tiangong space station', blurb: 'China\'s space station, crewed since 2021. "Tiangong" means "Heavenly Palace."' },
    { id: 20580, name: 'Hubble', full: 'Hubble Space Telescope', wiki: 'Hubble Space Telescope', blurb: 'Launched in 1990, Hubble has taken some of the most famous pictures of space ever made. It\'s about the size of a school bus.' },
  ];
  const satObjs = SATS.map(s => ({ kind: 'sat', ...s, enu: [0, 0, -1], alt: -90, az: 0, sunlit: false, satrec: null, passes: [] }));
  satObjs.forEach(o => SG.addSearch(o, [o.name, o.full, o.name === 'ISS' ? 'Space Station' : ''].filter(Boolean), 'Space station', 0));
  let tleStatus = 'loading';
  async function loadTLE() {
    const ids = SATS.map(s => s.id).join(',');
    const cached = (() => { try { return JSON.parse(localStorage.getItem('stargaze-tle') || 'null'); } catch (e) { return null; } })();
    let text = null;
    if (cached && Date.now() - cached.t < 12 * 3600000) text = cached.text;
    if (!text) {
      for (const url of [`/api/tle?ids=${ids}`, ...SATS.map(s => `https://celestrak.org/NORAD/elements/gp.php?CATNR=${s.id}&FORMAT=TLE`)]) {
        try {
          const r = await fetch(url); if (!r.ok) continue; const t = await r.text();
          if (!/^1 /m.test(t)) continue;
          text = url.startsWith('/api') ? t : (text || '') + '\n' + t;
          if (url.startsWith('/api')) break;
        } catch (e) { /* try next */ }
      }
      if (text) try { localStorage.setItem('stargaze-tle', JSON.stringify({ t: Date.now(), text })); } catch (e) {}
      else if (cached) text = cached.text;
    }
    if (!text || !window.satellite) { tleStatus = 'offline'; return; }
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length - 1; i++) {
      if (lines[i].startsWith('1 ') && lines[i + 1].startsWith('2 ')) {
        const id = parseInt(lines[i].slice(2, 7), 10), o = satObjs.find(s => s.id === id);
        if (o) try { o.satrec = satellite.twoline2satrec(lines[i], lines[i + 1]); } catch (e) {}
      }
    }
    tleStatus = satObjs.some(o => o.satrec) ? 'ok' : 'offline';
    SG.updateSky();
  }
  function sunEci(date) { const v = A.GeoVector(A.Body.Sun, A.MakeTime(date), false); const l = Math.hypot(v.x, v.y, v.z); return [v.x / l, v.y / l, v.z / l]; }
  function satLook(o, date, gd, sun) {
    const pv = satellite.propagate(o.satrec, date); if (!pv || !pv.position) return null;
    const gmst = satellite.gstime(date), ecf = satellite.eciToEcf(pv.position, gmst), la = satellite.ecfToLookAngles(gd, ecf);
    const p = pv.position, s = sun || sunEci(date), along = p.x * s[0] + p.y * s[1] + p.z * s[2];
    const perp = Math.hypot(p.x - s[0] * along, p.y - s[1] * along, p.z - s[2] * along);
    const sunlit = along > 0 || perp > 6371;
    return { az: la.azimuth / DEG, alt: la.elevation / DEG, sunlit, height: satellite.eciToGeodetic(pv.position, gmst).height, range: la.rangeSat };
  }
  SG.sats = satObjs; SG.satLook = satLook;
  SG.onSky.push((toEnu, time, obs, date) => {
    if (!window.satellite) return;
    const gd = { latitude: state.lat * DEG, longitude: state.lon * DEG, height: 0 };
    const sun = sunEci(date);
    for (const o of satObjs) {
      if (!o.satrec) continue;
      const l = satLook(o, date, gd, sun); if (!l) continue;
      Object.assign(o, l); o.enu = SG.azAltToEnu(l.az, l.alt);
    }
  });
  SG.drawFront.push((ctx) => {
    if (!state.layers.sats || !window.satellite) return;
    const date = SG.now(), gd = { latitude: state.lat * DEG, longitude: state.lon * DEG, height: 0 };
    for (const o of satObjs) {
      if (!o.satrec || (o.alt < -2 && o !== state.target)) continue;
      // live position each frame (they move fast)
      const l = satLook(o, date, gd); if (!l) continue;
      o.enu = SG.azAltToEnu(l.az, l.alt); o.alt = l.alt; o.az = l.az;
      if (o.alt > 0) {
        // dotted track for the next 5 minutes
        ctx.save(); ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(160, 255, 200, 0.5)'; ctx.lineWidth = 1.2; ctx.beginPath();
        let prev = null;
        for (let s = 0; s <= 300; s += 15) { const q = satLook(o, new Date(date.getTime() + s * 1000), gd); if (!q) break; const p = SG.project(SG.azAltToEnu(q.az, q.alt)); if (p && prev) { ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); } prev = p; }
        ctx.stroke(); ctx.restore();
      }
      const p = SG.project(o.enu); if (!SG.onScreen(p)) continue;
      const lit = l.sunlit && SG.sunAlt() < -4;
      ctx.fillStyle = lit ? '#eafff2' : 'rgba(160, 200, 180, 0.6)'; ctx.shadowColor = '#b6ffd6'; ctx.shadowBlur = lit ? 12 : 0;
      ctx.beginPath(); ctx.rect(p[0] - 3, p[1] - 3, 6, 6); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(180, 255, 210, 0.8)'; ctx.beginPath(); ctx.moveTo(p[0] - 10, p[1]); ctx.lineTo(p[0] - 5, p[1]); ctx.moveTo(p[0] + 5, p[1]); ctx.lineTo(p[0] + 10, p[1]); ctx.stroke();
      ctx.font = '600 12px -apple-system, system-ui, sans-serif'; ctx.fillStyle = '#b6ffd6'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(o.name + (lit ? '' : ' (in shadow)'), p[0] + 13, p[1]);
      SG.addVisible(o, p[0], p[1], 1);
    }
  });
  function findPasses(o, startMs, hours = 72) {
    const out = [], gd = { latitude: state.lat * DEG, longitude: state.lon * DEG, height: 0 };
    let cur = null;
    for (let t = startMs; t < startMs + hours * 3600000; t += 20000) {
      const d = new Date(t), l = satLook(o, d, gd); if (!l) continue;
      if (l.alt > 10) {
        const vis = l.sunlit && A.Horizon(A.MakeTime(d), new A.Observer(state.lat, state.lon, 0), ...(() => { const e = A.Equator(A.Body.Sun, A.MakeTime(d), new A.Observer(state.lat, state.lon, 0), true, true); return [e.ra, e.dec]; })(), null).altitude < -6;
        if (!cur) cur = { start: d, startAz: l.az, maxAlt: l.alt, maxT: d, visible: false };
        if (l.alt > cur.maxAlt) { cur.maxAlt = l.alt; cur.maxT = d; }
        if (vis) cur.visible = true;
        cur.end = d; cur.endAz = l.az;
      } else if (cur) { out.push(cur); cur = null; if (out.length >= 12) break; }
    }
    return out;
  }
  SG.cards.sat = (o) => {
    const passes = o.satrec ? findPasses(o, SG.now().getTime(), 72).filter(p => p.visible).slice(0, 3) : [];
    return {
      html: `<h2>${esc(o.full)}</h2><div class="sub">${o.alt > 0 ? `Up now: ${SG.compass(o.az)}, ${Math.round(o.alt)}° high` : 'Below the horizon right now'}${o.height ? ` · ${Math.round(o.height)} km up` : ''}</div>
      <p>${esc(o.blurb)}</p>
      ${passes.length ? `<p class="light">Next visible passes: ${passes.map(p => `${esc(fmtDay(p.start))} ${esc(fmtTime(p.start))} (max ${Math.round(p.maxAlt)}°, ${SG.compass(p.startAz)} → ${SG.compass(p.endAz)})`).join(' · ')}</p>` : '<p class="muted">No bright passes in the next 3 days. It only shows up when it\'s sunlit while your sky is dark, near dawn or dusk.</p>'}
      <div class="wiki" data-wiki><span class="muted">Loading from Wikipedia…</span></div>
      <div class="cardActions"><button class="pill" data-pt>◎ Point me there</button>${passes.length ? '<button class="pill" data-next>Show next pass</button>' : ''}<button class="pill" data-share>↗ Share</button></div>`,
      bind: (el) => {
        el.querySelector('[data-pt]').onclick = () => SG.setTarget(o);
        el.querySelector('[data-share]').onclick = () => SG.shareObj(o);
        if (passes.length) el.querySelector('[data-next]').onclick = () => jumpTo(new Date(passes[0].start.getTime() - 60000), `${o.name} pass`, o);
        wikiInto(el.querySelector('[data-wiki]'), [o.wiki]);
      }
    };
  };
  function wikiInto(box, titles) {
    SG.wikiSummary(titles).then(w => {
      if (!box) return;
      if (!w) { box.innerHTML = `<a href="https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(titles[0])}" target="_blank" rel="noopener">Look it up on Wikipedia →</a>`; return; }
      const text = w.extract.length > 500 ? w.extract.slice(0, 500).replace(/\s+\S*$/, '') + '…' : w.extract;
      box.innerHTML = (w.thumb ? `<img src="${esc(w.thumb)}" alt="" onerror="this.remove()">` : '') + `<p>${esc(text)}</p><a href="${esc(w.url || '#')}" target="_blank" rel="noopener">Read more on Wikipedia →</a><div class="src">From Wikipedia, CC BY-SA</div>`;
    });
  }
  loadTLE();

  // =====================================================================
  // 4. ECLIPSES (+ coppery Moon during lunar eclipses)
  // =====================================================================
  SG.onSky.push((toEnu, time) => {
    const m = A.GeoVector(A.Body.Moon, time, true), s = A.GeoVector(A.Body.Sun, time, true);
    const sep = 180 - A.AngleBetween(m, s); // angle from the anti-Sun point
    SG.moonTint = clamp((0.95 - sep) / 0.45, 0, 1);
  });
  function nextEclipses(n = 3) {
    const obs = new A.Observer(state.lat, state.lon, 0), start = A.MakeTime(SG.now());
    const solar = []; let e = A.SearchLocalSolarEclipse(start, obs), guard = 0;
    while (solar.length < n && guard++ < 60) { if (e.peak.altitude > 0 && e.obscuration > 0.05) solar.push(e); e = A.NextLocalSolarEclipse(e.peak.time, obs); }
    const lunar = []; let l = A.SearchLunarEclipse(start); guard = 0;
    while (lunar.length < n && guard++ < 40) {
      if (l.kind !== 'penumbral') {
        const eq = A.Equator(A.Body.Moon, l.peak, obs, true, true), alt = A.Horizon(l.peak, obs, eq.ra, eq.dec, 'normal').altitude;
        if (alt > 0) lunar.push({ ...l, alt });
      }
      l = A.NextLunarEclipse(l.peak);
    }
    return { solar, lunar };
  }
  function eclipseEvent(kind, isSolar, t) {
    const date = t.date;
    const title = `${kind[0].toUpperCase() + kind.slice(1)} ${isSolar ? 'solar' : 'lunar'} eclipse`;
    return {
      id: 'ecl', title, date: `${fmtDate(date)}, ${fmtTime(date)}`, place: state.event ? state.event.place : (state.locReal ? 'your location' : 'Denver'),
      lat: state.lat, lon: state.lon, utc: [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes()],
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone, target: { planet: isSolar ? 'Sun' : 'Moon' }, fov: 30,
      text: isSolar
        ? (kind === 'total' ? 'The Moon completely covers the Sun. The sky goes dark, stars and planets appear, and the Sun\'s glowing corona shines around a black disk. Only look without eclipse glasses during the brief total phase.' : kind === 'annular' ? 'The Moon is a little too far from Earth to cover the Sun completely, leaving a blazing "ring of fire." Always use certified eclipse glasses.' : 'The Moon takes a bite out of the Sun. Always use certified eclipse glasses or a pinhole projector — never look directly.')
        : (kind === 'total' ? 'Earth\'s shadow completely covers the Moon, turning it coppery red: that\'s the light of every sunrise and sunset on Earth, bent onto the Moon. Totally safe to watch with your eyes.' : 'Part of the Moon slips into Earth\'s dark shadow, as if something took a bite out of it. Totally safe to watch.')
    };
  }

  // =====================================================================
  // 5. TONIGHT'S SCORE (Open-Meteo cloud forecast + Moon + darkness)
  // =====================================================================
  let wx = null, wxKey = '';
  async function loadWeather() {
    const k = `${state.lat.toFixed(2)},${state.lon.toFixed(2)}`;
    if (wx && wxKey === k && Date.now() - wx.t < 30 * 60000) return wx;
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${state.lat.toFixed(3)}&longitude=${state.lon.toFixed(3)}&hourly=cloud_cover&forecast_days=3&timeformat=unixtime&timezone=auto`);
    if (!r.ok) throw new Error('weather');
    const j = await r.json(); wx = { t: Date.now(), time: j.hourly.time.map(x => x * 1000), cloud: j.hourly.cloud_cover }; wxKey = k; return wx;
  }
  function darkWindow(fromDate) {
    const obs = new A.Observer(state.lat, state.lon, 0), t0 = A.MakeTime(fromDate);
    const sunEq = A.Equator(A.Body.Sun, t0, obs, true, true), sunAltNow = A.Horizon(t0, obs, sunEq.ra, sunEq.dec, null).altitude;
    // if it's already dark, the window started earlier: search from 14 h ago
    const startSearch = sunAltNow < -12 ? A.MakeTime(new Date(fromDate.getTime() - 14 * 3600000)) : t0;
    const dusk = A.SearchAltitude(A.Body.Sun, obs, -1, startSearch, 2, -12);
    const dawn = dusk && A.SearchAltitude(A.Body.Sun, obs, +1, dusk, 2, -12);
    return dusk && dawn ? { dusk: dusk.date, dawn: dawn.date } : null;
  }
  async function renderTonight(el) {
    if (state.event || Math.abs(state.timeOffsetMin) > 720 || state.baseTime !== null) { el.innerHTML = '<p class="muted">Tonight\'s forecast is for the live sky. Go back to now (Time panel) to see it.</p>'; return; }
    const win = darkWindow(new Date());
    if (!win) { el.innerHTML = '<p class="muted">The Sun doesn\'t get far enough below the horizon here tonight for real darkness.</p>'; return; }
    el.innerHTML = '<p class="muted">Checking the forecast…</p>';
    let w = null; try { w = await loadWeather(); } catch (e) {}
    const obs = new A.Observer(state.lat, state.lon, 0);
    const hours = []; // from 2h before dusk to 2h after dawn
    for (let t = Math.floor(win.dusk.getTime() / 3600000) * 3600000 - 2 * 3600000; t <= win.dawn.getTime() + 2 * 3600000; t += 3600000) {
      const tt = A.MakeTime(new Date(t)), me = A.Equator(A.Body.Moon, tt, obs, true, true), malt = A.Horizon(tt, obs, me.ra, me.dec, null).altitude;
      const frac = A.Illumination(A.Body.Moon, tt).phase_fraction;
      let cloud = null; if (w) { const i = w.time.findIndex(x => Math.abs(x - t) < 1800000); if (i >= 0) cloud = w.cloud[i]; }
      const darkHr = t >= win.dusk.getTime() - 1800000 && t <= win.dawn.getTime() + 1800000;
      const moonPenalty = malt > 0 ? frac * Math.min(1, Math.sin(malt * DEG) * 2) : 0;
      const score = darkHr ? (cloud === null ? 1 : 1 - cloud / 100) * (1 - 0.55 * moonPenalty) : 0;
      hours.push({ t, cloud, darkHr, score, malt, frac });
    }
    const dh = hours.filter(h => h.darkHr), best = [...dh].sort((a, b) => b.score - a.score).slice(0, 3);
    const avg = best.reduce((s, h) => s + h.score, 0) / (best.length || 1);
    const label = avg > 0.8 ? 'Excellent' : avg > 0.6 ? 'Good' : avg > 0.35 ? 'Fair' : 'Poor';
    const color = avg > 0.8 ? '#8fe3aa' : avg > 0.6 ? '#ffcf6e' : avg > 0.35 ? '#ffb07a' : '#ff8a8a';
    let run = null, bestRun = null; for (const h of dh) { if (h.score >= Math.max(0.5, avg - 0.15)) { run = run || { a: h.t, b: h.t }; run.b = h.t; if (!bestRun || run.b - run.a > bestRun.b - bestRun.a) bestRun = { ...run }; } else run = null; }
    const moonNow = SG.moon();
    el.innerHTML = `<div class="xrow" style="margin-top:0"><span class="score" style="color:${color}">${label}</span><span class="muted">${w ? '' : '(no cloud forecast — offline?)'}</span></div>
      <p class="muted" style="margin:4px 0 0">Dark from ${fmtTime(win.dusk)} to ${fmtTime(win.dawn)}${bestRun ? ` · best ${fmtTime(new Date(Math.max(bestRun.a, win.dusk.getTime())))}–${fmtTime(new Date(Math.min(bestRun.b + 3600000, win.dawn.getTime())))}` : ''} · Moon ${Math.round((moonNow ? moonNow.frac : 0) * 100)}% lit</p>
      <div class="bars">${hours.map(h => `<div class="${h.darkHr ? 'dark' : ''}" style="height:${Math.max(4, (h.cloud === null ? 100 : 100 - h.cloud))}%" title="${fmtTime(new Date(h.t))}: ${h.cloud === null ? '?' : h.cloud + '% cloud'}"></div>`).join('')}</div>
      <div class="barlbl"><span>${fmtTime(new Date(hours[0].t))}</span><span>taller = clearer · gold = dark hours</span><span>${fmtTime(new Date(hours[hours.length - 1].t))}</span></div>
      <p class="muted" style="font-size:11px;margin-top:6px">Clouds: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></p>`;
  }

  // =====================================================================
  // 6. QUESTS (star-hopping with badges)
  // =====================================================================
  const QUESTS = [
    { id: 'hunter', title: 'The Winter Hunter', badge: '🏹 Hunter', steps: [
      { t: { con: 'Ori' }, hint: 'Find Orion: look for three bright stars in a short, straight row (his belt).' },
      { t: { star: 'Betelgeuse' }, hint: 'Orion\'s red shoulder, above and to the left of the belt.' },
      { t: { star: 'Rigel' }, hint: 'His bright blue-white foot, below and to the right of the belt.' },
      { t: { star: 'Sirius' }, hint: 'Follow the belt down and to the left to the brightest star in the night sky.' },
      { t: { star: 'Aldebaran' }, hint: 'Now follow the belt the other way, up and to the right, to an orange star: the Bull\'s eye.' },
      { t: { dso: 'M45' }, hint: 'Keep going past Aldebaran to a tiny misty dipper: the Pleiades.' } ] },
    { id: 'north', title: 'Find North', badge: '🧭 Navigator', steps: [
      { t: { star: 'Dubhe' }, hint: 'Find the Big Dipper\'s bowl. Dubhe is the top star at the bowl\'s open end.' },
      { t: { star: 'Merak' }, hint: 'The star just below Dubhe. Together they\'re "the pointers."' },
      { t: { star: 'Polaris' }, hint: 'From Merak through Dubhe, go about five times that gap. Polaris sits alone, almost exactly north.' },
      { t: { star: 'Shedar' }, hint: 'Across Polaris from the Dipper, find the W of Cassiopeia.' },
      { t: { dso: 'M31' }, hint: 'From Cassiopeia, look toward Andromeda for a faint fuzzy smudge: a whole other galaxy!' } ] },
    { id: 'triangle', title: 'The Summer Triangle', badge: '△ Triangulator', steps: [
      { t: { star: 'Vega' }, hint: 'The brightest star high overhead on summer evenings, blue-white.' },
      { t: { star: 'Deneb' }, hint: 'The tail of Cygnus the Swan, flying down the Milky Way.' },
      { t: { star: 'Altair' }, hint: 'The third corner, with a fainter star on each side of it.' },
      { t: { dso: 'M57' }, hint: 'Telescope challenge: the Ring Nebula, between the two stars at the bottom of Lyra.' } ] },
    { id: 'planets', title: 'Planet Parade', badge: '🪐 Planet Spotter', dynamic: 'planets' },
    { id: 'safari', title: 'Deep-Sky Safari', badge: '🔭 Deep-Sky Explorer', dynamic: 'dso' },
  ];
  function questSteps(q) {
    if (!q.dynamic) return q.steps;
    if (q.dynamic === 'planets') return planets.filter(p => p.name !== 'Sun' && p.name !== 'Moon' && p.mag < 6.5).map(p => ({ t: { planet: p.name }, hint: `${p.name}: ${SG.compass(p.az)}, ${Math.round(p.alt)}° up right now.` }));
    const picks = ['M45', 'M42', 'M31', 'M44', 'Double Cluster', 'M13', 'M8', 'M22', 'M7', 'M33', 'Omega Centauri', 'Large Magellanic Cloud', 'M81', 'M27', 'M57', 'M1'];
    return picks.map(id => dsos.find(d => d.id === id || d.name === id)).filter(Boolean).map(d => ({ t: { dso: d.id }, hint: `${SG.displayName(d)}: ${d.mag <= 5 ? 'visible to the eye from a dark site' : d.mag <= 8 ? 'try binoculars' : 'a telescope target'}.` }));
  }
  function questState(q) { return me.quests[q.id] || (me.quests[q.id] = { done: [] }); }
  function questStepOk(step) { const o = findObj(step.t); return o && SG.altOf(o) > 3; }
  function currentStep(q) { const st = questState(q), steps = questSteps(q); return steps.findIndex((s, i) => !st.done.includes(stepKey(s))); }
  const stepKey = (s) => JSON.stringify(s.t);
  function markFound(o) {
    if (!me.active) return;
    const q = QUESTS.find(x => x.id === me.active); if (!q) return;
    const steps = questSteps(q), i = currentStep(q); if (i < 0) return;
    if (findObj(steps[i].t) !== o) return;
    questState(q).done.push(stepKey(steps[i])); saveMe();
    if (currentStep(q) < 0) { if (!me.badges.includes(q.badge)) me.badges.push(q.badge); me.active = null; saveMe(); celebrate(`Quest complete! You earned ${q.badge}`); }
    else { SG.toast(`✓ Found ${SG.displayName(o)}!`, 2200); }
    renderQuestBar();
  }
  // found = held in the crosshair for 1.2 s, or tapped
  let holdObj = null, holdT = 0;
  SG.onFrame.push(() => {
    if (!me.active) return;
    const q = QUESTS.find(x => x.id === me.active); if (!q) return;
    const i = currentStep(q); if (i < 0) return;
    const o = findObj(questSteps(q)[i].t); if (!o) return;
    const near = dot(o.enu, SG.cam().f) > Math.cos((o.kind === 'con' ? 9 : 3.5) * DEG) && SG.altOf(o) > 0;
    if (near) { if (holdObj !== o) { holdObj = o; holdT = performance.now(); } else if (performance.now() - holdT > 1200) { holdObj = null; markFound(o); } }
    else holdObj = null;
  });
  SG.cardExtras.push((o) => { markFound(o); return null; });
  function renderQuestBar() {
    let bar = $('questBar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'questBar'; document.body.appendChild(bar); }
    const q = me.active && QUESTS.find(x => x.id === me.active);
    if (!q) { bar.style.display = 'none'; return; }
    const steps = questSteps(q), i = currentStep(q);
    if (i < 0) { bar.style.display = 'none'; return; }
    const s = steps[i], up = questStepOk(s);
    bar.style.display = 'flex';
    bar.innerHTML = `<div><b>${esc(q.title)}</b> · ${i + 1}/${steps.length}<br><span>${esc(s.hint)}${up ? '' : ' (not up right now: skip it or try later)'}</span></div><div class="qb"><button class="pill" data-h>Hint</button><button class="pill" data-s>Skip</button><button class="pill" data-x>✕</button></div>`;
    bar.querySelector('[data-h]').onclick = () => { const o = findObj(s.t); if (o) SG.setTarget(o); };
    bar.querySelector('[data-s]').onclick = () => { questState(q).done.push(stepKey(s)); saveMe(); if (currentStep(q) < 0) { me.active = null; saveMe(); } renderQuestBar(); };
    bar.querySelector('[data-x]').onclick = () => { me.active = null; saveMe(); renderQuestBar(); };
  }
  function celebrate(msg) {
    SG.toast(msg, 4000);
    const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60';
    document.body.appendChild(cv); const c = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
    const parts = Array.from({ length: 140 }, () => ({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - 0.5) * 12, vy: Math.random() * -10 - 2, c: ['#ffcf6e', '#ff8fcb', '#8fe3aa', '#9db8ff', '#fff'][Math.floor(Math.random() * 5)], r: 2 + Math.random() * 3 }));
    const t0 = performance.now();
    (function step() { const t = performance.now() - t0; c.clearRect(0, 0, cv.width, cv.height); for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += 0.25; c.globalAlpha = Math.max(0, 1 - t / 2200); c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); } if (t < 2200) requestAnimationFrame(step); else cv.remove(); })();
  }

  // =====================================================================
  // 7. MYSTERIES OF THE UNIVERSE
  // =====================================================================
  const MYST = window.SKY_MYSTERIES || [];
  SG.cards.mystery = (m) => {
    const i = MYST.indexOf(m), tg = findObj(m.target), next = MYST[(i + 1) % MYST.length];
    return {
      html: `<div class="sub" style="margin-bottom:4px">Mysteries of the Universe · ${i + 1} of ${MYST.length}</div><h2>${esc(m.q)}</h2>
        <p>${esc(m.short)}</p>
        <p><b>What we still don't know:</b> ${esc(m.unknown)}</p>
        <p class="light">✦ ${esc(m.wow)}</p>
        <div class="wiki" data-wiki><span class="muted">Loading from Wikipedia…</span></div>
        <div class="cardActions">${tg ? `<button class="pill" data-pt>◎ Where is it in the sky?</button>` : ''}<button class="pill" data-next>Next mystery →</button><button class="pill" data-share>↗ Share</button></div>`,
      bind: (el) => {
        if (tg) el.querySelector('[data-pt]').onclick = () => { SG.setTarget(tg); SG.closeCard(); };
        el.querySelector('[data-next]').onclick = () => SG.openCard(next);
        el.querySelector('[data-share]').onclick = () => shareLink(linkFor('mystery', { id: m.id }), `${m.q} ✦ Stargaze`);
        wikiInto(el.querySelector('[data-wiki]'), [m.wiki]);
      }
    };
  };
  MYST.forEach(m => { m.kind = 'mystery'; m.name = m.q; m.enu = [0, 0, 1]; });
  SG.cardTargets.push((o) => o.kind === 'mystery' ? findObj(o.target) : null);

  // =====================================================================
  // 8. FOR YOU: birthday light-year star + real sun sign
  // =====================================================================
  const LY_STARS = [['Rigil Kentaurus', 4.37], ['Sirius', 8.6], ['Procyon', 11.5], ['Altair', 16.7], ['Achird', 19.4], ['Vega', 25.0], ['Fomalhaut', 25.1], ['Pollux', 33.8], ['Denebola', 35.9], ['Arcturus', 36.7], ['Capella', 42.9], ['Rasalhague', 48.6], ['Alderamin', 49], ['Castor', 51], ['Caph', 54.7], ['Zosma', 58], ['Aldebaran', 65], ['Hamal', 66], ['Alphecca', 75], ['Regulus', 79], ['Merak', 79.7], ['Alioth', 81], ['Menkalinan', 82], ['Mizar', 83], ['Phecda', 83], ['Algol', 90], ['Diphda', 96], ['Alkaid', 104], ['Alhena', 109], ['Dubhe', 123]];
  const SIGNS = [['Capricorn', 1, 19], ['Aquarius', 2, 18], ['Pisces', 3, 20], ['Aries', 4, 19], ['Taurus', 5, 20], ['Gemini', 6, 20], ['Cancer', 7, 22], ['Leo', 8, 22], ['Virgo', 9, 22], ['Libra', 10, 22], ['Scorpio', 11, 21], ['Sagittarius', 12, 21], ['Capricorn', 12, 31]];
  function horoscope(mo, da) { for (const [n, m, d] of SIGNS) if (mo < m || (mo === m && da <= d)) return n; return 'Capricorn'; }
  function forYou(el) {
    el.innerHTML = `<div class="xrow" style="margin-top:0"><label class="muted" for="bdayIn">Birthday</label><input class="xin" id="bdayIn" type="date" value="${esc(me.bday)}" min="1900-01-01"><button class="pill" id="bdaySave">Save</button></div><div id="bdayOut"></div>`;
    $('bdaySave').onclick = () => { me.bday = $('bdayIn').value; saveMe(); forYou(el); };
    if (!me.bday) { $('bdayOut').innerHTML = '<p class="muted">Add a birthday to find your light-year star and where the Sun really was the day you were born. It\'s saved only on this phone.</p>'; return; }
    const [y, mo, da] = me.bday.split('-').map(Number), born = new Date(y, mo - 1, da, 12);
    const ageY = (Date.now() - born.getTime()) / (365.25 * 86400000);
    let best = null; for (const [n, ly] of LY_STARS) { const s = stars.find(x => x.name === n); if (!s) continue; const sc = Math.abs(ly - ageY) + Math.max(0, s.mag - 2) * 0.4; if (!best || sc < best.sc) best = { s, ly, sc }; }
    const diffM = Math.round((best.ly - ageY) * 12);
    const when = Math.abs(diffM) <= 1 ? 'is reaching Earth right about now' : diffM > 0 ? `will reach Earth in about ${diffM > 18 ? Math.round(diffM / 12) + ' years' : diffM + ' months'}` : `reached Earth about ${-diffM > 18 ? Math.round(-diffM / 12) + ' years' : -diffM + ' months'} ago`;
    // real sun position on that day
    const t = A.MakeTime(born), sunEq = A.Equator(A.Body.Sun, t, new A.Observer(0, 0, 0), false, true), con = A.Constellation(sunEq.ra, sunEq.dec);
    const sign = horoscope(mo, da), real = con.name;
    $('bdayOut').innerHTML = `
      <p><b>Your light-year star: ${esc(best.s.name)}</b><br>It's about ${best.ly} light-years away, and you're ${ageY.toFixed(1)} years old. The light that left ${esc(best.s.name)} the year you were born ${when}.</p>
      <div class="xrow"><button class="pill" id="lyPoint">◎ Find ${esc(best.s.name)}</button><button class="pill" id="bdaySky">See the sky on your birthday</button></div>
      <p style="margin-top:12px"><b>Your sun sign, for real</b><br>Horoscopes say ${esc(sign)}, but on the day you were born the Sun was actually in front of <b>${esc(real)}</b>. ${sign.startsWith(real.slice(0, 4)) ? 'They match for you!' : 'Earth\'s slow wobble has shifted the real sky about a month since the zodiac dates were set, over 2,000 years ago.'}</p>`;
    $('lyPoint').onclick = () => { SG.setTarget(best.s); SG.openCard(best.s); };
    $('bdaySky').onclick = () => { const d = new Date(y, mo - 1, da, 21, 0); SG.backToNow(); state.baseTime = d.getTime(); SG.updateSky(); SG.closePanels(); SG.toast(`The sky on ${fmtDate(d)}, 9 pm`, 3500); };
  }

  // =====================================================================
  // 9. NAME YOUR OWN STAR
  // =====================================================================
  const namedObjs = () => me.named.map(n => { const s = stars.reduce((b, x) => { const d = Math.abs(x.ra - n.ra) + Math.abs(x.dec - n.dec); return d < b.d ? { d, x } : b; }, { d: 1e9, x: null }).x; return s ? { n, s } : null; }).filter(Boolean);
  function refreshNamedSearch() { SG.removeSearch(o => o && o.__named); namedObjs().forEach(({ n, s }) => SG.addSearch(Object.assign(Object.create(s), { __named: true, name: n.name }), [n.name], `Your star (${s.name || 'star'})`, 0)); }
  refreshNamedSearch();
  SG.cardExtras.push((o) => {
    if (o.kind !== 'star') return null;
    const has = me.named.find(n => Math.abs(n.ra - o.ra) < 1e-3 && Math.abs(n.dec - o.dec) < 1e-3);
    return { html: `<button class="pill" data-name>${has ? '♥ ' + esc(has.name) : '☆ Name this star'}</button>`, bind: (el) => {
      const b = el.querySelector('[data-name]'); if (!b) return;
      b.onclick = () => {
        const wrap = document.createElement('div'); wrap.className = 'xrow';
        wrap.innerHTML = `<input class="xin" maxlength="40" placeholder="e.g. Our star" value="${has ? esc(has.name) : ''}"><button class="pill">Save</button>${has ? '<button class="pill" data-del>Remove</button>' : ''}`;
        b.replaceWith(wrap); const inp = wrap.querySelector('input'); inp.focus();
        const go = () => { const v = inp.value.trim(); me.named = me.named.filter(n => n !== has); if (v) me.named.push({ ra: o.ra, dec: o.dec, name: v }); saveMe(); refreshNamedSearch(); SG.toast(v ? `Named it "${v}" ✦` : 'Removed'); SG.openCard(o); };
        wrap.querySelector('button').onclick = go; inp.onkeydown = (e) => { if (e.key === 'Enter') go(); };
        const del = wrap.querySelector('[data-del]'); if (del) del.onclick = () => { inp.value = ''; go(); };
      };
    } };
  });
  SG.drawFront.push((ctx) => {
    if (!me.named.length) return;
    ctx.save(); ctx.font = 'italic 600 12px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const { n, s } of namedObjs()) {
      const p = SG.project(s.enu); if (!SG.onScreen(p)) continue;
      ctx.strokeStyle = 'rgba(255, 143, 203, 0.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ffb3dc'; ctx.fillText('♥ ' + n.name, p[0] + 11, p[1] + 12);
    }
    ctx.restore();
  });

  // =====================================================================
  // 10. SHAREABLE LINKS
  //   ?t=…&lat=…&lon=…&az=…&alt=…&fov=…   an exact sky (date, place, view)
  //   ?look=planet:Jupiter                  live: point at something from wherever they are
  //   ?az=…&alt=…                           live: look this way
  //   ?moment=galileo                       a Moment in history
  //   ?mystery=blackholes                   a Mysteries of the Universe card
  //   + &note=…                             optional message
  // =====================================================================
  const base = () => `${location.origin}${location.pathname}`;
  function objRef(o) {
    if (!o) return '';
    if (o.kind === 'planet') return 'planet:' + o.name;
    if (o.kind === 'dso') return 'dso:' + o.id;
    if (o.kind === 'con') return 'con:' + o.id;
    if (o.kind === 'radiant') return 'shower:' + o.sh.id;
    if (o.kind === 'sat') return 'sat:' + o.id;
    if (o.kind === 'star') return o.name ? 'star:' + o.name : `radec:${o.ra.toFixed(3)},${o.dec.toFixed(3)}`;
    if (o.kind === 'point') return `radec:${(Math.atan2(o.eqj[1], o.eqj[0]) / DEG + 360) % 360},${Math.asin(o.eqj[2]) / DEG}|${o.name}`;
    return '';
  }
  function objFromRef(ref) {
    if (!ref) return null;
    const i = ref.indexOf(':'), k = ref.slice(0, i), v = ref.slice(i + 1);
    if (k === 'shower') return radiants.find(r => r.sh.id === v) || null;
    if (k === 'sat') return satObjs.find(x => String(x.id) === v) || null;
    if (k === 'radec') {
      const [pos, label] = v.split('|'), [ra, dec] = pos.split(',').map(Number);
      if (isNaN(ra) || isNaN(dec)) return null;
      const st = stars.find(x => Math.abs(x.ra - ra) < 0.01 && Math.abs(x.dec - dec) < 0.01);
      return st || pointObj(ra, dec, label || 'Shared spot');
    }
    return findObj({ [k]: v });
  }
  function linkFor(kind, opts = {}) {
    const p = new URLSearchParams();
    if (kind === 'sky') {
      const d = SG.now(), { az, alt } = SG.enuToAzAlt(SG.cam().f);
      p.set('t', d.toISOString()); p.set('lat', state.lat.toFixed(3)); p.set('lon', state.lon.toFixed(3));
      p.set('az', az.toFixed(1)); p.set('alt', alt.toFixed(1)); p.set('fov', Math.round(state.fov));
      if (state.target && objRef(state.target)) p.set('look', objRef(state.target));
      if (state.event && state.event.id !== 'shared') p.set('place', state.event.place);
      else if (state.placePicked) p.set('place', state.locLabel);
    } else if (kind === 'look') {
      if (opts.obj) p.set('look', objRef(opts.obj));
      else { const { az, alt } = SG.enuToAzAlt(SG.cam().f); p.set('az', az.toFixed(1)); p.set('alt', alt.toFixed(1)); p.set('fov', Math.round(state.fov)); }
    } else if (kind === 'moment') p.set('moment', opts.id);
    else if (kind === 'mystery') p.set('mystery', opts.id);
    if (opts.note) p.set('note', opts.note);
    return `${base()}?${p.toString()}`;
  }
  async function shareLink(url, text) {
    const title = 'Stargaze ✦';
    try { if (navigator.share) { await navigator.share({ title, text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    await copyLink(url);
  }
  async function copyLink(url) {
    try { await navigator.clipboard.writeText(url); SG.toast('Link copied ✦'); }
    catch (e) { const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); SG.toast('Link copied ✦'); } catch (e2) { prompt('Copy this link:', url); } t.remove(); }
  }
  // quick share for a single object, moment or mystery (used by card buttons)
  SG.shareObj = (o) => shareLink(linkFor('look', { obj: o }), `Look up! ${SG.displayName(o)} on Stargaze`);
  SG.shareEvent = (ev) => ev.id === 'shared' || !(window.SKY_HISTORY || []).some(h => h.id === ev.id)
    ? shareLink(linkFor('sky'), `${ev.title} ✦ Stargaze`)
    : shareLink(linkFor('moment', { id: ev.id }), `${ev.title} ✦ Stargaze`);
  SG.cardExtras.push((o) => (o.kind === 'star' || o.kind === 'planet' || o.kind === 'dso' || o.kind === 'con')
    ? { html: '<button class="pill" data-share>↗ Share</button>', bind: (el) => { const b = el.querySelector('[data-share]'); if (b) b.onclick = () => SG.shareObj(o); } } : null);

  // the Share panel (top-bar ↗ button)
  let shareMode = 'sky';
  SG.renderShare = () => {
    const el = $('shareBody'); if (!el) return;
    const tg = state.target, { az, alt } = SG.enuToAzAlt(SG.cam().f), d = SG.now();
    const placeLabel = state.event ? state.event.place : state.placePicked ? state.locLabel : state.locReal ? 'here' : 'Denver';
    const liveLabel = tg ? `${SG.displayName(tg)}, from wherever they are, right when they open it` : `Looking ${SG.compass(az)}, ${Math.round(alt)}° up, from wherever they are, right when they open it`;
    const opts = [
      ['sky', 'This exact sky', `${fmtDate(d)}, ${fmtTime(d)} · ${placeLabel} · looking ${SG.compass(az)}${tg ? ` at ${SG.displayName(tg)}` : ''}`],
      ['look', tg ? `${SG.displayName(tg)}, live` : 'This direction, live', liveLabel],
    ];
    if (state.event && (window.SKY_HISTORY || []).some(h => h.id === state.event.id)) opts.push(['moment', 'This moment in history', state.event.title]);
    if (!opts.some(o => o[0] === shareMode)) shareMode = 'sky';
    el.innerHTML = `<h3>Share</h3>
      <div class="shareopts">${opts.map(([k, t, sub]) => `<button class="sopt${k === shareMode ? ' on' : ''}" data-k="${k}"><b>${esc(t)}</b><span>${esc(sub)}</span></button>`).join('')}</div>
      <input class="xin" id="shareNote" maxlength="80" placeholder="Add a note (optional)" style="width:100%;margin-top:10px">
      <div class="xrow"><button class="pill go" id="shareGo">Share ↗</button><button class="pill" id="shareCopy">Copy link</button><button class="pill" id="shareSave">★ Save</button></div>
      <div class="muted" id="shareUrl" style="font-size:11px;margin-top:8px;word-break:break-all"></div>`;
    const url = () => linkFor(shareMode, { obj: shareMode === 'look' ? tg : null, id: state.event && state.event.id, note: $('shareNote').value.trim() });
    const show = () => { $('shareUrl').textContent = url(); };
    el.querySelectorAll('.sopt').forEach(b => b.onclick = () => { shareMode = b.dataset.k; el.querySelectorAll('.sopt').forEach(x => x.classList.toggle('on', x === b)); show(); });
    $('shareNote').oninput = show;
    $('shareGo').onclick = () => shareLink(url(), $('shareNote').value.trim() || 'A sky for you ✦ Stargaze');
    $('shareCopy').onclick = () => copyLink(url());
    $('shareSave').onclick = () => SG.saveSky();
    show();
  };

  function openExactSky(o) {
    const d = new Date(o.t); if (isNaN(d)) return;
    const lat = isNaN(o.lat) ? state.lat : o.lat, lon = isNaN(o.lon) ? state.lon : o.lon;
    const look = objFromRef(o.look);
    const t = look ? (look.kind === 'planet' ? { planet: look.name } : look.kind === 'dso' ? { dso: look.id } : look.kind === 'con' ? { con: look.id } : look.kind === 'star' && look.name ? { star: look.name } : null) : null;
    SG.goToEvent({
      id: o.id || 'shared', title: o.title, date: `${fmtDate(d)}, ${fmtTime(d)}`,
      place: o.place || `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'E' : 'W'}`,
      lat, lon, utc: [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()],
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      target: t, view: { az: isNaN(o.az) ? 180 : o.az, alt: isNaN(o.alt) ? 30 : o.alt }, fov: o.fov || 70, text: o.text
    });
    if (!t) { state.yaw = isNaN(o.az) ? 180 : o.az; state.pitch = isNaN(o.alt) ? 30 : o.alt; }
  }

  // ---------- saved skies (stored on this device) ----------
  me.saved = me.saved || [];
  function captureSky() {
    const d = SG.now(), { az, alt } = SG.enuToAzAlt(SG.cam().f);
    const place = state.event ? state.event.place : state.placePicked ? state.locLabel : state.locReal ? 'My location' : 'Denver';
    const ev = state.event && (window.SKY_HISTORY || []).some(h => h.id === state.event.id) ? state.event.id : null;
    return { id: 's' + Date.now().toString(36), name: state.event && state.event.id !== 'shared' ? state.event.title : `${fmtDate(d)} · ${place}`,
      t: d.toISOString(), lat: +state.lat.toFixed(4), lon: +state.lon.toFixed(4), place, az: +az.toFixed(1), alt: +alt.toFixed(1), fov: Math.round(state.fov),
      look: state.target ? objRef(state.target) : '', eventId: ev, savedAt: Date.now() };
  }
  SG.saveSky = () => { const s = captureSky(); me.saved.unshift(s); saveMe(); SG.toast(`★ Saved "${s.name}"`); return s; };
  function openSaved(s) {
    SG.closePanels();
    const ev = s.eventId && (window.SKY_HISTORY || []).find(h => h.id === s.eventId);
    if (ev) { SG.goToEvent(ev); if (state.mode === 'drag') SG.flyTo(SG.azAltToEnu(s.az, s.alt)); return; }
    openExactSky({ ...s, id: 'saved', title: s.name, text: `Your saved sky from ${s.place}. Drag around to explore it, or tap Back to now to return to tonight.` });
  }
  SG.renderSaved = () => {
    const el = $('savedSkies'); if (!el) return;
    el.innerHTML = `<div class="row" style="margin-top:16px"><h3 style="margin:0">Saved skies</h3><button class="pill" id="saveSkyBtn">★ Save this sky</button></div>` +
      (me.saved.length ? `<ul class="xlist">${me.saved.map((s, i) => `<li data-i="${i}"><div class="l"><b>${esc(s.name)}</b><br><span class="muted">${s.name.startsWith(fmtDate(new Date(s.t))) ? esc(fmtTime(new Date(s.t))) : esc(fmtDate(new Date(s.t))) + ', ' + esc(fmtTime(new Date(s.t)))} · looking ${SG.compass(s.az)}</span></div><span class="r"><button class="pill" data-ren="${i}" aria-label="Rename">✎</button> <button class="pill" data-sh="${i}" aria-label="Share">↗</button> <button class="pill" data-del="${i}" aria-label="Delete">✕</button></span></li>`).join('')}</ul>`
        : '<p class="muted" style="margin:6px 0 0">Save any sky (a birthday, tonight\'s view, a moment in history) to come back to it later. Saved on this phone.</p>');
    $('saveSkyBtn').onclick = () => { SG.saveSky(); SG.renderSaved(); };
    el.querySelectorAll('li[data-i]').forEach(li => li.onclick = (e) => {
      const i = +li.dataset.i, s = me.saved[i];
      if (e.target.closest('[data-del]')) { e.stopPropagation(); me.saved.splice(i, 1); saveMe(); SG.renderSaved(); return; }
      if (e.target.closest('[data-sh]')) { e.stopPropagation(); const p = new URLSearchParams({ t: s.t, lat: s.lat, lon: s.lon, az: s.az, alt: s.alt, fov: s.fov, place: s.place, note: s.name }); if (s.look) p.set('look', s.look); shareLink(`${base()}?${p}`, s.name); return; }
      if (e.target.closest('[data-ren]')) { e.stopPropagation(); const n = prompt('Name this sky', s.name); if (n && n.trim()) { s.name = n.trim().slice(0, 60); saveMe(); SG.renderSaved(); } return; }
      openSaved(s);
    });
  };

  // open a shared link
  let pendingLook = null, sawRealLoc = false;
  function applySharedLink() {
    const q = new URLSearchParams(location.search), note = q.get('note');
    const showNote = () => { if (note) setTimeout(() => SG.toast(`✉ ${note}`, 6000), 400); };
    if (q.get('moment')) {
      const ev = (window.SKY_HISTORY || []).find(h => h.id === q.get('moment'));
      if (ev) { SG.goToEvent(ev); showNote(); }
      return;
    }
    if (q.get('mystery')) {
      const m = MYST.find(x => x.id === q.get('mystery'));
      if (m) { SG.openCard(m); showNote(); }
      return;
    }
    if (q.get('t')) {
      openExactSky({ t: q.get('t'), lat: parseFloat(q.get('lat')), lon: parseFloat(q.get('lon')), place: q.get('place'), look: q.get('look'),
        az: parseFloat(q.get('az')), alt: parseFloat(q.get('alt')), fov: parseFloat(q.get('fov')), title: note || 'A sky shared with you',
        text: 'Someone shared this exact sky with you: this date, this place, looking this way. Drag around to explore it, or tap Back to now to see your own sky tonight.' });
      return;
    }
    // live links: their own sky, right now
    const look = objFromRef(q.get('look'));
    if (look) { pendingLook = look; SG.setTarget(look, true); SG.openCard(look); showNote(); return; }
    if (q.get('az')) {
      state.yaw = parseFloat(q.get('az')) || 180; state.pitch = parseFloat(q.get('alt')) || 30;
      if (q.get('fov')) state.fov = parseFloat(q.get('fov')) || state.fov;
      showNote();
    }
  }
  // once their real location arrives, re-aim at the shared object
  SG.onSky.push(() => { if (pendingLook && state.locReal && !sawRealLoc) { sawRealLoc = true; if (state.mode === 'drag') SG.flyTo(pendingLook.enu); } });

  // =====================================================================
  // DEEP SKY UP TONIGHT
  // =====================================================================
  function deepSkyTonight(el) {
    const list = dsos.filter(d => d.mag < 8.5 && d.type !== 'pos' && SG.altOf(d) > 15)
      .map(d => ({ d, sc: d.mag - (window.SKY_INSIGHTS.dsos[d.id] || window.SKY_INSIGHTS.dsos[d.name] ? 2.5 : 0) - SG.altOf(d) / 40 }))
      .sort((a, b) => a.sc - b.sc).slice(0, 8).map(x => x.d);
    if (!list.length) { el.innerHTML = '<p class="muted">Nothing showy is well placed right now. Try later tonight.</p>'; return; }
    const TYPE = { s: 'Galaxy', sd: 'Galaxy', e: 'Galaxy', i: 'Galaxy', gc: 'Star cluster', oc: 'Star cluster', en: 'Nebula', rn: 'Nebula', sfr: 'Nebula', pn: 'Dying-star nebula', snr: 'Supernova remnant' };
    el.innerHTML = `<ul class="xlist">${list.map((d, i) => `<li data-i="${i}"><img data-w="${i}" alt=""><div class="l"><b>${esc(SG.displayName(d))}</b><br><span class="muted">${esc(TYPE[d.type] || 'Deep sky')} · ${d.mag <= 5 ? '👁 eyes' : d.mag <= 7.5 ? '🔭 binoculars' : 'telescope'}</span></div><span class="r">${Math.round(SG.altOf(d))}° up<br>${SG.compass(SG.enuToAzAlt(d.enu).az)}</span></li>`).join('')}</ul>`;
    el.querySelectorAll('li').forEach(li => li.onclick = () => { const d = list[+li.dataset.i]; SG.closePanels(); SG.setTarget(d); SG.openCard(d); });
    list.forEach((d, i) => SG.wikiSummary([d.wiki, d.name].filter(Boolean)).then(w => { const img = el.querySelector(`[data-w="${i}"]`); if (img && w && w.thumb) img.src = w.thumb; else if (img) img.style.visibility = 'hidden'; }));
  }

  // =====================================================================
  // EXPLORE PANEL SECTIONS
  // =====================================================================
  SG.explore.push(
    { title: 'Tonight', render: renderTonight },
    { title: 'Mysteries of the Universe', render: (el) => {
      el.innerHTML = `<p class="muted" style="margin:0 0 8px">Big questions scientists are still working on. Tap one!</p><div class="mgrid">${MYST.map((m, i) => `<button class="mtile" data-i="${i}"><span class="mi">${esc(m.icon)}</span>${esc(m.q)}</button>`).join('')}</div>`;
      el.querySelectorAll('.mtile').forEach(b => b.onclick = () => { SG.closePanels(); SG.openCard(MYST[+b.dataset.i]); });
    } },
    { title: 'Quests', render: (el) => {
      el.innerHTML = (me.badges.length ? `<div style="margin-bottom:6px">${me.badges.map(b => `<span class="badge">${esc(b)}</span>`).join('')}</div>` : '<p class="muted" style="margin:0 0 6px">Star-hop your way across the sky and earn badges. Hold each object in the crosshair, or tap it, to check it off.</p>') +
        `<ul class="xlist">${QUESTS.map((q, i) => { const st = questSteps(q), dn = st.filter(s => questState(q).done.includes(stepKey(s))).length; return `<li data-i="${i}"><div class="l"><b>${esc(q.title)}</b>${me.badges.includes(q.badge) ? ' ✓' : ''}<div class="prog"><i style="width:${st.length ? Math.round(dn / st.length * 100) : 0}%"></i></div></div><span class="r">${me.active === q.id ? 'active' : dn && dn < st.length ? 'continue' : dn === st.length && st.length ? 'replay' : 'start'} →</span></li>`; }).join('')}</ul>`;
      el.querySelectorAll('li').forEach(li => li.onclick = () => {
        const q = QUESTS[+li.dataset.i], st = questSteps(q);
        if (!st.length) { SG.toast('Nothing for this quest is up right now'); return; }
        if (st.every(s => questState(q).done.includes(stepKey(s)))) me.quests[q.id] = { done: [] };
        me.active = q.id; saveMe(); SG.closePanels(); renderQuestBar();
        if (SG.state.event) SG.backToNow();
      });
    } },
    { title: 'Deep sky up tonight', render: deepSkyTonight },
    { title: 'Meteor showers', render: (el) => {
      const now = SG.now();
      const rows = radiants.map(r => ({ r, w: showerWindow(r.sh, now) })).map(x => ({ ...x, next: x.w.to < now ? showerWindow(x.r.sh, new Date(now.getTime() + 200 * 86400000)) : x.w }))
        .sort((a, b) => a.next.peak - b.next.peak);
      el.innerHTML = `<ul class="xlist">${rows.map((x, i) => { const active = now >= x.next.from && now <= x.next.to; return `<li data-i="${i}"><div class="l"><b>${esc(x.r.name)}</b>${active ? ' <span class="badge">active now</span>' : ''}<br><span class="muted">peak ~${esc(fmtDay(new Date(x.next.peak)))} · up to ${x.r.sh.zhr}/hr</span></div><span class="r">${relDays(x.next.peak - now)}</span></li>`; }).join('')}</ul>`;
      el.querySelectorAll('li').forEach(li => li.onclick = () => { const r = rows[+li.dataset.i].r; SG.closePanels(); SG.setTarget(r); SG.openCard(r); });
    } },
    { title: 'Space stations', render: (el) => {
      if (tleStatus === 'loading') { el.innerHTML = '<p class="muted">Loading orbits…</p>'; setTimeout(() => SG.renderExplore(), 1500); return; }
      if (tleStatus !== 'ok') { el.innerHTML = '<p class="muted">Couldn\'t load satellite orbits (offline?).</p>'; return; }
      // every station, wherever it is right now (tap to find it, even below the horizon)
      const now = SG.now().getTime(), gd = { latitude: state.lat * DEG, longitude: state.lon * DEG, height: 0 };
      const stations = satObjs.filter(o => o.satrec).map(o => {
        const l = satLook(o, new Date(now), gd) || {};
        const passes = findPasses(o, now, 72), nextVis = passes.find(p => p.visible), next = passes[0];
        return { o, l, nextVis, next };
      });
      const rows = [];
      for (const x of stations) for (const p of findPasses(x.o, now, 72)) if (p.visible) rows.push({ o: x.o, p });
      rows.sort((a, b) => a.p.start - b.p.start);
      el.innerHTML = `<ul class="xlist">${stations.map((x, i) => {
        const up = x.l.alt > 0, lit = x.l.sunlit && SG.sunAlt() < -4;
        const where = up ? `${SG.compass(x.l.az)}, ${Math.round(x.l.alt)}° up${lit ? ' · sunlit, look now!' : ''}` : `below the horizon (${SG.compass(x.l.az)}, ${Math.round(x.l.alt)}°)`;
        const nxt = x.nextVis ? `next bright pass ${fmtDay(x.nextVis.start)}, ${fmtTime(x.nextVis.start)}` : x.next ? `next overhead ${fmtDay(x.next.start)}, ${fmtTime(x.next.start)} (not visible)` : '';
        return `<li data-s="${i}"><div class="l"><b>${esc(x.o.full)}</b><br><span class="muted">${esc(where)}${x.l.height ? ` · ${Math.round(x.l.height)} km up` : ''}${nxt ? '<br>' + esc(nxt) : ''}</span></div><span class="r">${up ? '<span style="color:#8fe3aa">up now</span>' : 'find →'}</span></li>`;
      }).join('')}</ul>` +
        `<h3 style="margin:14px 0 6px;font-size:14px">Bright passes, next 3 days</h3>` +
        (rows.length ? `<ul class="xlist">${rows.slice(0, 6).map((x, i) => `<li data-i="${i}"><div class="l"><b>${esc(x.o.name)}</b> · ${esc(fmtDay(x.p.start))}, ${esc(fmtTime(x.p.start))}<br><span class="muted">${Math.round((x.p.end - x.p.start) / 60000) + 1} min · up to ${Math.round(x.p.maxAlt)}° · ${SG.compass(x.p.startAz)} → ${SG.compass(x.p.endAz)}</span></div><span class="r">watch →</span></li>`).join('')}</ul>` : '<p class="muted">No bright passes in the next 3 days from here. They\'re only visible near dawn or dusk, when the station is sunlit and your sky is dark.</p>');
      el.querySelectorAll('li[data-s]').forEach(li => li.onclick = () => { const o = stations[+li.dataset.s].o; SG.closePanels(); SG.setTarget(o); SG.openCard(o); });
      el.querySelectorAll('li[data-i]').forEach(li => li.onclick = () => { const x = rows.slice(0, 6)[+li.dataset.i]; jumpTo(new Date(x.p.start.getTime() - 60000), `${x.o.name} pass`, x.o); });
    } },
    { title: 'Next eclipses from here', render: (el) => {
      el.innerHTML = '<p class="muted">Calculating…</p>';
      setTimeout(() => {
        const { solar, lunar } = nextEclipses(3);
        const items = [...solar.map(e => ({ solar: true, kind: e.kind, t: e.peak.time, extra: `${Math.round(e.obscuration * 100)}% of the Sun covered` })), ...lunar.map(e => ({ solar: false, kind: e.kind, t: e.peak, extra: e.kind === 'total' ? 'Moon turns red' : 'part of the Moon darkens' }))]
          .sort((a, b) => a.t.date - b.t.date);
        el.innerHTML = `<ul class="xlist">${items.map((x, i) => `<li data-i="${i}"><div class="l"><b>${x.kind[0].toUpperCase() + x.kind.slice(1)} ${x.solar ? 'solar' : 'lunar'} eclipse</b><br><span class="muted">${esc(fmtDate(x.t.date))} · ${esc(x.extra)}</span></div><span class="r">${relDays(x.t.date - SG.now()).replace('in ', '')}<br>see it →</span></li>`).join('')}</ul><p class="muted" style="font-size:12px">Only eclipses visible from ${state.event ? esc(state.event.place) : 'your location'}. Never look at the Sun without proper eclipse glasses.</p>`;
        el.querySelectorAll('li').forEach(li => li.onclick = () => { const x = items[+li.dataset.i]; SG.goToEvent(eclipseEvent(x.kind, x.solar, x.t)); });
      }, 30);
    } },
    { title: 'For you', render: forYou },
    { title: 'Your named stars', render: (el) => {
      const list = namedObjs();
      el.innerHTML = list.length ? `<ul class="xlist">${list.map(({ n, s }, i) => `<li data-i="${i}"><div class="l"><b style="color:#ffb3dc">♥ ${esc(n.name)}</b><br><span class="muted">${esc(s.name || SG.displayName(s))} in ${esc(SG.conName[s.con] || '')}</span></div><span class="r">${SG.altOf(s) > 0 ? Math.round(SG.altOf(s)) + '° up' : 'not up'}</span></li>`).join('')}</ul>` : '<p class="muted">Tap any star and choose <b>☆ Name this star</b> to give it a name, like "Our star" or "Grandma\'s star." Names are saved on this phone.</p>';
      el.querySelectorAll('li').forEach(li => li.onclick = () => { const { s } = list[+li.dataset.i]; SG.closePanels(); SG.setTarget(s); SG.openCard(s); });
    } },
  );

  // ---------- go ----------
  renderQuestBar();
  SG.updateSky();
  applySharedLink();
})();

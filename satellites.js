/* Stargaze — satellites.
 * Two optional layers (Layers panel):
 *   "Satellites (brightest)": CelesTrak's ~150 brightest satellites
 *   "Starlink only": every Starlink satellite (~9,000)
 * Positions come from orbital elements (TLEs) via /api/tle, propagated on the phone with satellite.js.
 * To keep the frame rate up, positions are refreshed round-robin within a small time budget per frame.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { A, state, esc } = SG;
  const DEG = Math.PI / 180;
  const STATION_IDS = new Set([25544, 48274, 20580]); // already drawn by the Space stations layer
  const sets = {
    satsall: { group: 'visual', label: 'satellites', color: '#d8f5e6', list: null, loading: false, cursor: 0 },
    starlink: { group: 'starlink', label: 'Starlink satellites', color: '#4fc3ff', list: null, loading: false, cursor: 0 },
  };

  async function load(key) {
    const s = sets[key]; if (s.list || s.loading || !window.satellite) return;
    s.loading = true;
    const cacheKey = 'stargaze-tle-' + s.group;
    let text = null;
    try { const c = JSON.parse(localStorage.getItem(cacheKey) || 'null'); if (c && Date.now() - c.t < 12 * 3600000) text = c.text; } catch (e) {}
    if (!text) {
      if (key === 'starlink') SG.toast('Loading Starlink satellites…', 2500);
      try { const r = await fetch(`/api/tle?group=${s.group}`); if (r.ok) { const t = await r.text(); if (/^1 /m.test(t)) text = t; } } catch (e) {}
      if (text) { try { localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), text })); } catch (e) { /* Starlink can be too big for storage; fine */ } }
      else { try { const c = JSON.parse(localStorage.getItem(cacheKey) || 'null'); if (c) text = c.text; } catch (e) {} }
    }
    s.loading = false;
    if (!text) { SG.toast(`Couldn't load ${s.label} right now. Check your connection.`, 3500); return; }
    const lines = text.split(/\r?\n/), list = [];
    for (let i = 0; i < lines.length - 1; i++) {
      const l1 = lines[i].trim(), l2 = (lines[i + 1] || '').trim();
      if (!l1.startsWith('1 ') || !l2.startsWith('2 ')) continue;
      const id = parseInt(l1.slice(2, 7), 10); if (STATION_IDS.has(id)) continue;
      const name = (i > 0 && !lines[i - 1].trim().startsWith('2 ') ? lines[i - 1].trim() : `Satellite ${id}`).replace(/^0 /, '');
      let satrec; try { satrec = satellite.twoline2satrec(l1, l2); } catch (e) { continue; }
      if (!satrec || satrec.error) continue;
      list.push({ kind: 'satx', set: key, id, name: titleCase(name), satrec, az: 0, alt: -90, sunlit: false, height: 0, enu: [0, 0, -1], ok: false });
    }
    s.list = list; s.cursor = 0;
    refreshAll(key);
    const up = list.filter(o => o.alt > 0).length;
    SG.toast(`Tracking ${list.length.toLocaleString()} ${s.label} · ${up.toLocaleString()} above your horizon now`, 3500);
  }
  function titleCase(n) { return /[a-z]/.test(n) ? n : n.replace(/\b([A-Z])([A-Z]+)\b/g, (m, a, b) => m.length <= 4 ? m : a + b.toLowerCase()); }

  // per-batch context: observer, sidereal time and Sun direction are shared by every satellite at one moment
  function ctxFor(date) {
    const v = A.GeoVector(A.Body.Sun, A.MakeTime(date), false), l = Math.hypot(v.x, v.y, v.z);
    return { date, gmst: satellite.gstime(date), gd: { latitude: state.lat * DEG, longitude: state.lon * DEG, height: 0 }, sun: [v.x / l, v.y / l, v.z / l] };
  }
  function update(o, c) {
    const pv = satellite.propagate(o.satrec, c.date);
    if (!pv || !pv.position || isNaN(pv.position.x)) { o.ok = false; return; }
    const ecf = satellite.eciToEcf(pv.position, c.gmst), la = satellite.ecfToLookAngles(c.gd, ecf);
    o.az = la.azimuth / DEG; o.alt = la.elevation / DEG; o.range = la.rangeSat;
    const p = pv.position, along = p.x * c.sun[0] + p.y * c.sun[1] + p.z * c.sun[2];
    o.sunlit = along > 0 || Math.hypot(p.x - c.sun[0] * along, p.y - c.sun[1] * along, p.z - c.sun[2] * along) > 6371;
    o.height = Math.hypot(p.x, p.y, p.z) - 6371;
    o.enu = SG.azAltToEnu(o.az, o.alt); o.ok = true;
  }
  function refreshAll(key) { const s = sets[key]; if (!s.list) return; const c = ctxFor(SG.now()); for (const o of s.list) update(o, c); }

  // orbital elements are only good for a few weeks around their date
  function inRange() { return Math.abs(SG.now().getTime() - Date.now()) < 14 * 86400000; }
  let warned = false;

  SG.onLayer = (k, on) => { if (on && sets[k]) { load(k); warned = false; } };
  for (const k in sets) if (state.layers[k]) load(k);
  // a jump in time (date picker, history) needs a full refresh, not a slow round-robin
  SG.onSky.push(() => { for (const k in sets) if (state.layers[k] && sets[k].list && inRange()) refreshAll(k); });

  SG.drawFront.push((ctx) => {
    const active = Object.keys(sets).filter(k => state.layers[k] && sets[k].list);
    if (!active.length || !window.satellite) return;
    if (!inRange()) { if (!warned) { warned = true; SG.toast('Satellite positions are only known for dates near today.', 3500); } return; }
    // refresh as many positions as fit in ~6 ms, continuing where the last frame stopped
    const c = ctxFor(SG.now()), t0 = performance.now();
    for (const k of active) {
      const s = sets[k], n = s.list.length;
      for (let i = 0; i < n && performance.now() - t0 < 6; i++) { update(s.list[s.cursor], c); s.cursor = (s.cursor + 1) % n; }
    }
    const dark = SG.sunAlt() < -4, zoomed = state.fov < 25, many = active.includes('starlink');
    ctx.save(); ctx.font = '11px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const k of active) {
      const s = sets[k];
      for (const o of s.list) {
        if (!o.ok || o.alt < 0) continue;
        const p = SG.project(o.enu); if (!SG.onScreen(p)) continue;
        const lit = o.sunlit && dark;
        ctx.globalAlpha = lit ? 0.95 : 0.5;
        ctx.fillStyle = s.color;
        const r = lit ? (many ? 1.7 : 2.3) : 1.4;
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
        if (zoomed || (!many && lit)) { ctx.globalAlpha = lit ? 0.75 : 0.4; ctx.fillText(o.name, p[0] + 5, p[1]); }
        SG.addVisible(o, p[0], p[1], 0);
      }
    }
    ctx.restore();
  });

  SG.cards.satx = (o) => {
    const starlink = o.set === 'starlink' || /starlink/i.test(o.name);
    const blurb = starlink
      ? 'One of SpaceX\'s Starlink internet satellites. There are thousands of them about 550 km up, each roughly the size of a table with a long solar panel. Right after launch they travel in a line, the famous "Starlink train". Later they spread out and usually only catch the sunlight for an hour or two after sunset and before sunrise.'
      : 'One of the brightest satellites in orbit. Satellites have no lights of their own: you see them because they reflect sunlight, which is why they show up near dusk and dawn and then fade as they slip into Earth\'s shadow.';
    return {
      html: `<h2>${esc(o.name)}</h2><div class="sub">${o.alt > 0 ? `Up now: ${SG.compass(o.az)}, ${Math.round(o.alt)}° high` : 'Below the horizon right now'} · ${Math.round(o.height).toLocaleString()} km up${o.range ? ` · ${Math.round(o.range).toLocaleString()} km away` : ''}</div>
      <p>${o.sunlit ? (SG.sunAlt() < -4 ? 'It\'s in sunlight right now, so you may be able to see it as a moving point of light.' : 'It\'s in sunlight, but your sky is too bright to see it.') : 'It\'s in Earth\'s shadow right now, so it\'s dark and can\'t be seen.'}</p>
      <p>${esc(blurb)}</p>
      <p class="muted">Catalog number ${o.id} · positions from CelesTrak</p>
      <div class="cardActions"><button class="pill" data-pt>◎ Point me there</button><a class="pill" href="https://celestrak.org/NORAD/elements/gp.php?CATNR=${o.id}&FORMAT=TLE" target="_blank" rel="noopener">Orbit data</a></div>`,
      bind: (el) => { el.querySelector('[data-pt]').onclick = () => SG.setTarget(o); }
    };
  };
})();

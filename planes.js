/* Stargaze — planes overhead (layer "Planes overhead").
 * "Is that a star or a plane?" Live aircraft within ~110 km, from community ADS-B receivers (adsb.lol / airplanes.live),
 * fetched through /api/live with your location rounded to ~10 km. Refreshed every 10 s and moved smoothly in between.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { state, esc } = SG;
  const DEG = Math.PI / 180, FT = 0.3048, KT = 1.852;
  let planes = [], fetchedAt = 0, busy = false, timer = 0, failed = 0;

  // local east-north-up offset (km) of a point from the observer, then its direction in the sky
  function lookAt(lat, lon, altM) {
    const R = 6371;
    const p1 = state.lat * DEG, l1 = state.lon * DEG, p2 = lat * DEG, l2 = lon * DEG, h = altM / 1000;
    const o = [R * Math.cos(p1) * Math.cos(l1), R * Math.cos(p1) * Math.sin(l1), R * Math.sin(p1)];
    const t = [(R + h) * Math.cos(p2) * Math.cos(l2), (R + h) * Math.cos(p2) * Math.sin(l2), (R + h) * Math.sin(p2)];
    const d = [t[0] - o[0], t[1] - o[1], t[2] - o[2]];
    const e = -Math.sin(l1) * d[0] + Math.cos(l1) * d[1];
    const n = -Math.sin(p1) * Math.cos(l1) * d[0] - Math.sin(p1) * Math.sin(l1) * d[1] + Math.cos(p1) * d[2];
    const u = Math.cos(p1) * Math.cos(l1) * d[0] + Math.cos(p1) * Math.sin(l1) * d[1] + Math.sin(p1) * d[2];
    const range = Math.hypot(e, n, u);
    return { enu: [e / range, n / range, u / range], range, alt: Math.asin(u / range) / DEG, az: (Math.atan2(e, n) / DEG + 360) % 360 };
  }
  async function refresh() {
    if (busy || !state.layers.planes) return; busy = true;
    try {
      const d = await SG.liveFeed('planes', 8000, `&lat=${state.lat.toFixed(1)}&lon=${state.lon.toFixed(1)}`);
      const old = Object.fromEntries(planes.map(p => [p.hex, p]));
      planes = d.ac.filter(a => typeof a.alt === 'number' && a.alt > 300).map(a => Object.assign(old[a.hex] || { kind: 'plane' }, a, { t: d.time || Date.now() }));
      fetchedAt = Date.now(); failed = 0;
    } catch (e) {
      if (++failed === 2) SG.toast('Couldn\'t get live plane positions right now.', 3000);
    }
    busy = false;
  }
  function start() { clearInterval(timer); refresh(); timer = setInterval(refresh, 10000); }
  function stop() { clearInterval(timer); planes = []; }
  const prevLayer = SG.onLayer;
  SG.onLayer = (k, on) => {
    if (prevLayer) prevLayer(k, on);
    if (k === 'planes') { if (on) { start(); SG.toast('Looking for planes near you…', 2000); } else stop(); }
  };
  if (state.layers.planes) setTimeout(start, 2500);
  document.addEventListener('visibilitychange', () => { if (!state.layers.planes) return; if (document.hidden) clearInterval(timer); else start(); });

  // positions are only meaningful for right now
  const live = () => Math.abs(SG.now().getTime() - Date.now()) < 120000;

  SG.drawFront.push((ctx) => {
    if (!state.layers.planes || !planes.length || !live()) return;
    const now = Date.now();
    ctx.save(); ctx.font = '11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    for (const p of planes) {
      // dead-reckon along its track since the last update
      let lat = p.lat, lon = p.lon;
      if (p.gs && p.track != null) {
        const km = p.gs * KT * Math.min(30, (now - p.t) / 1000) / 3600, b = p.track * DEG;
        lat += km * Math.cos(b) / 111.2; lon += km * Math.sin(b) / (111.2 * Math.cos(lat * DEG));
      }
      const l = lookAt(lat, lon, p.alt * FT);
      p.enu = l.enu; p.az = l.az; p.el = l.alt; p.range = l.range;
      if (l.alt < 0.5) continue;
      const s = SG.project(p.enu); if (!SG.onScreen(s)) continue;
      // heading on screen
      const ahead = lookAt(lat + Math.cos((p.track || 0) * DEG) * 0.05, lon + Math.sin((p.track || 0) * DEG) * 0.05 / Math.cos(lat * DEG), p.alt * FT);
      const s2 = SG.project(ahead.enu), ang = s2 ? Math.atan2(s2[1] - s[1], s2[0] - s[0]) : 0;
      ctx.save(); ctx.translate(s[0], s[1]); ctx.rotate(ang);
      ctx.fillStyle = '#ffb4a8'; ctx.beginPath();
      ctx.moveTo(8, 0); ctx.lineTo(-5, -6); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
      // blinking nav light, like the real thing
      if (Math.floor(now / 600) % 2) { ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(s[0], s[1], 1.6, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(255, 200, 190, 0.85)';
      ctx.fillText(p.flight || p.reg || p.type || '✈', s[0] + 11, s[1] - 1);
      SG.addVisible(p, s[0], s[1], 1);
    }
    ctx.restore();
  });

  SG.cards.plane = (p) => {
    const altFt = Math.round(p.alt), altKm = (p.alt * FT / 1000).toFixed(1);
    const who = p.desc || p.type || 'Aircraft';
    return {
      html: `<h2>✈ ${esc(p.flight || p.reg || 'Aircraft')}</h2><div class="sub">${esc(who)}${p.op ? ' · ' + esc(p.op) : ''}${p.reg && p.flight ? ' · ' + esc(p.reg) : ''}</div>
      <div class="facts"><span>${altFt.toLocaleString()} ft (${altKm} km) up</span>${p.gs ? `<span>${Math.round(p.gs * KT).toLocaleString()} km/h</span>` : ''}${p.range ? `<span>${p.range.toFixed(0)} km away</span>` : ''}${p.track != null ? `<span>heading ${SG.compass(p.track)}</span>` : ''}</div>
      <p>Not a star! Planes have blinking red and green lights and a white strobe, and you can watch them move. Satellites glide steadily without blinking; stars stay put (and twinkle).</p>
      <p class="muted">Live from community-run ADS-B receivers. Planes are usually 10–12 km up; even the highest are about 40 times closer than the International Space Station.</p>
      <div class="cardActions">${p.flight ? `<a class="pill" href="https://www.flightaware.com/live/flight/${encodeURIComponent(p.flight)}" target="_blank" rel="noopener">Where is it going?</a>` : ''}<a class="pill" href="https://globe.adsb.lol/?icao=${encodeURIComponent(p.hex)}" target="_blank" rel="noopener">Live map</a></div>`,
    };
  };
})();

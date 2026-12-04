/* Stargaze — "Follow the journey".
 * A button on spacecraft, comet/asteroid, space-station, satellite and sci-fi cards that plays a short animation:
 *  - spacecraft, comets & asteroids: the whole trip as a time-lapse (real NASA JPL trajectory), with the planets moving
 *    too and captions at each flyby. For long trips the clock jumps a whole day at a time, so the stars hold still.
 *  - space stations & satellites: one full orbit, sped up, with the view riding along.
 *  - sci-fi: a guided tour from stop to stop along the story's route.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { A, state, esc } = SG;
  const DEG = Math.PI / 180, DAY = 86400000;
  const $ = (id) => document.getElementById(id);
  const d = (s) => new Date(s + (s.length > 10 ? ':00Z' : 'T12:00:00Z')).getTime();

  // ---------- flyby captions ----------
  const MILESTONES = {
    voyager1: [['1979-03-05', 'Jupiter flyby: volcanoes on Io!'], ['1980-11-12', 'Saturn and its big moon Titan'], ['1990-02-14', 'Turns around to take the "Pale Blue Dot" photo of Earth'], ['1998-02-17', 'Becomes the most distant human-made object'], ['2012-08-25', 'Crosses into interstellar space']],
    voyager2: [['1979-07-09', 'Jupiter flyby'], ['1981-08-25', 'Saturn flyby'], ['1986-01-24', 'Uranus: the only spacecraft ever to visit'], ['1989-08-25', 'Neptune: the only visit ever'], ['2018-11-05', 'Crosses into interstellar space']],
    newhorizons: [['2007-02-28', 'Jupiter slingshot speeds it up'], ['2015-07-14', 'Pluto flyby: a heart-shaped glacier!'], ['2019-01-01', 'Arrokoth: the most distant object ever visited']],
    pioneer10: [['1973-12-04', 'First spacecraft to visit Jupiter'], ['1983-06-13', 'Passes the orbit of Neptune'], ['2003-01-23', 'Last faint signal received']],
    pioneer11: [['1974-12-03', 'Jupiter flyby'], ['1979-09-01', 'First spacecraft to visit Saturn'], ['1995-09-30', 'Last contact']],
    jwst: [['2022-01-24', 'Arrives at L2, 1.5 million km from Earth'], ['2022-07-12', 'First full-color images released']],
    parker: [['2018-10-03', 'First Venus flyby'], ['2018-11-06', 'First close pass of the Sun'], ['2021-04-28', 'First spacecraft to touch the Sun\'s corona'], ['2024-12-24', 'Closest ever: 6.1 million km from the Sun']],
    clipper: [['2025-03-01', 'Mars flyby'], ['2026-12-03', 'Earth flyby, then off to Jupiter'], ['2030-04-11', 'Arrives at Jupiter to study Europa']],
    juice: [['2024-08-20', 'Moon and Earth double flyby'], ['2025-08-31', 'Venus flyby'], ['2026-09-29', 'Earth flyby'], ['2029-01-15', 'Last Earth flyby'], ['2031-07-15', 'Arrives at Jupiter']],
    lucy: [['2022-10-16', 'Earth flyby'], ['2023-11-01', 'Asteroid Dinkinesh, with a surprise moon'], ['2024-12-12', 'Earth flyby'], ['2025-04-20', 'Asteroid Donaldjohanson'], ['2027-08-12', 'Reaches the Trojan asteroids near Jupiter']],
    psyche: [['2026-05-15', 'Mars flyby'], ['2029-08-01', 'Arrives at the metal asteroid Psyche']],
    oumuamua: [['2017-09-09', 'Swings closest to the Sun'], ['2017-10-14', 'Closest to Earth'], ['2017-10-19', 'Spotted from Hawaii, already leaving']],
    borisov: [['2019-08-30', 'Discovered by an amateur astronomer'], ['2019-12-08', 'Closest to the Sun'], ['2019-12-28', 'Closest to Earth']],
    atlas3i: [['2025-07-01', 'Discovered'], ['2025-10-29', 'Closest to the Sun'], ['2025-12-19', 'Closest to Earth']],
    halley: [['1986-02-09', 'Closest to the Sun'], ['1986-03-14', 'The Giotto probe flies through its head'], ['1986-04-11', 'Closest to Earth']],
    apophis: [['2029-04-13T21:46', 'Closest pass: 32,000 km, closer than TV satellites, visible to the naked eye']],
    yr4: [['2024-12-27', 'Discovered'], ['2025-02-18', 'Impact chance peaks at 3%, then drops to zero']],
  };
  const TRACKED = new Set(['voyager1', 'voyager2', 'newhorizons', 'pioneer10', 'pioneer11', 'jwst', 'parker', 'clipper', 'juice', 'lucy', 'psyche', 'oumuamua', 'borisov', 'atlas3i', 'halley', 'apophis', 'yr4', 'bennu', 'ceres', 'vesta']);
  const LOOP_NOTE = { ceres: 'Watch it loop backwards: that\'s Earth overtaking it.', vesta: 'Watch it loop backwards: that\'s Earth overtaking it.', bennu: 'Two years of wandering.' };

  // ---------- sci-fi routes ----------
  const SUN = { planet: 'Sun', label: 'Home' };
  const SCIFI_ROUTES = {
    '2001': [[{ planet: 'Moon' }, 'The Moon: a black monolith dug up in crater Tycho beams a signal at Jupiter'], [{ planet: 'Jupiter' }, 'Discovery One reaches Jupiter, with HAL 9000 on board'], [{ planet: 'Saturn' }, 'In Clarke\'s novel, the Star Gate opens at Saturn\'s moon Iapetus']],
    interstellar: [[SUN, 'The Endurance leaves Earth'], [{ planet: 'Mars' }, 'Past Mars, heading out'], [{ planet: 'Saturn' }, 'Two years later: the wormhole beside Saturn'], [null, 'Through it to Gargantua, in another galaxy: no spot in our sky']],
    dune: [[SUN, 'House Atreides leaves Caladan'], [{ star: 'Canopus' }, 'Arrakis, around Canopus: about 310 light-years away']],
    vulcan: [[SUN, 'Starfleet, Earth'], [{ star: 'Keid' }, 'Vulcan, around 40 Eridani A: 16 light-years'], [{ radec: [164.12, 7.01], label: 'Wolf 359' }, 'The Battle of Wolf 359: under 8 light-years from home']],
    hitchhikers: [[SUN, 'Earth, minutes before it\'s demolished for a hyperspace bypass'], [{ star: 'Betelgeuse' }, 'Ford Prefect\'s home, near Betelgeuse: about 550 light-years']],
    avatar: [[SUN, 'Earth, 2148'], [{ star: 'Rigil Kentaurus' }, 'Pandora at Alpha Centauri: nearly 6 years at 70% of light speed']],
    threebody: [[{ star: 'Rigil Kentaurus' }, 'Trisolaris, tossed around by three suns'], [SUN, 'Their fleet sets out for Earth: a 400-year voyage']],
    contact: [[{ star: 'Vega' }, 'A radio signal from Vega, 25 light-years away'], [SUN, 'Earth builds the Machine from the plans'], [{ star: 'Vega' }, 'Ellie rides a wormhole to Vega'], [{ dso: 'Galactic Center' }, 'And on, in the novel, to the center of the galaxy']],
    superman: [[{ radec: [182.52, -15.07], label: 'Krypton' }, 'Krypton\'s red sun, in Corvus'], [SUN, 'Baby Kal-El\'s rocket lands in Kansas']],
    alien: [[SUN, 'The tug Nostromo, heading home'], [{ radec: [49.5534, -62.5064], label: 'Zeta Reticuli' }, 'A beacon on LV-426, at Zeta Reticuli: 39 light-years']],
    hailmary: [[SUN, 'Astrophage is dimming the Sun'], [{ radec: [26.017, -15.9375], label: 'Tau Ceti' }, 'Tau Ceti, 12 light-years: the one nearby star that isn\'t dimming'], [{ star: 'Keid' }, 'Rocky\'s home star, 40 Eridani']],
    halo: [[SUN, 'Earth'], [{ star: 'Ran' }, 'Reach, at Epsilon Eridani: 10.5 light-years']],
    babylon5: [[SUN, 'Earth Alliance'], [{ star: 'Ran' }, 'Babylon 5 station, at Epsilon Eridani']],
    foundation: [[SUN, 'Our quiet corner of the galaxy'], [{ dso: 'Galactic Center' }, 'Trantor, near the center of the Milky Way: about 26,000 light-years']],
    lostinspace: [[SUN, 'The Jupiter 2 launches from Earth'], [{ star: 'Rigil Kentaurus' }, 'Bound for Alpha Centauri, but they get lost']],
    martian: [[SUN, 'Ares III leaves Earth'], [{ planet: 'Mars' }, 'Mark Watney is left behind on Mars'], [SUN, 'Hermes whips back around Earth'], [{ planet: 'Mars' }, 'And returns to Mars for the rescue']],
    expanse: [[{ planet: 'Mars' }, 'Mars, the Martian Congressional Republic'], [{ probe: 'ceres' }, 'Ceres, home of the Belters'], [{ planet: 'Jupiter' }, 'Ganymede, the breadbasket of the outer planets'], [{ planet: 'Uranus' }, 'The Ring gate, out past Uranus']],
    adastra: [[{ planet: 'Moon' }, 'Roy McBride crosses the lawless Moon'], [{ planet: 'Mars' }, 'The underground base on Mars'], [{ planet: 'Neptune' }, 'Neptune: the Lima Project, at the edge of the solar system']],
  };

  // ---------- shared state ----------
  let J = null;           // the journey playing now
  let toEnu = null;       // latest equatorial → local-sky transform
  SG.onSky.push((f) => { toEnu = f; });

  function ui() {
    if ($('jbar')) return $('jbar');
    const el = document.createElement('div'); el.id = 'jbar';
    el.innerHTML = `<div class="jt"><b id="jTitle"></b><span id="jDate"></span></div><div id="jCap"></div><div class="jprog"><i id="jProg"></i></div>
      <div class="jbtns"><button class="pill" id="jPause">⏸ Pause</button><button class="pill" id="jStop">✕ Done</button></div>`;
    document.body.appendChild(el);
    $('jPause').onclick = () => { if (!J) return; J.paused = !J.paused; $('jPause').textContent = J.paused ? '▶ Play' : '⏸ Pause'; if (!J.paused) J.last = performance.now(); };
    $('jStop').onclick = () => stop();
    return el;
  }
  function caption(t) { const c = $('jCap'); if (c && c.textContent !== t) c.textContent = t; }

  function start(j) {
    stop(true);
    SG.closeCard(); SG.closePanels(); SG.clearTarget();
    j.saved = { baseTime: state.baseTime, off: state.timeOffsetMin, mode: state.mode, fov: state.fov, forceNight: state.forceNight };
    if (state.mode !== 'drag') SG.setMode('drag');
    j.p = 0; j.hold = 0; j.paused = false; j.last = performance.now(); j.passed = new Set();
    J = j;
    ui().classList.add('open');
    $('jTitle').textContent = j.title; $('jPause').textContent = '⏸ Pause';
    caption(j.intro || '');
    if (j.setup) j.setup();
  }
  function stop(silent) {
    if (!J) return;
    const j = J; J = null;
    if (j.teardown) j.teardown();
    state.baseTime = j.saved.baseTime; state.timeOffsetMin = j.saved.off; state.forceNight = j.saved.forceNight; state.fov = j.saved.fov;
    if (j.saved.mode !== 'drag') SG.setMode(j.saved.mode);
    SG.updateSky();
    const b = $('jbar'); if (b) b.classList.remove('open');
    if (!silent && j.done) SG.toast('Back to now ✦', 1500);
  }
  SG.stopJourney = stop; SG.journeyActive = () => !!J;

  // camera rides along with a direction in the sky
  function follow(enu, k = 0.12) {
    const { az, alt } = SG.enuToAzAlt(enu);
    const dy = ((az - state.yaw + 540) % 360) - 180;
    state.yaw = (state.yaw + dy * k + 360) % 360;
    const want = Math.max(-89, Math.min(89, alt - state.fov * 0.12));
    state.pitch += (want - state.pitch) * k;
  }
  const fmtD = (ms, withTime) => new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}) });

  // date at the same sidereal time as `lst0`, so the stars hold still while the days fly by
  function lockSidereal(ms, lst0) {
    const lst = ((A.SiderealTime(A.MakeTime(new Date(ms))) + state.lon / 15) % 24 + 24) % 24;
    let diff = lst0 - lst; diff = ((diff % 24) + 24) % 24; if (diff > 12) diff -= 24;
    return ms + diff * 3600000 / 1.00273790935;
  }

  // ---------- frame loop ----------
  SG.onFrame.push(() => {
    if (!J) return;
    const nowP = performance.now(), dt = Math.min(100, nowP - J.last); J.last = nowP;
    if (!J.paused) {
      if (J.hold > 0) J.hold -= dt; else J.p = Math.min(1, J.p + dt / J.duration);
    }
    J.step(J.p);
    $('jProg').style.width = (J.p * 100).toFixed(1) + '%';
    if (J.p >= 1 && J.hold <= 0 && !J.paused) {
      if (!J.endHold) { J.endHold = true; J.hold = 2500; if (J.outro) caption(J.outro); }
      else { J.done = true; stop(); }
    }
  });
  // path drawing
  SG.drawFront.push((ctx) => {
    if (!J) return;
    const pts = J.path ? J.path() : null;
    ctx.save(); ctx.lineWidth = 2; ctx.lineCap = 'round';
    if (pts) for (const pass of [0, 1]) {
      ctx.setLineDash(pass ? [] : [4, 6]);
      ctx.strokeStyle = pass ? 'rgba(255, 207, 110, 0.9)' : 'rgba(255, 207, 110, 0.3)';
      ctx.beginPath(); let prev = null;
      let prevE = null;
      for (const q of pts) {
        if (!!q.done !== !!pass) { prev = null; continue; }
        const p = SG.project(q.enu);
        if (p && prev && SG.dot(q.enu, prevE) > 0.985) { ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); }
        prev = p; prevE = q.enu;
      }
      ctx.stroke();
    }
    if (J.focus) { const f = J.focus(), p = f && SG.project(f); if (p) { const r = 14 + 3 * Math.sin(performance.now() / 250); ctx.setLineDash([]); ctx.strokeStyle = 'rgba(255, 207, 110, 0.85)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.stroke(); } }
    // milestone dots
    if (J.marks) for (const m of J.marks) {
      const p = SG.project(m.enu); if (!SG.onScreen(p)) continue;
      ctx.fillStyle = m.done ? '#ffcf6e' : 'rgba(255, 207, 110, 0.35)'; ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, 7); ctx.fill();
    }
    ctx.restore();
  });

  // ---------- spacecraft, comets & asteroids ----------
  const trackCache = {};
  async function getTrack(id) {
    if (trackCache[id]) return trackCache[id];
    const key = 'stargaze-track-' + id;
    try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.t < 7 * DAY) return trackCache[id] = c.d; } catch (e) {}
    const r = await fetch(`/api/probes?track=${id}`); if (!r.ok) throw new Error('track');
    const j = await r.json(); if (!j.xyz || j.xyz.length < 2) throw new Error('track');
    try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d: j })); } catch (e) {}
    return trackCache[id] = j;
  }
  const jdToMs = (jd) => (jd - 2440587.5) * DAY;
  async function playProbe(p) {
    SG.toast('Loading the journey from NASA JPL…', 2500);
    let tr;
    try { tr = await getTrack(p.id); } catch (e) { SG.toast('Couldn\'t load the journey right now. Try again in a moment.', 3500); return; }
    const t0 = jdToMs(tr.jd0), t1 = jdToMs(tr.jd0 + tr.step * (tr.xyz.length - 1));
    const span = t1 - t0, lock = span > 4 * DAY;
    // geocentric direction of every sample, for the drawn path
    const geo = tr.xyz.map((v, i) => {
      const ms = t0 + i * tr.step * DAY;
      let g = v;
      if (tr.center !== 'earth') { const e = A.HelioVector(A.Body.Earth, A.MakeTime(new Date(ms))); g = [v[0] - e.x, v[1] - e.y, v[2] - e.z]; }
      const r = Math.hypot(g[0], g[1], g[2]); return { ms, eqj: [g[0] / r, g[1] / r, g[2] / r], enu: [0, 0, 0], done: false };
    });
    const marks = (MILESTONES[p.id] || []).map(([s, text]) => ({ ms: d(s), text })).filter(m => m.ms >= t0 && m.ms <= t1);
    marks.forEach(m => { const i = Math.round((m.ms - t0) / (tr.step * DAY)); m.eqj = (geo[Math.max(0, Math.min(geo.length - 1, i))]).eqj; m.enu = [0, 0, 0]; });
    const nowMs = Date.now();
    // hold the stars at the moment the middle of the path is due south (highest in the sky)
    const mean = geo.reduce((a, g) => [a[0] + g.eqj[0], a[1] + g.eqj[1], a[2] + g.eqj[2]], [0, 0, 0]);
    const lst0 = Math.hypot(mean[0], mean[1]) > 1e-6 ? ((Math.atan2(mean[1], mean[0]) / DEG / 15) + 24) % 24 : ((A.SiderealTime(A.MakeTime(SG.now())) + state.lon / 15) % 24 + 24) % 24;
    const live = p.data;
    let lastSky = 0;
    start({
      title: p.name, duration: Math.min(30000, Math.max(14000, span / DAY / 365 * 900 + 12000)),
      intro: LOOP_NOTE[p.id] || (p.cat === 'craft' ? `Launch · ${p.launched}` : 'Its path past the Sun'),
      outro: t1 > nowMs + 30 * DAY ? 'The rest of the trip is NASA\'s plan: it hasn\'t happened yet.' : (p.cat === 'craft' ? 'And that\'s where it is today.' : 'Where it went, as seen from Earth.'),
      setup() { this.layer = state.layers.probes; state.layers.probes = true; p.data = { ...tr }; state.forceNight = lock; if (state.fov < 50 && span > 60 * DAY) state.fov = 70; },
      teardown() { p.data = live; state.layers.probes = this.layer; },
      step(f) {
        const ms = t0 + span * f;
        state.baseTime = lock ? lockSidereal(ms, lst0) : ms; state.timeOffsetMin = 0;
        if (performance.now() - lastSky > 30 || f >= 1) { SG.updateSky(); if (SG.updateStatus) SG.updateStatus(); lastSky = performance.now(); }
        $('jDate').textContent = fmtD(ms, span < 4 * DAY) + (ms > nowMs + DAY ? ' (planned)' : '');
        for (const g of geo) g.done = g.ms <= ms;
        for (const m of marks) if (!m.done && m.ms <= ms) { m.done = true; caption(`${fmtD(m.ms)}: ${m.text}`); J.hold = 1800; }
        if (p.enu && p.data) follow(p.enu);
      },
      path() { if (!toEnu) return null; for (const g of geo) toEnu(g.eqj, g.enu); for (const m of marks) toEnu(m.eqj, m.enu); return geo; },
      get marks() { return marks; },
      focus() { return p.enu; },
    });
  }

  // ---------- stations & satellites: one orbit ----------
  function playSat(o) {
    if (!o.satrec || !window.satellite) { SG.toast('Orbit data isn\'t loaded yet.', 2500); return; }
    const period = 2 * Math.PI / o.satrec.no * 60000; // minutes → ms
    const t0 = SG.now().getTime(), span = Math.min(period * 1.02, 3 * 3600000);
    const gd = { latitude: state.lat * DEG, longitude: state.lon * DEG, height: 0 };
    const pts = [];
    for (let s = 0; s <= 240; s++) { const ms = t0 + span * s / 240, l = SG.satLook(o, new Date(ms), gd); if (l) pts.push({ ms, enu: SG.azAltToEnu(l.az, l.alt), alt: l.alt, done: false }); }
    const up = pts.filter(q => q.alt > 0);
    let lastSky = 0, wasUp = null;
    start({
      title: `${o.name}: one orbit`, duration: 16000,
      intro: `Once around the Earth takes ${Math.round(period / 60000)} minutes, at about ${Math.round(Math.sqrt(398600 / (6371 + (o.height || 420))) * 10) / 10} km/s.`,
      outro: up.length ? 'Solid line: where it was above your horizon. Dashed: the part on the far side of the Earth.' : 'It stayed below your horizon this whole orbit: we followed it through the ground.',
      setup() { if (state.fov < 60) state.fov = 90; },
      step(f) {
        const ms = t0 + span * f; state.baseTime = ms; state.timeOffsetMin = 0;
        if (performance.now() - lastSky > 250) { SG.updateSky(); if (SG.updateStatus) SG.updateStatus(); lastSky = performance.now(); }
        $('jDate').textContent = fmtD(ms, true);
        const l = SG.satLook(o, new Date(ms), gd); if (!l) return;
        Object.assign(o, l); o.enu = SG.azAltToEnu(l.az, l.alt);
        for (const q of pts) q.done = q.ms <= ms && q.alt > 0;
        const isUp = l.alt > 0;
        if (isUp !== wasUp) { wasUp = isUp; caption(isUp ? (l.sunlit && SG.sunAlt() < -4 ? 'Above your horizon and sunlit: you could see it now!' : 'Above your horizon') : 'Below your horizon, over the other side of the planet'); }
        follow(o.enu, 0.18);
      },
      path() { return pts.map(q => ({ enu: q.enu, done: q.done || false })); },
      focus() { return o.enu; },
    });
  }

  // ---------- sci-fi tour ----------
  function slerp(a, b, t) {
    const c = Math.max(-1, Math.min(1, SG.dot(a, b))), w = Math.acos(c);
    if (w < 1e-4) return a.slice();
    const s = Math.sin(w), k1 = Math.sin((1 - t) * w) / s, k2 = Math.sin(t * w) / s;
    return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
  }
  function playScifi(sf) {
    const route = SCIFI_ROUTES[sf.id]; if (!route) return;
    const stops = route.map(([t, text]) => ({ text, o: t ? SG.sfTarget(t) : null }));
    const legs = stops.length, LEG = 1 / legs;
    let shown = -1;
    start({
      title: sf.title, duration: legs * 5200, intro: stops[0].text,
      outro: `${sf.world}. ${sf.medium}, ${sf.year}.`,
      setup() { if (state.fov < 60) state.fov = 80; $('jDate').textContent = ''; },
      step(f) {
        const i = Math.min(legs - 1, Math.floor(f / LEG)), within = (f - i * LEG) / LEG;
        // first 45% of each leg: travel from the previous stop; the rest: linger
        const from = stops[Math.max(0, i - 1)].o || stops[i].o, to = stops[i].o || from;
        if (!to) { caption(stops[i].text); return; }
        const tt = i === 0 ? 1 : Math.min(1, within / 0.45), e = tt < 0.5 ? 2 * tt * tt : 1 - (-2 * tt + 2) ** 2 / 2;
        const here = from ? slerp(from.enu, to.enu, e) : to.enu;
        J.cur = { i, here };
        if (i !== shown && (tt >= 1 || !stops[i].o)) { shown = i; caption(stops[i].text); }
        follow(here, 0.2);
      },
      path() {
        if (!J || !J.cur) return null;
        const out = [];
        for (let i = 1; i <= J.cur.i; i++) {
          const a = stops[i - 1].o || stops[i].o, b = stops[i].o || a; if (!a || !b) continue;
          const end = i < J.cur.i ? b.enu : J.cur.here; // the current leg only as far as we've got
          for (let s = 0; s <= 32; s++) out.push({ enu: slerp(a.enu, end, s / 32), done: true });
          out.push({ enu: [0, 0, 0], done: false }); // break between legs
        }
        return out;
      },
      focus() { return J && J.cur ? J.cur.here : null; },
      get marks() { return stops.filter(s => s.o).map((s, k) => ({ enu: s.o.enu, done: J && J.cur && k <= J.cur.i })); },
    });
  }

  // ---------- card button ----------
  SG.cardExtras.push((o) => {
    let go = null;
    if (o.kind === 'probe' && TRACKED.has(o.id)) go = () => playProbe(o);
    else if ((o.kind === 'sat' || o.kind === 'satx') && o.satrec) go = () => playSat(o);
    else if (o.kind === 'scifi' && SCIFI_ROUTES[o.id]) go = () => playScifi(o);
    if (!go) return null;
    const label = o.kind === 'scifi' ? '▶ Follow the journey' : o.kind === 'probe' ? (o.cat === 'craft' ? '▶ Follow the journey' : '▶ Follow its path') : '▶ Follow one orbit';
    return { html: `<button class="pill jgo" data-journey>${label}</button>`, bind: (el) => { const b = el.querySelector('[data-journey]'); if (b) b.onclick = go; } };
  });
  // stop if the person starts doing something else
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && J) stop(); });
})();

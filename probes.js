/* Stargaze — deep-space probes (Voyager, New Horizons, Pioneer, JWST, Parker, Europa Clipper, …).
 * Positions come from NASA JPL Horizons via /api/probes (cached daily); this file interpolates them,
 * converts to the direction you'd look from Earth, and draws them in the sky.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { A, state, esc } = SG;
  const $ = (id) => document.getElementById(id);
  const AU_KM = 149597870.7, C_KMS = 299792.458;

  const INFO = {
    voyager1: { name: 'Voyager 1', short: 'Voyager 1', launched: 'September 5, 1977', wiki: 'Voyager 1', keys: ['Voyager', 'Voyager 1'],
      text: 'The farthest human-made object. After flying past Jupiter (1979) and Saturn (1980), it kept going and in August 2012 became the first spacecraft to reach interstellar space. It carries the Golden Record: sounds and images of Earth, in case anyone ever finds it.',
      fact: 'In November 2026 it became the first spacecraft ever to be a full light-day from Earth: a radio message now takes more than 24 hours to reach it, and the same again for the reply.' },
    voyager2: { name: 'Voyager 2', short: 'Voyager 2', launched: 'August 20, 1977', wiki: 'Voyager 2', keys: ['Voyager', 'Voyager 2'],
      text: 'The only spacecraft ever to visit Uranus (1986) and Neptune (1989), after Jupiter and Saturn too. It crossed into interstellar space in November 2018, heading south of the plane of the planets. It carries a copy of the Golden Record.',
      fact: 'It\'s so far south in the sky that only the big dish in Canberra, Australia can talk to it.' },
    newhorizons: { name: 'New Horizons', short: 'New Horizons', launched: 'January 19, 2006', wiki: 'New Horizons', keys: ['New Horizons', 'Pluto probe'],
      text: 'Gave us the first close-up look at Pluto on July 14, 2015, revealing a heart-shaped glacier. On New Year\'s Day 2019 it flew past Arrokoth, the most distant object ever explored up close. It\'s now in the Kuiper Belt.',
      fact: 'It carries some of the ashes of Clyde Tombaugh, who discovered Pluto in 1930.' },
    pioneer10: { name: 'Pioneer 10', short: 'Pioneer 10', launched: 'March 2, 1972', wiki: 'Pioneer 10', keys: ['Pioneer', 'Pioneer 10'],
      text: 'The first spacecraft to cross the asteroid belt and the first to fly past Jupiter, in 1973. We last heard from it in 2003. It\'s silently coasting toward Aldebaran, the red eye of Taurus.',
      fact: 'It carries the Pioneer plaque, a drawing of two humans and a map to find the Sun, in case aliens ever pick it up.' },
    pioneer11: { name: 'Pioneer 11', short: 'Pioneer 11', launched: 'April 5, 1973', wiki: 'Pioneer 11', keys: ['Pioneer', 'Pioneer 11'],
      text: 'The first spacecraft to visit Saturn, in 1979, after a close pass of Jupiter. Contact was lost in 1995. It\'s drifting toward the constellation Aquila.',
      fact: 'Like Pioneer 10, it carries a plaque with a message for anyone who finds it.' },
    jwst: { name: 'James Webb Space Telescope', short: 'Webb', launched: 'December 25, 2021', wiki: 'James Webb Space Telescope', keys: ['JWST', 'Webb', 'James Webb'],
      text: 'The most powerful space telescope ever built. Its 6.5-metre gold-coated mirror sees infrared light, letting it look back to some of the first galaxies that formed after the Big Bang. It orbits a point about 1.5 million km from Earth, always on the side away from the Sun.',
      fact: 'Its tennis-court-sized sunshield keeps the telescope at about −233 °C, so its own warmth doesn\'t blind it.' },
    parker: { name: 'Parker Solar Probe', short: 'Parker', launched: 'August 12, 2018', wiki: 'Parker Solar Probe', keys: ['Parker', 'Parker Solar Probe', 'Solar probe'],
      text: 'A spacecraft that "touches" the Sun, diving through its outer atmosphere, the corona. Behind a thick heat shield, it swoops within about 6 million km of the Sun\'s surface.',
      fact: 'It\'s the fastest object people have ever made: around 690,000 km/h at closest approach, fast enough to go from Denver to Tokyo in under a minute.' },
    clipper: { name: 'Europa Clipper', short: 'Europa Clipper', launched: 'October 14, 2024', wiki: 'Europa Clipper', keys: ['Europa Clipper', 'Clipper'],
      text: 'On its way to Jupiter (arriving in 2030) to study Europa, a moon with a global ocean under its icy shell: one of the best places to look for life beyond Earth.',
      fact: 'It\'s the largest spacecraft NASA has ever built for a planetary mission, with solar arrays wider than a basketball court.' },
    juice: { name: 'JUICE', short: 'JUICE', launched: 'April 14, 2023', wiki: 'Jupiter Icy Moons Explorer', keys: ['JUICE', 'Jupiter Icy Moons Explorer'],
      text: 'The European Space Agency\'s Jupiter Icy Moons Explorer, heading for Jupiter (arriving 2031) to study Ganymede, Callisto and Europa. It will become the first spacecraft to orbit a moon other than our own.',
      fact: 'Ganymede, its final target, is bigger than the planet Mercury.' },
    lucy: { name: 'Lucy', short: 'Lucy', launched: 'October 16, 2021', wiki: 'Lucy (spacecraft)', keys: ['Lucy'],
      text: 'Touring the Trojan asteroids, ancient leftovers from when the planets formed that share Jupiter\'s orbit. It reaches its first Trojan in 2027.',
      fact: 'It\'s named after the "Lucy" fossil, because these asteroids are like fossils of the early solar system.' },
    psyche: { name: 'Psyche', short: 'Psyche', launched: 'October 13, 2023', wiki: 'Psyche (spacecraft)', keys: ['Psyche'],
      text: 'On its way to 16 Psyche, an asteroid that may be the exposed metal core of a baby planet. It arrives in 2029.',
      fact: 'It flies on electric "Hall thrusters" that glow blue and push about as hard as the weight of a few coins in your hand.' },
  };
  // comets, asteroids and interstellar visitors
  const ROCKS = {
    oumuamua: { cat: 'interstellar', name: 'ʻOumuamua', short: 'ʻOumuamua', launched: '', found: 'Discovered October 19, 2017', wiki: 'ʻOumuamua', keys: ['Oumuamua', 'ʻOumuamua', '1I', 'interstellar'],
      text: 'The first object ever seen passing through our solar system from another star. It was long and thin (or maybe flat, like a pancake), tumbling end over end, and it sped up slightly on its way out. Nobody has seen anything quite like it since.',
      fact: 'Its name is Hawaiian for "a messenger from afar arriving first." It was found by a telescope on Haleakalā in Maui.' },
    borisov: { cat: 'interstellar', name: '2I/Borisov', short: 'Borisov', found: 'Discovered August 30, 2019', wiki: '2I/Borisov', keys: ['Borisov', '2I', 'interstellar comet'],
      text: 'The second interstellar visitor, and the first comet from another star. It was found by Gennadiy Borisov, an amateur astronomer in Crimea, with a telescope he built himself.',
      fact: 'Its gas was unusually rich in carbon monoxide, a clue that it formed in a very cold place around a different star.' },
    atlas3i: { cat: 'interstellar', name: '3I/ATLAS', short: '3I/ATLAS', found: 'Discovered July 1, 2025', wiki: '3I/ATLAS', keys: ['3I', 'ATLAS', '3I/ATLAS', 'interstellar comet'],
      text: 'The third known interstellar object, a comet spotted by the ATLAS survey telescope in Chile. It swung past the Sun in late October 2025 and is now heading back out of the solar system forever.',
      fact: 'It\'s the fastest interstellar visitor yet, and it may be older than our solar system itself.' },
    halley: { cat: 'comet', name: 'Halley\'s Comet', short: 'Halley', found: 'Recorded since at least 240 BCE', wiki: 'Halley\'s Comet', keys: ['Halley', 'Halley\'s Comet', '1P'],
      text: 'The most famous comet, returning about every 76 years. It was farthest from the Sun in late 2023 and is now falling back toward us. Next time it lights up our sky: 2061.',
      fact: 'Mark Twain was born when Halley\'s Comet appeared in 1835, said he\'d "go out with it," and died the day after its return in 1910.' },
    apophis: { cat: 'neo', name: '99942 Apophis', short: 'Apophis', found: 'Discovered June 19, 2004', wiki: '99942 Apophis', keys: ['Apophis', '99942'],
      text: 'An asteroid about 340 metres across. On April 13, 2029 it will pass just 32,000 km above Earth, closer than the satellites that bring us TV, and bright enough to see without a telescope from Europe and Africa. Don\'t worry: it will miss.',
      fact: 'A spacecraft (NASA\'s OSIRIS-APEX) is on its way to meet it right after the flyby, to see how Earth\'s gravity shakes it up.' },
    bennu: { cat: 'neo', name: '101955 Bennu', short: 'Bennu', found: 'Discovered September 11, 1999', wiki: '101955 Bennu', keys: ['Bennu', '101955'],
      text: 'A rubble-pile asteroid about 500 metres across. NASA\'s OSIRIS-REx spacecraft scooped up a sample and dropped it off in the Utah desert on September 24, 2023, and it turned out to contain ingredients for life, like amino acids.',
      fact: 'When the spacecraft touched it, the surface acted like a ball pit: it sank right in.' },
    yr4: { cat: 'neo', name: '2024 YR4', short: '2024 YR4', found: 'Discovered December 27, 2024', wiki: '2024 YR4', keys: ['2024 YR4', 'YR4'],
      text: 'An asteroid about 60 metres across that briefly looked like it had a few-percent chance of hitting Earth in 2032, the highest odds ever recorded for an object that size. Better measurements ruled that out. It might still hit the Moon in December 2032 (a small chance).',
      fact: 'The James Webb Space Telescope was used to measure its size, a first for a potentially hazardous asteroid.' },
    ceres: { cat: 'asteroid', name: 'Ceres', short: 'Ceres', found: 'Discovered January 1, 1801', wiki: 'Ceres (dwarf planet)', keys: ['Ceres', 'dwarf planet'],
      text: 'The biggest object in the asteroid belt, and a dwarf planet. NASA\'s Dawn spacecraft orbited it from 2015 to 2018 and found bright salty patches left behind by water from inside.',
      fact: 'It was called a planet for about 50 years after it was found, just like Pluto later.' },
    vesta: { cat: 'asteroid', name: 'Vesta', short: 'Vesta', found: 'Discovered March 29, 1807', wiki: '4 Vesta', keys: ['Vesta', '4 Vesta'],
      text: 'The brightest asteroid, sometimes just visible to the naked eye from a dark site. Dawn orbited it in 2011–2012 and found a giant crater at its south pole with a mountain twice as tall as Everest.',
      fact: 'Some meteorites found on Earth were blasted off Vesta by that giant impact.' },
  };
  Object.entries(ROCKS).forEach(([id, r]) => { INFO[id] = { ...r, launched: r.found }; });
  const probes = Object.entries(INFO).map(([id, inf]) => ({ kind: 'probe', cat: inf.cat || 'craft', id, ...inf, enu: [0, 0, -1], data: null, distAu: null, speedKms: null }));
  const CAT = { craft: 'Spacecraft', interstellar: 'Interstellar visitor', comet: 'Comet', neo: 'Near-Earth asteroid', asteroid: 'Asteroid / dwarf planet' };
  probes.forEach(p => SG.addSearch(p, [p.name, ...p.keys], CAT[p.cat], 0));

  // ---------- data ----------
  let status = 'loading';
  async function load() {
    let j = null;
    try { const c = JSON.parse(localStorage.getItem('stargaze-probes') || 'null'); if (c && c.j && c.j.complete && Date.now() - c.t < 20 * 3600000) j = c.j; } catch (e) {}
    if (!j) {
      try { const r = await fetch('/api/probes?v=2'); if (r.ok) { j = await r.json(); if (j.complete) try { localStorage.setItem('stargaze-probes', JSON.stringify({ t: Date.now(), j })); } catch (e) {} } } catch (e) {}
      if (!j) { try { const c = JSON.parse(localStorage.getItem('stargaze-probes') || 'null'); if (c) j = c.j; } catch (e) {} }
    }
    if (!j || !j.probes) { status = 'offline'; return; }
    for (const d of j.probes) { const p = probes.find(x => x.id === d.id); if (p) p.data = d; }
    status = 'ok'; SG.updateSky();
  }
  function vecAt(d, jd) {
    const i = (jd - d.jd0) / d.step, n = d.xyz.length;
    if (n < 2) return null;
    if (i < -3 || i > n + 30 && d.step < 3) return null; // too far outside the sampled window for fast movers
    const k = Math.max(0, Math.min(n - 2, Math.floor(i))), f = i - k, a = d.xyz[k], b = d.xyz[k + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  SG.onSky.push((toEnu, time, obs, date) => {
    const jd = date.getTime() / 86400000 + 2440587.5;
    const e = A.HelioVector(A.Body.Earth, time);
    for (const p of probes) {
      if (!p.data) { p.enu = [0, 0, -1]; continue; }
      const v = vecAt(p.data, jd); if (!v) { p.data = null; continue; }
      const g = p.data.center === 'earth' ? v : [v[0] - e.x, v[1] - e.y, v[2] - e.z];
      const r = Math.hypot(g[0], g[1], g[2]);
      p.distAu = r; p.helioAu = p.data.center === 'sun' ? Math.hypot(v[0], v[1], v[2]) : null;
      const v2 = vecAt(p.data, jd + 1);
      if (v2) p.speedKms = Math.hypot(v2[0] - v[0], v2[1] - v[1], v2[2] - v[2]) * AU_KM / 86400;
      p.eqj = [g[0] / r, g[1] / r, g[2] / r];
      toEnu(p.eqj, p.enu = [0, 0, 0]);
    }
  });

  // ---------- drawing ----------
  SG.drawFront.push((ctx) => {
    if (state.layers.probes === false) return;
    ctx.save(); ctx.font = '600 12px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const p of probes) {
      if (!p.data || !p.eqj) continue;
      const pt = SG.project(p.enu); if (!SG.onScreen(pt)) continue;
      const [x, y] = pt; ctx.globalAlpha = p.enu[2] < 0 ? 0.55 : 1;
      if (p.cat === 'craft') {
        // little spacecraft: dish + body + antenna
        ctx.strokeStyle = '#d4c4ff'; ctx.fillStyle = '#d4c4ff'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, y - 2, 5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
        ctx.beginPath(); ctx.rect(x - 2, y + 1, 4, 4); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x, y - 9); ctx.moveTo(x + 2, y + 3); ctx.lineTo(x + 9, y + 6); ctx.stroke();
        ctx.fillStyle = '#e2d8ff';
      } else if (p.cat === 'interstellar' || p.cat === 'comet') {
        // comet: head + tail pointing away from the Sun-ish (just a stylised tail)
        const col = p.cat === 'interstellar' ? '#9ff3e6' : '#bfe3ff';
        const g = ctx.createLinearGradient(x, y, x - 16, y + 10); g.addColorStop(0, col); g.addColorStop(1, 'rgba(160,230,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 16, y + 10); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
        ctx.fillStyle = col;
      } else {
        // asteroid: lumpy rock
        ctx.fillStyle = p.cat === 'neo' ? '#ffc59a' : '#d9cbb8'; ctx.beginPath();
        for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, r = 4 + (k % 2 ? 1.2 : -0.6); ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
        ctx.closePath(); ctx.fill();
      }
      ctx.fillText(p.short, x + 12, y - 2);
      SG.addVisible(p, x, y, 1);
    }
    ctx.restore();
  });

  // ---------- card ----------
  const fmtNum = (n) => n >= 1e9 ? (n / 1e9).toFixed(1) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' million' : Math.round(n).toLocaleString();
  function lightTime(au) {
    const s = au * AU_KM / C_KMS;
    if (s < 120) return `${s.toFixed(1)} seconds`;
    if (s < 3600) return `${Math.round(s / 60)} minutes`;
    const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
    return `${h} hour${h === 1 ? '' : 's'} ${m} min`;
  }
  SG.cards.probe = (p) => {
    const { az, alt } = SG.enuToAzAlt(p.enu);
    const isCraft = p.cat === 'craft';
    const facts = p.distAu ? [
      `<span>${fmtNum(p.distAu * AU_KM)} km away</span>`,
      p.distAu > 0.5 ? `<span>${p.distAu.toFixed(p.distAu > 10 ? 1 : 2)} AU</span>` : '',
      p.speedKms ? `<span>${p.speedKms.toFixed(1)} km/s</span>` : '',
      `<span>${SG.compass(az)} · ${alt >= 0 ? Math.round(alt) + '° up' : 'below horizon'}</span>`,
      `<span>${isCraft ? 'launched ' + esc(p.launched) : esc(p.found)}</span>`,
    ].join('') : `<span>${isCraft ? 'launched ' + esc(p.launched) : esc(p.found)}</span>`;
    return {
      html: `<h2>${esc(p.name)}</h2><div class="sub">${esc(CAT[p.cat])}${p.distAu ? ` · in ${esc(SG.conName[A.Constellation(Math.atan2(p.eqj[1], p.eqj[0]) / Math.PI * 12 + (p.eqj[1] < 0 ? 24 : 0), Math.asin(p.eqj[2]) * 180 / Math.PI).symbol] || 'the sky')}` : ''}</div>
        <div class="facts">${facts}</div>
        <p>${esc(p.text)}</p>
        ${p.distAu ? (isCraft ? `<p class="light">A radio signal takes ${lightTime(p.distAu)} to reach it. It's far too faint to see, but this is exactly where it is.</p>` : `<p class="light">Light from it takes ${lightTime(p.distAu)} to reach you.${p.helioAu ? ` It's ${p.helioAu.toFixed(p.helioAu > 10 ? 0 : 2)} AU from the Sun.` : ''} ${p.cat === 'asteroid' ? 'Try binoculars from a dark site.' : 'Far too faint to see without a big telescope, but this is exactly where it is.'}</p>`) : '<p class="muted">Live position unavailable right now (offline?).</p>'}
        <p class="light">✦ ${esc(p.fact)}</p>
        <div class="wiki" data-wiki><span class="muted">Loading from Wikipedia…</span></div>
        <div class="cardActions">${p.distAu ? '<button class="pill" data-pt>◎ Point me there</button>' : ''}<button class="pill" data-share>↗ Share</button></div>`,
      bind: (el) => {
        const pt = el.querySelector('[data-pt]'); if (pt) pt.onclick = () => SG.setTarget(p);
        el.querySelector('[data-share]').onclick = () => SG.shareObj(p);
        SG.wikiSummary([p.wiki]).then(w => {
          const box = el.querySelector('[data-wiki]'); if (!box) return;
          if (!w) { box.innerHTML = `<a href="https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(p.wiki)}" target="_blank" rel="noopener">Look it up on Wikipedia →</a>`; return; }
          const t = w.extract.length > 500 ? w.extract.slice(0, 500).replace(/\s+\S*$/, '') + '…' : w.extract;
          box.innerHTML = (w.thumb ? `<img src="${esc(w.thumb)}" alt="" onerror="this.remove()">` : '') + `<p>${esc(t)}</p><a href="${esc(w.url || '#')}" target="_blank" rel="noopener">Read more on Wikipedia →</a><div class="src">From Wikipedia, CC BY-SA</div>`;
        });
      }
    };
  };

  // ---------- Explore list ----------
  const ix = SG.explore.findIndex(s => s.title === 'Space stations');
  const section = (title, intro, filter, groupLabels) => ({ title, render: (el) => {
    if (status === 'loading') { el.innerHTML = '<p class="muted">Loading positions from NASA JPL…</p>'; setTimeout(() => SG.renderExplore(), 1500); return; }
    if (status !== 'ok') { el.innerHTML = '<p class="muted">Couldn\'t load positions (offline?).</p>'; return; }
    const list = probes.filter(p => p.distAu && filter(p)).sort((a, b) => (groupLabels ? Object.keys(groupLabels).indexOf(a.cat) - Object.keys(groupLabels).indexOf(b.cat) : 0) || b.distAu - a.distAu);
    if (!list.length) { el.innerHTML = '<p class="muted">No positions available right now.</p>'; return; }
    el.innerHTML = `<p class="muted" style="margin:0 0 6px">${intro}</p><ul class="xlist">${list.map((p, i) => {
      const alt = SG.enuToAzAlt(p.enu).alt;
      return `<li data-i="${i}"><div class="l"><b>${esc(p.name)}</b><br><span class="muted">${groupLabels ? esc(groupLabels[p.cat]) + ' · ' : ''}${p.distAu > 2 ? p.distAu.toFixed(0) + ' AU' : fmtNum(p.distAu * AU_KM) + ' km'}${p.cat === 'craft' ? ' · signal ' + lightTime(p.distAu) : ''}</span></div><span class="r">${alt > 0 ? Math.round(alt) + '° up' : 'below horizon'}</span></li>`;
    }).join('')}</ul>`;
    el.querySelectorAll('li').forEach(li => li.onclick = () => { const p = list[+li.dataset.i]; SG.closePanels(); SG.setTarget(p); SG.openCard(p); });
  } });
  SG.explore.splice(ix >= 0 ? ix + 1 : SG.explore.length, 0,
    section('Deep-space probes', 'Real positions from NASA JPL. Way too faint to see, but this is exactly where to point.', p => p.cat === 'craft'),
    section('Comets, asteroids & interstellar visitors', 'Visitors from other stars, rocks that pass close to Earth, and old friends of the solar system. Positions from NASA JPL.', p => p.cat !== 'craft', { interstellar: 'Interstellar', neo: 'Near-Earth', comet: 'Comet', asteroid: 'Asteroid belt' }));

  SG.probes = probes;

  // =====================================================================
  // SCI-FI IN THE REAL SKY (data in scifi.js)
  // =====================================================================
  const SCIFI = window.SKY_SCIFI || [];
  const scifiPoints = {};
  function sfTarget(t) {
    if (t.probe) return probes.find(p => p.id === t.probe && p.distAu) || null;
    if (t.planet) return SG.planets.find(p => p.name === t.planet);
    if (t.star) return SG.stars.find(x => x.name === t.star);
    if (t.dso) return SG.dsos.find(d => d.id === t.dso || d.name === t.dso);
    if (t.radec) {
      const [ra, dec] = t.radec;
      const st = SG.stars.find(x => Math.abs(x.ra - ra) < 0.02 && Math.abs(x.dec - dec) < 0.02);
      if (st) return st;
      const key = t.label;
      if (!scifiPoints[key]) { scifiPoints[key] = { kind: 'point', name: t.label, eqj: SG.radecToEqj(ra, dec), enu: [0, 0, 0] }; SG.updateSky(); }
      return scifiPoints[key];
    }
    return null;
  }
  SG.sfTarget = sfTarget;
  SG.onSky.push((toEnu) => { for (const k in scifiPoints) toEnu(scifiPoints[k].eqj, scifiPoints[k].enu); });
  // never-rises / always-up note for a star at this latitude
  function visNote(o) {
    if (!o || o.kind === 'planet' || o.kind === 'probe' || o.dec === undefined && !o.eqj) return '';
    const dec = o.dec !== undefined ? o.dec : Math.asin(o.eqj[2]) * 180 / Math.PI;
    const maxAlt = 90 - Math.abs(state.lat - dec);
    if (maxAlt < 0) return `From where you are (${Math.abs(state.lat).toFixed(0)}° ${state.lat >= 0 ? 'N' : 'S'}) it never rises. You'd need to travel ${state.lat >= 0 ? 'south' : 'north'} to see it.`;
    if (90 - Math.abs(state.lat + dec) < 0 && Math.sign(dec) === Math.sign(state.lat)) return 'From where you are it never sets.';
    return `From here it climbs as high as ${Math.round(maxAlt)}° above the horizon.`;
  }
  SCIFI.forEach(sf => { sf.kind = 'scifi'; sf.name = sf.title;
    // its position in the sky is its first target's (so search shows whether it's up)
    Object.defineProperty(sf, 'enu', { get() { const o = sfTarget(sf.targets[0]); return o ? o.enu : [0, 0, -1]; } });
    SG.addSearch(sf, [sf.title, sf.world, ...(sf.world.match(/^[A-Z][\w'-]+/) || [])], 'Sci-fi', 1); });
  SG.cards.scifi = (sf) => {
    const tgs = sf.targets.map(t => ({ t, o: sfTarget(t) }));
    const first = tgs.find(x => x.o) || {};
    const note = first.o ? visNote(first.o) : '';
    const now = first.o ? SG.altOf(first.o) : null;
    return {
      html: `<div class="sub" style="margin-bottom:4px">Sci-fi in the real sky · ${esc(sf.medium)}, ${sf.year}</div><h2>${esc(sf.title)}</h2>
        <div class="facts"><span>${esc(sf.world)}</span>${now !== null ? `<span>${now > 0 ? Math.round(now) + '° up now' : 'below the horizon now'}</span>` : ''}</div>
        <p>${esc(sf.text)}</p>
        <p class="light">✦ Real science: ${esc(sf.real)}</p>
        ${note ? `<p class="muted">${esc(note)}</p>` : ''}
        <div class="cardActions">${tgs.filter(x => x.o).map((x, i) => `<button class="pill" data-t="${i}">◎ ${esc(x.t.label)}</button>`).join('')}<button class="pill" data-share>↗ Share</button></div>`,
      bind: (el) => {
        const found = tgs.filter(x => x.o);
        el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { SG.setTarget(found[+b.dataset.t].o); SG.closeCard(); });
        el.querySelector('[data-share]').onclick = () => {
          const url = `${location.origin}${location.pathname}?scifi=${encodeURIComponent(sf.id)}`;
          if (navigator.share) navigator.share({ title: 'Stargaze ✦', text: `${sf.title}: ${sf.world}`, url }).catch(() => {});
          else navigator.clipboard.writeText(url).then(() => SG.toast('Link copied ✦'), () => prompt('Copy this link:', url));
        };
      }
    };
  };
  SG.cardTargets.push((o) => o.kind === 'scifi' ? (o.targets.map(sfTarget).find(Boolean) || null) : null);
  const ix2 = SG.explore.findIndex(s => s.title === 'Mysteries of the Universe');
  SG.explore.splice(ix2 >= 0 ? ix2 + 1 : SG.explore.length, 0, { title: 'Sci-fi in the real sky', render: (el) => {
    el.innerHTML = `<p class="muted" style="margin:0 0 6px">Famous stories set at real stars and planets. Point at where they happen!</p><ul class="xlist">${SCIFI.map((sf, i) => {
      const o = sfTarget(sf.targets[0]), alt = o ? SG.altOf(o) : null;
      return `<li data-i="${i}"><div class="l"><b>${esc(sf.title)}</b> <span class="muted">(${sf.year})</span><br><span class="muted">${esc(sf.world)}</span></div><span class="r">${alt === null ? '' : alt > 0 ? Math.round(alt) + '° up' : 'below horizon'}</span></li>`;
    }).join('')}</ul>`;
    el.querySelectorAll('li').forEach(li => li.onclick = () => { SG.closePanels(); SG.openCard(SCIFI[+li.dataset.i]); });
  } });
  // ?scifi=dune links
  { const q = new URLSearchParams(location.search).get('scifi'); const sf = q && SCIFI.find(x => x.id === q); if (sf) setTimeout(() => SG.openCard(sf), 300); }

  load();
})();

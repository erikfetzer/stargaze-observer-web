/* Stargaze — beyond the Sun:
 *  - Stars with planets (NASA Exoplanet Archive): rings on naked-eye stars known to have planets, plus small,
 *    temperate "maybe habitable" worlds (layer "Stars with planets")
 *  - Messages we've sent to the stars: where they're headed and how far they've got (layer "Messages to the stars")
 *  - Stars that change: Algol's eclipses and Delta Cephei's pulsing, with their brightness changing in the sky
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { A, state, esc } = SG;
  const DEG = Math.PI / 180, PC_LY = 3.26156;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Math.round(n).toLocaleString();
  function insertAfter(title, sec) { const i = SG.explore.findIndex(s => s.title === title); SG.explore.splice(i >= 0 ? i + 1 : SG.explore.length, 0, sec); }
  const rerender = () => { if ($('explorePanel') && $('explorePanel').classList.contains('open')) SG.renderExplore(); };
  const toEnuList = [];
  SG.onSky.push((toEnu) => { for (const o of toEnuList) toEnu(o.eqj, o.enu); });
  const point = (o) => { o.eqj = SG.radecToEqj(o.ra, o.dec); o.enu = [0, 0, 0]; toEnuList.push(o); return o; };

  // =====================================================================
  // STARS WITH PLANETS
  // =====================================================================
  let hosts = null, exoStatus = 'idle';
  function loadExo() {
    if (exoStatus !== 'idle') return; exoStatus = 'loading';
    const key = 'stargaze-exo';
    const use = (d) => {
      const by = {};
      for (const p of d.planets) {
        const h = by[p.hostname] || (by[p.hostname] = { kind: 'exohost', name: p.hostname, ra: p.ra, dec: p.dec, vmag: p.sy_vmag, dist: p.sy_dist, planets: [] });
        h.planets.push(p);
      }
      hosts = Object.values(by).map(h => {
        point(h);
        h.temperate = h.planets.filter(isTemperate);
        // match a named star in our catalog, so the card and the sky line up
        const st = SG.stars.find(s => Math.abs(s.ra - h.ra) < 0.05 && Math.abs(s.dec - h.dec) < 0.05);
        if (st) { h.star = st; h.common = st.name || ''; }
        return h;
      });
      hosts.forEach(h => SG.addSearch(h, [h.name, h.common].filter(Boolean), 'Star with planets', 2));
      exoStatus = 'ok'; SG.updateSky(); rerender();
    };
    try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.t < 14 * 86400000) { use(c.d); return; } } catch (e) {}
    SG.liveFeed('exo', 86400000).then(d => { try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch (e) {} use(d); }, () => { exoStatus = 'error'; rerender(); });
  }
  SG.exoHostOf = (st) => hosts ? hosts.find(h => h.star === st) || null : null;
  const isTemperate = (p) => p.pl_eqt >= 175 && p.pl_eqt <= 320 && p.pl_rade > 0 && p.pl_rade < 2.5;
  setTimeout(loadExo, 6000);
  const prevLayer = SG.onLayer;
  SG.onLayer = (k, on) => { if (prevLayer) prevLayer(k, on); if (k === 'exo' && on) loadExo(); };

  function planetLine(p) {
    const bits = [];
    if (p.pl_rade) bits.push(p.pl_rade < 1.6 ? `${p.pl_rade.toFixed(1)}× Earth's size (rocky?)` : p.pl_rade < 4 ? `${p.pl_rade.toFixed(1)}× Earth's size` : p.pl_rade < 8 ? `${p.pl_rade.toFixed(1)}× Earth: a Neptune-like world` : `${(p.pl_rade / 11.2).toFixed(1)}× Jupiter's size`);
    else if (p.pl_bmasse) bits.push(p.pl_bmasse > 50 ? `${(p.pl_bmasse / 317.8).toFixed(1)}× Jupiter's mass` : `${p.pl_bmasse.toFixed(1)}× Earth's mass`);
    if (p.pl_orbper) bits.push(p.pl_orbper < 2 ? `a year lasts ${(p.pl_orbper * 24).toFixed(0)} hours` : p.pl_orbper < 800 ? `a year lasts ${fmt(p.pl_orbper)} days` : `a year lasts ${(p.pl_orbper / 365.25).toFixed(1)} Earth years`);
    if (p.pl_eqt) bits.push(isTemperate(p) ? `<b style="color:#7fe0a0">${Math.round(p.pl_eqt - 273)}°C: maybe just right for water</b>` : `about ${fmt(p.pl_eqt - 273)}°C`);
    return bits.join(' · ');
  }
  SG.cards.exohost = (h) => {
    const ly = h.dist ? h.dist * PC_LY : null;
    return {
      html: `<h2>${esc(h.common || h.name)}</h2><div class="sub">${h.common && h.common !== h.name ? esc(h.name) + ' · ' : ''}${h.planets.length} known planet${h.planets.length > 1 ? 's' : ''}${ly ? ` · ${ly < 100 ? ly.toFixed(1) : fmt(ly)} light-years away` : ''}${h.vmag ? ` · ${h.vmag < 6.5 ? 'visible to the naked eye' : h.vmag < 10 ? 'needs binoculars' : 'needs a telescope'}` : ''}</div>
      <ul class="plist">${h.planets.sort((a, b) => (a.pl_orbper || 0) - (b.pl_orbper || 0)).map(p => `<li><b>${esc(p.pl_name)}</b><br><span class="muted">${planetLine(p)}${p.disc_year ? ` · found ${p.disc_year}${p.discoverymethod ? ' (' + esc(p.discoverymethod.toLowerCase()) + ')' : ''}` : ''}</span></li>`).join('')}</ul>
      <p class="muted">${ly ? `The light you see left this star ${ly < 100 ? ly.toFixed(0) : fmt(ly)} years ago. ` : ''}Almost no exoplanet has ever been photographed directly: they're found by the tiny dip in starlight when one crosses its star, or the star's wobble as a planet tugs on it.</p>
      <div class="cardActions"><button class="pill" data-pt>◎ Point me there</button><a class="pill" href="https://exoplanetarchive.ipac.caltech.edu/overview/${encodeURIComponent(h.name)}" target="_blank" rel="noopener">NASA page</a></div>`,
      bind: (el) => { el.querySelector('[data-pt]').onclick = () => SG.setTarget(h); }
    };
  };
  // on a regular star's card: does it have planets?
  SG.cardExtras.push((o) => {
    if (o.kind !== 'star' || !hosts) return null;
    const h = hosts.find(x => x.star === o); if (!h) return null;
    return { block: true, html: `<p class="live">🪐 <b>This star has ${h.planets.length} known planet${h.planets.length > 1 ? 's' : ''}.</b> <a href="#" data-exo>See ${h.planets.length > 1 ? 'them' : 'it'} →</a></p>`, bind: (el) => { const a = el.querySelector('[data-exo]'); if (a) a.onclick = (e) => { e.preventDefault(); SG.openCard(h); }; } };
  });
  SG.drawFront.push((ctx) => {
    if (!state.layers.exo || !hosts) return;
    ctx.save(); ctx.lineWidth = 1.2; ctx.font = '10px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const h of hosts) {
      const bright = h.vmag != null && h.vmag < 6.5;
      if (!bright && !h.temperate.length) continue;
      if (!bright && state.fov > 60) continue;
      const p = SG.project(h.enu); if (!SG.onScreen(p)) continue;
      ctx.strokeStyle = h.temperate.length ? 'rgba(127, 224, 160, 0.85)' : 'rgba(180, 160, 255, 0.7)';
      ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, 7); ctx.stroke();
      // little orbiting planet
      const a = performance.now() / 1500 + h.ra; ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(p[0] + Math.cos(a) * 7, p[1] + Math.sin(a) * 7, 1.8, 0, 7); ctx.fill();
      if (state.fov < 40 || h.temperate.length) { ctx.fillStyle = 'rgba(200, 190, 255, 0.8)'; ctx.fillText(`${h.planets.length}🪐`, p[0] + 10, p[1] + 8); }
      SG.addVisible(h, p[0], p[1], 2);
    }
    ctx.restore();
  });
  insertAfter('Deep sky up tonight', { title: 'Worlds around other stars', render: (el) => {
    if (exoStatus === 'idle') loadExo();
    if (exoStatus === 'loading' || exoStatus === 'idle') { el.innerHTML = '<p class="muted">Loading planets from NASA\'s Exoplanet Archive…</p>'; return; }
    if (exoStatus !== 'ok') { el.innerHTML = '<p class="muted">Couldn\'t load the planet list right now.</p>'; return; }
    const bright = hosts.filter(h => h.vmag != null && h.vmag < 6.5).sort((a, b) => a.vmag - b.vmag).slice(0, 12);
    const temp = hosts.filter(h => h.temperate.length).sort((a, b) => (a.dist || 999) - (b.dist || 999)).slice(0, 12);
    const row = (h, i, g) => { const alt = SG.enuToAzAlt(h.enu).alt; return `<li data-g="${g}" data-i="${i}"><div class="l"><b>${esc(h.common || h.name)}</b><br><span class="muted">${h.planets.length} planet${h.planets.length > 1 ? 's' : ''}${h.dist ? ' · ' + (h.dist * PC_LY < 100 ? (h.dist * PC_LY).toFixed(1) : fmt(h.dist * PC_LY)) + ' ly' : ''}${g === 't' ? ' · ' + esc(h.temperate.map(p => p.pl_name.replace(h.name, '').trim() || p.pl_name).join(', ')) : ''}</span></div><span class="r">${alt > 0 ? Math.round(alt) + '° up' : 'below horizon'}</span></li>`; };
    el.innerHTML = `<p class="muted" style="margin:0 0 6px">More than 6,000 planets have been found around other stars. Turn on <b>Stars with planets</b> in Layers to see them marked in the sky.</p>
      <h4>Stars you can see that have planets</h4><ul class="xlist">${bright.map((h, i) => row(h, i, 'b')).join('')}</ul>
      <h4>Maybe habitable: small worlds, not too hot or cold</h4><ul class="xlist">${temp.map((h, i) => row(h, i, 't')).join('')}</ul>
      <p class="muted" style="font-size:11px">Data: NASA Exoplanet Archive. "Maybe habitable" just means the right size and temperature for liquid water; nobody knows yet if any have air, oceans or life.</p>`;
    el.querySelectorAll('li').forEach(li => li.onclick = () => { const h = (li.dataset.g === 'b' ? bright : temp)[+li.dataset.i]; SG.closePanels(); SG.setTarget(h); SG.openCard(h); });
  } });

  // =====================================================================
  // MESSAGES TO THE STARS
  // =====================================================================
  const MSGS = [
    { id: 'arecibo', name: 'The Arecibo message', sent: '1974-11-16', ra: 250.42, dec: 36.46, ly: 22200, target: 'the star cluster M13 in Hercules',
      what: 'A 3-minute radio burst from the giant Arecibo dish in Puerto Rico: 1,679 on-off pulses that make a little picture of numbers, DNA, a stick figure of a person, our solar system and the telescope itself. Written by Frank Drake and Carl Sagan.' },
    { id: 'cosmiccall', name: 'Cosmic Call', sent: '1999-05-24', ra: 295.45, dec: 50.52, ly: 69, target: '16 Cygni, a Sun-like star with a planet',
      what: 'Sent from a radio telescope in Ukraine: a "dictionary" of math and science symbols, plus messages from thousands of people.' },
    { id: 'tam', name: 'Teen Age Message', sent: '2001-08-29', ra: 164.87, dec: 40.43, ly: 46, target: '47 Ursae Majoris, a star with planets',
      what: 'Chosen by teenagers in Russia: a theremin concert (an instrument you play without touching), plus pictures and words.' },
    { id: 'beatles', name: '"Across the Universe" by the Beatles', sent: '2008-02-04', ra: 37.95, dec: 89.26, ly: 433, target: 'Polaris, the North Star',
      what: 'NASA beamed the Beatles song from its Madrid dish to celebrate the song\'s 40th birthday and NASA\'s 50th.' },
    { id: 'doritos', name: 'A Doritos commercial', sent: '2008-06-12', ra: 164.87, dec: 40.43, ly: 46, target: '47 Ursae Majoris',
      what: 'Really. A 30-second chip ad, sent from a radar in Svalbard, Norway, toward a star with planets. Aliens may meet snack food first.' },
    { id: 'amfe', name: 'A Message From Earth', sent: '2008-10-09', ra: 229.86, dec: -7.72, ly: 20.4, target: 'Gliese 581, a red dwarf with planets',
      what: '501 messages, drawings and photos chosen by the public through the social network Bebo, sent from Ukraine.' },
    { id: 'hfe', name: 'Hello from Earth', sent: '2009-08-28', ra: 229.86, dec: -7.72, ly: 20.4, target: 'Gliese 581',
      what: 'Australia\'s message: 25,880 text messages from the public, sent from the Canberra Deep Space dish.' },
    { id: 'lonesignal', name: 'Lone Signal', sent: '2013-06-17', ra: 206.43, dec: 14.89, ly: 17.6, target: 'Gliese 526, a nearby red dwarf',
      what: 'Short messages typed by members of the public, sent from a dish in California.' },
  ].map(m => point({ kind: 'msg', ...m, sentMs: Date.parse(m.sent + 'T12:00:00Z') }));
  // the probes carrying physical messages
  const CARRIERS = [['voyager1', 'Voyager 1: the Golden Record'], ['voyager2', 'Voyager 2: the Golden Record'], ['pioneer10', 'Pioneer 10: the Pioneer plaque'], ['pioneer11', 'Pioneer 11: the Pioneer plaque'], ['newhorizons', 'New Horizons: a few things from home']];
  const traveled = (m) => (SG.now().getTime() - m.sentMs) / (365.25 * 86400000);
  MSGS.forEach(m => SG.addSearch(m, [m.name, m.id], 'Message to the stars', 2));
  SG.cards.msg = (m) => {
    const t = traveled(m), frac = Math.max(0, Math.min(1, t / m.ly)), arrive = new Date(m.sentMs).getUTCFullYear() + m.ly;
    const reply = arrive + m.ly;
    return {
      html: `<h2>📨 ${esc(m.name)}</h2><div class="sub">Sent ${new Date(m.sentMs).toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' })} toward ${esc(m.target)}</div>
      <p>${esc(m.what)}</p>
      <div class="msgbar"><i style="width:${(frac * 100).toFixed(frac < 0.01 ? 3 : 1)}%"></i></div>
      <p>${t > 0 ? `Traveling at the speed of light, it has gone <b>${t.toFixed(1)} light-years</b> of the ${fmt(m.ly)}.` : 'Not sent yet on the date you picked.'} ${arrive > new Date().getFullYear() ? `It arrives around <b>${arrive.toLocaleString()}</b>, and the very soonest a reply could get back is ${reply.toLocaleString()}.` : `It already arrived, around ${arrive}. Any reply would get here around ${reply}.`}</p>
      <div class="cardActions"><button class="pill" data-pt>◎ Point where it's going</button></div>`,
      bind: (el) => { el.querySelector('[data-pt]').onclick = () => SG.setTarget(m); }
    };
  };
  SG.drawFront.push((ctx) => {
    if (!state.layers.msgs) return;
    ctx.save(); ctx.font = '11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    const drawn = new Set();
    for (const m of MSGS) {
      const p = SG.project(m.enu); if (!SG.onScreen(p)) continue;
      const k = m.ra + ',' + m.dec, n = [...drawn].filter(x => x === k).length; drawn.add(k);
      ctx.fillStyle = 'rgba(255, 220, 140, 0.9)'; ctx.fillText('📨', p[0] - 7, p[1] + n * 14);
      if (state.fov < 80) { ctx.fillStyle = 'rgba(255, 220, 140, 0.75)'; ctx.fillText(m.name.replace(/^The |^A |^"|"/g, ''), p[0] + 9, p[1] + n * 14); }
      SG.addVisible(m, p[0], p[1] + n * 14, 2);
    }
    ctx.restore();
  });
  insertAfter('Worlds around other stars', { title: 'Messages we\'ve sent to the stars', render: (el) => {
    el.innerHTML = `<p class="muted" style="margin:0 0 6px">Radio messages race outward at the speed of light. Here's where each is headed and how far it's got. Turn on <b>Messages to the stars</b> in Layers to see them in the sky.</p>
      <ul class="xlist">${MSGS.map((m, i) => { const t = traveled(m); return `<li data-i="${i}"><div class="l"><b>${esc(m.name)}</b><br><span class="muted">${new Date(m.sentMs).getUTCFullYear()} · to ${esc(m.target.split(',')[0])}</span></div><span class="r">${t >= m.ly ? 'arrived' : `${Math.min(100, t / m.ly * 100).toFixed(t / m.ly < 0.01 ? 2 : 0)}% there`}<br><span class="muted">arrives ${(new Date(m.sentMs).getUTCFullYear() + m.ly).toLocaleString()}</span></span></li>`; }).join('')}</ul>
      <h4>Messages riding on spacecraft</h4><ul class="xlist">${CARRIERS.map(([id, label], i) => `<li data-c="${i}"><div class="l"><b>${esc(label)}</b></div><span class="r">›</span></li>`).join('')}</ul>
      <p class="muted" style="font-size:11px">The Voyagers each carry a gold-plated record with sounds and pictures of Earth, music, and greetings in 55 languages. It would take Voyager about 40,000 years to come anywhere near another star.</p>`;
    el.querySelectorAll('li[data-i]').forEach(li => li.onclick = () => { const m = MSGS[+li.dataset.i]; SG.closePanels(); SG.setTarget(m); SG.openCard(m); });
    el.querySelectorAll('li[data-c]').forEach(li => li.onclick = () => { const p = SG.probes && SG.probes.find(x => x.id === CARRIERS[+li.dataset.c][0]); if (p) { SG.closePanels(); if (p.distAu) SG.setTarget(p); SG.openCard(p); } });
  } });

  // =====================================================================
  // STARS THAT CHANGE (Algol, Delta Cephei)
  // =====================================================================
  const JD = (ms) => ms / 86400000 + 2440587.5, MS = (jd) => (jd - 2440587.5) * 86400000;
  const VARS = {
    Algol: { epoch: 2445641.5135, period: 2.8673043, kind: 'eclipse', max: 2.1, min: 3.4, half: 0.2, // half-width of the eclipse, days
      text: 'Algol, the "Demon Star," is really two stars orbiting each other. Every 2 days, 20 hours and 49 minutes the dimmer one passes in front of the brighter one, and for about 10 hours Algol fades to a third of its brightness, then recovers. You can watch it happen with no telescope.' },
    'Delta Cephei': { epoch: 2436075.445, period: 5.366341, kind: 'pulse', max: 3.5, min: 4.4,
      text: 'Delta Cephei swells and shrinks like a slow heartbeat, every 5 days 9 hours. Stars like it are called Cepheids, and how fast they pulse tells you how bright they really are, which is how Henrietta Leavitt and Edwin Hubble first measured the distance to other galaxies.' },
  };
  function varMag(v, ms) {
    const ph = ((JD(ms) - v.epoch) / v.period % 1 + 1) % 1;
    if (v.kind === 'eclipse') { const dt = Math.min(ph, 1 - ph) * v.period; return dt > v.half ? v.max : v.max + (v.min - v.max) * Math.pow(Math.cos(dt / v.half * Math.PI / 2), 1.5); }
    // Cepheid: slow fade for ~70% of the cycle, then a quick rise back to the peak
    const f = ph < 0.7 ? ph / 0.7 : 1 - (ph - 0.7) / 0.3;
    return v.max + (v.min - v.max) * f;
  }
  const varStars = {};
  function bindStars() { for (const n in VARS) if (!varStars[n]) { const s = SG.stars.find(x => x.name === n) || (n === 'Delta Cephei' ? SG.stars.find(x => x.desig && /^δ Cep|^del Cep|Del Cep/i.test(x.desig)) : null); if (s) { varStars[n] = s; s.baseMag = s.mag; } } }
  bindStars();
  // brightness changes for real in the sky
  SG.onSky.push(() => { const ms = SG.now().getTime(); for (const n in varStars) varStars[n].mag = varMag(VARS[n], ms); });
  function nextEvents(v, n, kind) { // next minima (eclipse) or maxima (pulse) as ms
    const jd = JD(Date.now()); let k = Math.ceil((jd - v.epoch) / v.period); const out = [];
    for (let i = 0; out.length < n && i < 60; i++, k++) out.push(MS(v.epoch + k * v.period));
    return out;
  }
  function visibleAt(star, ms) {
    const t = A.MakeTime(new Date(ms)), obs = new A.Observer(state.lat, state.lon, 0);
    const eq = A.Equator(A.Body.Sun, t, obs, true, true), sun = A.Horizon(t, obs, eq.ra, eq.dec, 'normal').altitude;
    const st = A.Horizon(t, obs, star.ra / 15, star.dec, 'normal').altitude;
    return { dark: sun < -12, up: st > 15, alt: st };
  }
  SG.cardExtras.push((o) => {
    if (o.kind !== 'star') return null;
    const n = Object.keys(varStars).find(k => varStars[k] === o); if (!n) return null;
    const v = VARS[n], m = varMag(v, SG.now().getTime());
    return { block: true, html: `<p class="live">🌗 <b>A star that changes.</b> ${esc(v.text)} Right now it's about magnitude <b>${m.toFixed(1)}</b> (ranges ${v.max} to ${v.min}).</p>` };
  });
  insertAfter('Messages we\'ve sent to the stars', { title: 'Stars that change', render: (el) => {
    bindStars();
    const alg = VARS.Algol, s = varStars.Algol;
    const mins = s ? nextEvents(alg, 12).map(ms => ({ ms, ...visibleAt(s, ms) })).filter(x => x.dark && x.up).slice(0, 4) : [];
    const dc = VARS['Delta Cephei'], ds = varStars['Delta Cephei'];
    const maxes = ds ? nextEvents(dc, 3) : [];
    const when = (ms) => new Date(ms).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    el.innerHTML = `<p class="muted" style="margin:0 0 6px">Some stars dim and brighten on a schedule. Set the time to one of these and watch them change in the sky.</p>
      <h4>Algol fades: best chances to watch from here</h4>
      ${mins.length ? `<ul class="xlist">${mins.map((x, i) => `<li data-ms="${x.ms}"><div class="l"><b>${when(x.ms)}</b><br><span class="muted">dimmest point; starts fading ~5 hours before</span></div><span class="r">${Math.round(x.alt)}° up</span></li>`).join('')}</ul>` : '<p class="muted">Algol isn\'t well placed at night from here for the next few weeks.</p>'}
      ${ds ? `<h4>Delta Cephei: next brightest moments</h4><ul class="xlist">${maxes.map(ms => `<li data-ms="${ms}" data-s="dc"><div class="l"><b>${when(ms)}</b><br><span class="muted">magnitude 3.5, then fading to 4.4</span></div><span class="r">›</span></li>`).join('')}</ul>` : ''}
      <p class="muted" style="font-size:11px">Times are predictions and can be off by up to an hour. Compare with nearby stars: Algol at its brightest matches Mirfak; at its dimmest, it's fainter than its neighbors.</p>`;
    el.querySelectorAll('li[data-ms]').forEach(li => li.onclick = () => {
      const ms = +li.dataset.ms, st = li.dataset.s === 'dc' ? ds : s;
      SG.closePanels(); state.baseTime = ms; state.timeOffsetMin = 0; SG.updateSky(); if (SG.updateStatus) SG.updateStatus();
      SG.setTarget(st); SG.openCard(st); SG.toast('Time set to the prediction. Tap Time ▸ Now to come back.', 3500);
    });
  } });
})();

/* Stargaze — live feeds (via /api/live):
 *  - NASA Deep Space Network: which giant dishes are talking to which spacecraft, right now
 *  - Northern / southern lights chance from NOAA's Kp forecast (and a glow on the horizon when it's on)
 *  - Upcoming rocket launches (Launch Library 2), with the direction of the pad
 *  - Asteroids passing Earth in the next 60 days (NASA JPL CNEOS)
 *  - Perseverance's latest photo on the Mars card
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { A, state, esc } = SG;
  const DEG = Math.PI / 180, AU_KM = 149597870.7, LD_AU = 0.00256956;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Math.round(n).toLocaleString();

  // ---------- small helpers ----------
  const cache = {};
  async function feed(name, maxAgeMs, extra = '') {
    const k = name + extra, c = cache[k];
    if (c && Date.now() - c.t < maxAgeMs) return c.d;
    if (c && c.p) return c.p;
    const p = fetch(`/api/live?feed=${name}${extra}`).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))).then(d => { cache[k] = { t: Date.now(), d }; return d; })
      .catch(e => { if (cache[k]) cache[k].p = null; if (c && c.d) return c.d; throw e; });
    cache[k] = { ...(c || {}), p };
    return p;
  }
  SG.liveFeed = feed;
  function insertAfter(title, sec) {
    const i = SG.explore.findIndex(s => s.title === title);
    SG.explore.splice(i >= 0 ? i + 1 : SG.explore.length, 0, sec);
  }
  const rerender = () => { if ($('explorePanel') && $('explorePanel').classList.contains('open')) SG.renderExplore(); };
  function loadingSection(el, key, loader) {
    if (cache[key] && cache[key].d) return cache[key].d;
    el.innerHTML = '<p class="muted">Loading…</p>';
    loader().then(rerender, () => { el.innerHTML = '<p class="muted">Couldn\'t load this right now (offline?).</p>'; });
    return null;
  }
  const until = (ms) => {
    const s = (ms - Date.now()) / 1000;
    if (s < 0) return s > -3600 ? 'just now' : 'already happened';
    if (s < 3600) return `in ${Math.round(s / 60)} min`;
    if (s < 86400 * 2) return `in ${Math.round(s / 3600)} h`;
    return `in ${Math.round(s / 86400)} days`;
  };
  const fmtWhen = (ms) => new Date(ms).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  // great-circle distance and bearing from the observer
  function distBearing(lat, lon) {
    const p1 = state.lat * DEG, p2 = lat * DEG, dl = (lon - state.lon) * DEG;
    const c = Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl);
    const dist = Math.acos(Math.max(-1, Math.min(1, c))) * 6371;
    const brg = (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / DEG + 360) % 360;
    return { dist, brg };
  }
  // elevation angle of something `h` km up, `d` km away along the ground
  const elevationOf = (d, h) => { const R = 6371, th = d / R; return Math.atan2((R + h) * Math.cos(th) - R, (R + h) * Math.sin(th)) / DEG; };

  // =====================================================================
  // DEEP SPACE NETWORK
  // =====================================================================
  const DSN_NAMES = {
    VGR1: ['Voyager 1', 'voyager1'], VGR2: ['Voyager 2', 'voyager2'], NHPC: ['New Horizons', 'newhorizons'], JWST: ['James Webb Space Telescope', 'jwst'],
    SPP: ['Parker Solar Probe', 'parker'], EURC: ['Europa Clipper', 'clipper'], ECLP: ['Europa Clipper', 'clipper'], JUICE: ['JUICE', 'juice'], JUCE: ['JUICE', 'juice'],
    LUCY: ['Lucy', 'lucy'], PSYC: ['Psyche', 'psyche'], PSY: ['Psyche', 'psyche'],
    M20: ['Perseverance rover (Mars)'], MSL: ['Curiosity rover (Mars)'], MRO: ['Mars Reconnaissance Orbiter'], MVN: ['MAVEN (Mars)'], ODY: ['Mars Odyssey'], TGO: ['ExoMars Trace Gas Orbiter'], MEX: ['Mars Express'], EMM: ['Hope (Mars)'],
    JNO: ['Juno (Jupiter)'], LRO: ['Lunar Reconnaissance Orbiter'], KPLO: ['Danuri (Moon)'], CAPS: ['CAPSTONE (Moon)'], ART1: ['Artemis'], ORX: ['OSIRIS-APEX'], ORXP: ['OSIRIS-APEX'],
    STA: ['STEREO-A (Sun)'], SOHO: ['SOHO (Sun)'], ACE: ['ACE (solar wind)'], WIND: ['Wind (solar wind)'], DSCO: ['DSCOVR'], BEPI: ['BepiColombo (Mercury)'], SOLO: ['Solar Orbiter'],
    M01O: ['Mars Odyssey'], MMS1: ['MMS (Earth\'s magnetic field)'], MMS2: ['MMS (Earth\'s magnetic field)'], MMS3: ['MMS (Earth\'s magnetic field)'], MMS4: ['MMS (Earth\'s magnetic field)'], GAIA: ['Gaia'], EUCL: ['Euclid telescope'], HYB2: ['Hayabusa2'], CHDR: ['Chandrayaan'], TESS: ['TESS planet hunter'], PCHB: ['Peregrine'], IM2: ['Intuitive Machines'], DART: ['Hera'], HERA: ['Hera'],
  };
  const STATION = { gdscc: 'Goldstone, California', mdscc: 'Madrid, Spain', cdscc: 'Canberra, Australia', Goldstone: 'Goldstone, California', Madrid: 'Madrid, Spain', Canberra: 'Canberra, Australia' };
  const dishSize = (n) => /DSS-?(14|43|63)\b|DSS(14|43|63)$/.test(n) ? '70 m' : '34 m';
  function dsnLinks(d) {
    // one entry per spacecraft being talked to
    const by = {};
    for (const dish of d.dishes) {
      for (const t of dish.targets) {
        const code = t.name.toUpperCase();
        const e = by[code] || (by[code] = { code, name: (DSN_NAMES[code] || [code])[0], probe: (DSN_NAMES[code] || [])[1], dishes: [], range: t.range, rtlt: t.rtlt });
        const down = dish.down.find(s => (s.craft || '').toUpperCase() === code) || dish.down[0];
        const up = dish.up.find(s => (s.craft || '').toUpperCase() === code) || dish.up[0];
        e.dishes.push({ station: STATION[dish.station] || dish.station, dish: dish.name, size: dishSize(dish.name), down, up });
        if (t.range && (!e.range || t.range > 0)) e.range = t.range;
      }
    }
    return Object.values(by).sort((a, b) => (b.range || 0) - (a.range || 0));
  }
  const rate = (bps) => bps >= 1e6 ? (bps / 1e6).toFixed(1) + ' Mb/s' : bps >= 1e3 ? (bps / 1e3).toFixed(1) + ' kb/s' : Math.round(bps) + ' b/s';
  const oneWay = (s) => !s ? '' : s < 120 ? `${s.toFixed(1)} s` : s < 7200 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`;
  function linkLine(e) {
    const d = e.dishes[0];
    const parts = [];
    if (d.down && d.down.type && d.down.type !== 'none') parts.push(`receiving ${d.down.type === 'data' && d.down.rate ? 'data at ' + rate(d.down.rate) : 'its signal'}`);
    if (d.up && d.up.type && d.up.type !== 'none') parts.push('sending commands');
    return `${esc(d.station.split(',')[0])} ${d.size} dish ${parts.length ? '· ' + parts.join(' & ') : '· tracking'}`;
  }
  insertAfter('Deep-space probes', { title: 'Talking to space right now', render: (el) => {
    const d = loadingSection(el, 'dsn', () => feed('dsn', 30000)); if (!d) return;
    const links = dsnLinks(d);
    if (!links.length) { el.innerHTML = '<p class="muted">The dishes are quiet right now. Check back in a few minutes.</p>'; return; }
    el.innerHTML = `<p class="muted" style="margin:0 0 6px">NASA's Deep Space Network: giant dishes in California, Spain and Australia, spaced around the globe so one can always see each spacecraft. Live, updated every few seconds.</p>
      <ul class="xlist">${links.map((e, i) => `<li data-i="${i}"><div class="l"><b>${esc(e.name)}</b><br><span class="muted">${linkLine(e)}</span></div><span class="r">${e.rtlt ? 'signal takes ' + oneWay(e.rtlt / 2) : e.range ? fmt(e.range) + ' km' : ''}</span></li>`).join('')}</ul>`;
    el.querySelectorAll('li').forEach(li => li.onclick = () => {
      const e = links[+li.dataset.i];
      const p = e.probe && SG.probes && SG.probes.find(x => x.id === e.probe && x.distAu);
      if (p) { SG.closePanels(); SG.setTarget(p); SG.openCard(p); }
      else SG.toast(`${e.name}: ${linkLine(e).replace(/&amp;/g, '&')}${e.rtlt ? `. Its signal takes ${oneWay(e.rtlt / 2)} to get here.` : ''}`, 5000);
    });
  } });
  // on a spacecraft's card: is a dish talking to it right now?
  SG.cardExtras.push((o) => {
    if (o.kind !== 'probe' || o.cat !== 'craft') return null;
    const codes = Object.keys(DSN_NAMES).filter(k => DSN_NAMES[k][1] === o.id); if (!codes.length) return null;
    return { block: true, html: '<div class="dsnNow" data-dsn></div>', bind: (el) => {
      const box = el.querySelector('[data-dsn]'); if (!box) return;
      feed('dsn', 30000).then(d => {
        const e = dsnLinks(d).find(x => codes.includes(x.code));
        box.innerHTML = e ? `<p class="live">📡 <b>Talking to Earth right now</b>: ${linkLine(e)}${e.rtlt ? `. Each message takes ${oneWay(e.rtlt / 2)} to arrive.` : '.'}</p>`
          : '<p class="muted">📡 No Deep Space Network dish is talking to it at this moment.</p>';
      }).catch(() => {});
    } };
  });

  // =====================================================================
  // AURORA
  // =====================================================================
  // geomagnetic latitude (simple tilted-dipole model; pole ~80.8°N, 72.8°W)
  function magLat(lat, lon) {
    const pl = 80.8 * DEG, pn = -72.8 * DEG, a = lat * DEG, b = lon * DEG;
    return Math.asin(Math.sin(a) * Math.sin(pl) + Math.cos(a) * Math.cos(pl) * Math.cos(b - pn)) / DEG;
  }
  // rough Kp needed for aurora low on the poleward horizon at this magnetic latitude
  const kpNeeded = (mlat) => Math.max(0, (64.5 - Math.abs(mlat)) / 2.4);
  function auroraOutlook(d) {
    const ml = magLat(state.lat, state.lon), need = kpNeeded(ml), now = Date.now();
    const next = d.kp.filter(r => r.t >= now - 3 * 3600000 && r.t <= now + 24 * 3600000);
    const nowRow = d.kp.filter(r => r.t <= now).pop();
    const maxKp = next.length ? Math.max(...next.map(r => r.kp)) : (nowRow ? nowRow.kp : 0);
    const margin = maxKp - need;
    const level = margin >= 1 ? 3 : margin >= 0 ? 2 : margin >= -1.2 ? 1 : 0;
    return { ml, need, maxKp, nowKp: nowRow ? nowRow.kp : null, level, south: state.lat < 0 };
  }
  let auroraState = null;
  function refreshAurora() { feed('aurora', 15 * 60000).then(d => { auroraState = auroraOutlook(d); }).catch(() => {}); }
  setTimeout(refreshAurora, 4000); setInterval(refreshAurora, 15 * 60000);
  insertAfter('Tonight', { title: state.lat < 0 ? 'Southern lights' : 'Northern lights', render: (el) => {
    const d = loadingSection(el, 'aurora', () => feed('aurora', 15 * 60000)); if (!d) return;
    const o = auroraOutlook(d); auroraState = o;
    const dir = o.south ? 'south' : 'north';
    const words = ['Very unlikely from here tonight.', 'A long shot: point a phone camera low at the ' + dir + 'ern horizon on a dark night, just in case.', 'Possible! Get away from city lights and look low in the ' + dir + '. Phone cameras see it better than eyes.', 'Good chance! Head somewhere dark and look ' + dir + '. It may even be overhead.'];
    const days = []; const now = Date.now();
    for (const r of d.kp) if (r.t > now - 6 * 3600000 && r.t < now + 3 * 86400000) days.push(r);
    const bars = days.map(r => `<i title="${new Date(r.t).toLocaleString([], { weekday: 'short', hour: 'numeric' })}: Kp ${r.kp.toFixed(1)}" style="height:${Math.max(4, r.kp / 9 * 100)}%;background:${r.kp >= o.need ? '#5dffa0' : r.kp >= 5 ? '#9be37a' : 'rgba(255,255,255,0.3)'};${r.t > now ? '' : 'opacity:.55'}"></i>`).join('');
    el.innerHTML = `<div class="aur aur${o.level}"><b>${['😴', '🤞', '✨', '🌌'][o.level]} ${words[o.level]}</b></div>
      <div class="kpbars" aria-label="Geomagnetic activity, next 3 days">${bars}</div>
      <p class="muted">Geomagnetic activity (Kp, 0 to 9) for the next 3 days, from NOAA. ${o.nowKp != null ? `Right now: <b>Kp ${o.nowKp.toFixed(1)}</b>. ` : ''}From your spot it takes about <b>Kp ${Math.ceil(o.need)}</b> for lights on the ${dir}ern horizon. Storms are hard to predict more than a day ahead, so check back.</p>
      <p class="muted">Why: the Sun throws out charged particles; when a burst hits Earth's magnetic field, they rain down near the poles and make the air glow green and red, like a giant neon sign.</p>`;
  } });
  // a soft glow on the poleward horizon when the lights might be out
  SG.drawBack.push((ctx) => {
    const o = auroraState; if (!o || o.level < 2 || !state.layers.milkyway) return;
    if (SG.sunAlt() > -12 || (o.nowKp || 0) < o.need - 0.5) return;
    const { W, H } = SG.size(), az = o.south ? 180 : 0;
    const strength = Math.min(1, 0.35 + ((o.nowKp || 0) - o.need) * 0.25);
    ctx.save();
    for (let k = -50; k <= 50; k += 5) {
      const base = SG.project(SG.azAltToEnu(az + k, 0)), top = SG.project(SG.azAltToEnu(az + k, 12 + 6 * Math.cos(k * 0.08)));
      if (!base || !top) continue;
      const g = ctx.createLinearGradient(base[0], base[1], top[0], top[1]);
      g.addColorStop(0, `rgba(80, 255, 150, ${0.18 * strength})`); g.addColorStop(0.7, `rgba(80, 255, 150, ${0.06 * strength})`); g.addColorStop(1, 'rgba(255, 80, 120, 0)');
      ctx.strokeStyle = g; ctx.lineWidth = Math.max(6, Math.abs(base[0] - (SG.project(SG.azAltToEnu(az + k + 5, 0)) || base)[0]) + 2);
      ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
    }
    ctx.restore();
  });

  // =====================================================================
  // ROCKET LAUNCHES
  // =====================================================================
  const padPoints = {};
  function padTarget(l) {
    if (!isFinite(l.lat) || !isFinite(l.lon)) return null;
    const { dist, brg } = distBearing(l.lat, l.lon);
    const el = elevationOf(dist, Math.min(200, 60 + dist * 0.1)); // roughly where a rocket climbing out of there would appear
    const o = padPoints[l.id] || (padPoints[l.id] = { kind: 'launchpad', launch: l, name: l.place ? l.place.split(',')[0] : l.pad, enu: [0, 0, 0] });
    o.enu = SG.azAltToEnu(brg, el); o.dist = dist; o.az = brg; o.el = el;
    return o;
  }
  insertAfter('Space stations', { title: 'Rocket launches', render: (el) => {
    const d = loadingSection(el, 'launches', () => feed('launches', 30 * 60000)); if (!d) return;
    const list = d.launches.filter(l => Date.parse(l.net) > Date.now() - 3 * 3600000).slice(0, 10);
    if (!list.length) { el.innerHTML = '<p class="muted">No launches scheduled right now.</p>'; return; }
    el.innerHTML = `<p class="muted" style="margin:0 0 6px">The next launches anywhere on Earth. Times often slip, so check close to launch.</p><ul class="xlist">${list.map((l, i) => {
      const t = Date.parse(l.net), pt = padTarget(l), near = pt && pt.dist < 900;
      return `<li data-i="${i}"><div class="l"><b>${esc(l.mission || l.name)}</b><br><span class="muted">${esc(l.rocket || l.name.split('|')[0])} · ${esc((l.place || '').split(',').slice(-2).join(',').trim())}${near ? ' · <b style="color:var(--accent)">may be visible from you</b>' : ''}</span></div><span class="r">${until(t)}<br><span class="muted">${esc(l.status || '')}</span></span></li>`;
    }).join('')}</ul><p class="muted" style="font-size:11px">Launch data: The Space Devs (Launch Library 2)</p>`;
    el.querySelectorAll('li').forEach(li => li.onclick = () => { const l = list[+li.dataset.i]; SG.closePanels(); SG.openCard(padTarget(l) || { kind: 'launchpad', launch: l, name: l.pad, enu: [0, 0, 1] }); });
  } });
  SG.cards.launchpad = (o) => {
    const l = o.launch, t = Date.parse(l.net);
    const vis = o.dist < 300 ? 'You\'re close: you should see it rise if the sky is clear.' : o.dist < 900 ? 'It\'s far, but launches are often seen hundreds of kilometers away, especially just after sunset or before sunrise, when the rocket\'s plume catches sunlight.' : 'Too far to see from here: watch the webcast instead.';
    return {
      html: `<h2>${esc(l.mission || l.name)}</h2><div class="sub">${esc(l.rocket || '')}${l.provider ? ' · ' + esc(l.provider) : ''}</div>
      <div class="facts"><span>${fmtWhen(t)}</span><span>${until(t)}</span>${l.status ? `<span>${esc(l.statusName || l.status)}</span>` : ''}</div>
      <p><b>From:</b> ${esc(l.pad || '')}${l.place ? ', ' + esc(l.place) : ''}${isFinite(o.dist) ? ` · ${fmt(o.dist)} km from you, toward the ${SG.compass(o.az)}` : ''}</p>
      ${l.missionDesc ? `<p>${esc(l.missionDesc)}</p>` : ''}${l.orbit ? `<p class="muted">Headed to: ${esc(l.orbit)}</p>` : ''}
      ${isFinite(o.dist) ? `<p>${vis}</p>` : ''}
      <div class="cardActions">${isFinite(o.dist) ? '<button class="pill" data-pt>◎ Point toward the pad</button>' : ''}${l.video ? `<a class="pill" href="${esc(l.video)}" target="_blank" rel="noopener">▶ Webcast</a>` : ''}</div>`,
      bind: (el) => { const b = el.querySelector('[data-pt]'); if (b) b.onclick = () => SG.setTarget(o); }
    };
  };

  // =====================================================================
  // ASTEROIDS PASSING EARTH
  // =====================================================================
  function sizeOf(h) {
    // diameter from brightness, for typical albedos 0.25 (shiny) to 0.05 (dark)
    const d = (p) => 1329 / Math.sqrt(p) * Math.pow(10, -h / 5) * 1000; // m
    return [d(0.25), d(0.05)];
  }
  function sizeWord(m) {
    if (m < 4) return 'about the size of a car'; if (m < 12) return 'about the size of a school bus'; if (m < 25) return 'about the size of a house';
    if (m < 60) return 'about the size of an airliner'; if (m < 130) return 'about the size of a football field'; if (m < 400) return 'about the size of a stadium';
    if (m < 1200) return 'about the size of a small town'; return 'mountain-sized';
  }
  const neoWhen = (cd) => Date.parse(cd.replace(/(\d{4})-(\w{3})-(\d{2}) (\d{2}:\d{2})/, '$2 $3 $1 $4 UTC'));
  insertAfter('Comets, asteroids & interstellar visitors', { title: 'Asteroids passing Earth', render: (el) => {
    const d = loadingSection(el, 'neo', () => feed('neo', 6 * 3600000)); if (!d) return;
    const list = d.list.slice(0, 14);
    if (!list.length) { el.innerHTML = '<p class="muted">Nothing passing within 10 Moon-distances in the next two months.</p>'; return; }
    el.innerHTML = `<p class="muted" style="margin:0 0 6px">Space rocks passing within 10 times the Moon's distance in the next 60 days. None of them will hit us: NASA tracks them precisely.</p>
      <ul class="xlist">${list.map((a, i) => { const [lo, hi] = sizeOf(a.h), mid = Math.sqrt(lo * hi), ld = a.au / LD_AU;
        return `<li data-i="${i}"><div class="l"><b>${esc(a.name.replace(/^\(|\)$/g, ''))}</b><br><span class="muted">${fmt(lo)}–${fmt(hi)} m, ${sizeWord(mid)} · ${a.v.toFixed(1)} km/s</span></div><span class="r">${ld < 1 ? '<b style="color:var(--accent)">' + ld.toFixed(2) + '× Moon</b>' : ld.toFixed(1) + '× Moon'}<br><span class="muted">${new Date(neoWhen(a.cd)).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span></span></li>`; }).join('')}</ul>
      <p class="muted" style="font-size:11px">"× Moon" = how many times farther than the Moon it passes. Sizes are estimated from brightness. Data: NASA JPL CNEOS</p>`;
    el.querySelectorAll('li').forEach(li => li.onclick = () => {
      const a = list[+li.dataset.i], [lo, hi] = sizeOf(a.h), ld = a.au / LD_AU;
      SG.toast(`${a.name.replace(/^\(|\)$/g, '')} passes ${fmt(a.au * AU_KM)} km away (${ld.toFixed(1)}× the Moon's distance) on ${fmtWhen(neoWhen(a.cd))}, moving ${fmt(a.v * 3600)} km/h. It's roughly ${fmt(lo)}–${fmt(hi)} m across.`, 7000);
    });
  } });

  // =====================================================================
  // MARS: PERSEVERANCE'S LATEST PHOTO
  // =====================================================================
  SG.cardExtras.push((o) => {
    if (!(o.kind === 'planet' && o.name === 'Mars')) return null;
    return { block: true, html: '<div class="marsPic" data-mars></div>', bind: (el) => {
      const box = el.querySelector('[data-mars]'); if (!box) return;
      feed('mars', 3600000).then(m => {
        box.innerHTML = `<figure class="mp"><a href="${esc(m.link)}" target="_blank" rel="noopener"><img src="${esc(m.img)}" alt="Latest raw photo from the Perseverance rover" loading="lazy"></a>
          <figcaption>📷 Perseverance's latest photo from Mars · sol ${m.sol} (Mars day ${m.sol} of its mission)${m.camera ? ' · ' + esc(m.camera) : ''}. Taken ${new Date(m.taken).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}.</figcaption></figure>`;
      }).catch(() => {});
    } };
  });
})();

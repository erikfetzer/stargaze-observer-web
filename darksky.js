/* Stargaze — "How dark is my sky?": a star-count test (like the Globe at Night citizen-science project),
 * plus the nearest certified dark-sky places to drive to.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { state, esc } = SG;
  const DEG = Math.PI / 180;
  const KEY = 'stargaze-darksky';
  const LEVELS = [
    [2, 'Inner city', '8–9', 'Only the brightest stars and planets. Most of the Milky Way\'s stars are drowned out.'],
    [3, 'City', '7', 'Constellation outlines are just about there. Try a park away from streetlights.'],
    [4, 'Suburbs', '5–6', 'Most constellations are easy. The Milky Way is hidden or barely there.'],
    [5, 'Rural edge', '4', 'Lots of stars, and the Milky Way shows on good nights.'],
    [6, 'Dark country sky', '2–3', 'Wonderful! The Milky Way casts detail, and galaxies like Andromeda are visible by eye.'],
  ];
  // International Dark Sky Places and other famous dark spots (approximate locations)
  const PLACES = [
    ['Westcliffe & Silver Cliff, CO', 38.13, -105.47], ['Great Sand Dunes National Park, CO', 37.73, -105.51], ['Black Canyon of the Gunnison NP, CO', 38.57, -107.72],
    ['Mesa Verde National Park, CO', 37.18, -108.49], ['Dinosaur National Monument, CO/UT', 40.52, -108.97], ['Florissant Fossil Beds, CO', 38.91, -105.29],
    ['Jackson Lake State Park, CO', 40.38, -104.08], ['Crestone, CO', 37.99, -105.70], ['Ridgway State Park, CO', 38.22, -107.73], ['Norwood, CO', 38.13, -108.29],
    ['Arches National Park, UT', 38.73, -109.59], ['Canyonlands National Park, UT', 38.33, -109.88], ['Natural Bridges NM, UT', 37.60, -110.01], ['Bryce Canyon National Park, UT', 37.59, -112.19],
    ['Capitol Reef National Park, UT', 38.29, -111.26], ['Grand Canyon National Park, AZ', 36.06, -112.14], ['Flagstaff, AZ (first Dark Sky City)', 35.20, -111.65],
    ['Chaco Culture NHP, NM', 36.06, -107.96], ['Cosmic Campground, NM', 33.48, -108.92], ['Big Bend National Park, TX', 29.25, -103.25],
    ['Death Valley National Park, CA', 36.46, -116.87], ['Joshua Tree National Park, CA', 33.87, -115.90], ['Great Basin National Park, NV', 38.98, -114.30],
    ['Central Idaho Dark Sky Reserve, ID', 44.0, -114.9], ['Glacier National Park, MT', 48.70, -113.72], ['Theodore Roosevelt NP, ND', 46.97, -103.54],
    ['Badlands National Park, SD', 43.85, -102.34], ['Headlands, MI', 45.77, -84.78], ['Cherry Springs State Park, PA', 41.66, -77.82],
    ['Acadia National Park, ME', 44.34, -68.27], ['Big Cypress National Preserve, FL', 25.86, -81.03], ['Mont-Mégantic, QC', 45.46, -71.15],
    ['Jasper National Park, AB', 52.87, -118.08], ['Mauna Kea, HI', 19.82, -155.47],
    ['Atacama Desert, Chile', -24.63, -70.40], ['Aoraki Mackenzie, New Zealand', -43.98, 170.46], ['Warrumbungle National Park, Australia', -31.28, 149.0],
    ['NamibRand Nature Reserve, Namibia', -25.0, 16.0], ['Exmoor National Park, UK', 51.14, -3.64], ['Galloway Forest Park, Scotland', 55.10, -4.49],
    ['Kerry Dark Sky Reserve, Ireland', 51.85, -10.2], ['Pic du Midi, France', 42.94, 0.14], ['Westhavelland, Germany', 52.70, 12.30], ['La Palma, Canary Islands', 28.76, -17.89],
    ['Alqueva, Portugal', 38.30, -7.40], ['Iriomote-Ishigaki, Japan', 24.33, 123.83], ['Aoraki / Lake Tekapo, NZ', -44.0, 170.48], ['Wadi Rum, Jordan', 29.58, 35.42],
  ];
  function dist(lat, lon) { const p1 = state.lat * DEG, p2 = lat * DEG, dl = (lon - state.lon) * DEG; return Math.acos(Math.max(-1, Math.min(1, Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl)))) * 6371; }
  let result = null; try { result = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}

  function pickConstellation() {
    const choices = ['Ori', 'Cyg', 'UMa', 'Cas', 'Leo', 'Sco', 'Peg', 'Cru'];
    const night = SG.sunAlt() < -6;
    let best = null, bestAlt = -90;
    for (const id of choices) { const c = SG.conLabels.find(x => x.id === id); if (!c) continue; const a = SG.enuToAzAlt(c.enu).alt; if (a > bestAlt) { bestAlt = a; best = c; } }
    return (night && bestAlt > 20) ? best : (SG.conLabels.find(x => x.id === 'Ori') || best);
  }
  function drawPanel(cv, con, limit) {
    const W = cv.width, H = cv.height, ctx = cv.getContext('2d');
    ctx.fillStyle = ['#2a2b3a', '#1c1d2b', '#121424', '#0b0d1a', '#05060d'][limit - 2]; ctx.fillRect(0, 0, W, H);
    const c = con.eqj, F = W / 2 / Math.tan(17 * DEG);
    const up0 = [0, 0, 1], r = SG.norm(SG.cross(up0, c)), u = SG.cross(c, r);
    for (const s of SG.stars) {
      if (s.mag > limit) continue;
      const z = SG.dot(s.eqj, c); if (z < 0.9) continue;
      const x = W / 2 - F * SG.dot(s.eqj, r) / z, y = H / 2 - F * SG.dot(s.eqj, u) / z;
      if (x < 0 || x > W || y < 0 || y > H) continue;
      ctx.fillStyle = '#fff'; ctx.globalAlpha = Math.min(1, 0.5 + (limit - s.mag) * 0.3);
      ctx.beginPath(); ctx.arc(x, y, Math.max(1.4, (limit + 1.6 - s.mag) * 1.5), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const insertAfter = (title, sec) => { const i = SG.explore.findIndex(s => s.title === title); SG.explore.splice(i >= 0 ? i + 1 : SG.explore.length, 0, sec); };
  insertAfter('My stargazing log', { title: 'How dark is my sky?', render: (el) => {
    const con = pickConstellation();
    const near = PLACES.map(([n, lat, lon]) => ({ n, d: dist(lat, lon) })).sort((a, b) => a.d - b.d).slice(0, 5);
    const lv = result && LEVELS.find(l => l[0] === result.limit);
    el.innerHTML = `${lv ? `<div class="aur aur2"><b>Your sky${result.place ? ' at ' + esc(result.place) : ''}: ${lv[1]}</b> (Bortle ${lv[2]}). ${esc(lv[3])}</div>` : ''}
      <p class="muted" style="margin:6px 0">Go outside, let your eyes adjust for 10 minutes, and find <b>${esc(con.name)}</b>${SG.sunAlt() < -6 ? '' : ' (best tried at night)'}. Which picture looks most like your sky? <a href="#" data-find>Show me ${esc(con.name)}</a></p>
      <div class="lmgrid">${LEVELS.map(([lim, name], i) => `<button class="lm${result && result.limit === lim ? ' on' : ''}" data-l="${lim}"><canvas width="280" height="280"></canvas><span>${String.fromCharCode(65 + i)} · ${esc(name)}</span></button>`).join('')}</div>
      <h4>Darker skies near you</h4><ul class="xlist">${near.map(p => `<li><div class="l"><b>${esc(p.n)}</b></div><span class="r">${Math.round(p.d).toLocaleString()} km <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.n)}" target="_blank" rel="noopener">map</a></span></li>`).join('')}</ul>
      <p class="muted" style="font-size:11px">Light pollution hides most stars from most people on Earth. Many places in this list are International Dark Sky Places. The star test is the same idea as the Globe at Night project, where you can report your sky for science: globeatnight.org</p>`;
    el.querySelectorAll('.lm').forEach(b => { drawPanel(b.querySelector('canvas'), con, +b.dataset.l); b.onclick = () => {
      result = { limit: +b.dataset.l, place: state.locLabel || '', t: Date.now() }; try { localStorage.setItem(KEY, JSON.stringify(result)); } catch (e) {}
      SG.renderExplore();
    }; });
    const f = el.querySelector('[data-find]'); if (f) f.onclick = (e) => { e.preventDefault(); SG.closePanels(); SG.setTarget(con); };
  } });
})();

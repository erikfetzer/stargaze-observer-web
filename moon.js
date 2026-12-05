/* Stargaze — the Moon up close: real maria, famous craters, and every landing site
 * (Apollo, Luna, Chang'e, Chandrayaan, Intuitive Machines…), placed on the Moon's disk as it's actually tilted in your sky.
 * Shown when you zoom in on the Moon. Libration (the Moon's slight wobble) is ignored, so positions can be off by a few degrees.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { state, esc } = SG;
  const DEG = Math.PI / 180, AU_KM = 149597870.7;
  // [name, lat, lon(east+), radius in degrees of arc on the Moon]
  const MARIA = [['Sea of Tranquility', 8.5, 31.4, 11], ['Sea of Serenity', 28, 17.5, 9], ['Sea of Rains', 32.8, -15.6, 15], ['Sea of Crises', 17, 59.1, 7],
    ['Ocean of Storms', 18.4, -57.4, 20], ['Sea of Clouds', -21.3, -16.6, 9], ['Sea of Fertility', -7.8, 51.3, 8], ['Sea of Nectar', -15.2, 35.2, 5], ['Sea of Moisture', -24.5, -38.6, 5], ['Sea of Cold', 56, 1.4, 12]];
  const CRATERS = [['Tycho', -43.3, -11.2], ['Copernicus', 9.6, -20.1], ['Kepler', 8.1, -38], ['Plato', 51.6, -9.4], ['Aristarchus', 23.7, -47.4], ['Clavius', -58.4, -14.4]];
  const SITES = [
    ['Apollo 11', 0.674, 23.473, 1969, 'First people on the Moon: Neil Armstrong and Buzz Aldrin, July 20, 1969.'],
    ['Apollo 12', -3.012, -23.422, 1969, 'Landed right next to the robot Surveyor 3, and brought pieces of it home.'],
    ['Apollo 14', -3.645, -17.471, 1971, 'Alan Shepard hit two golf balls here.'],
    ['Apollo 15', 26.132, 3.634, 1971, 'First lunar rover drive, in the mountains by Hadley Rille.'],
    ['Apollo 16', -8.973, 15.5, 1972, 'The only landing in the bright highlands.'],
    ['Apollo 17', 20.191, 30.772, 1972, 'The last people on the Moon (so far): December 1972.'],
    ['Luna 9', 7.08, -64.37, 1966, 'First soft landing on the Moon, and the first photos from its surface (Soviet Union).'],
    ['Lunokhod 1', 38.32, -35, 1970, 'The first robot rover on another world (Soviet Union).'],
    ['Chang\'e 3', 44.12, -19.51, 2013, 'China\'s first lander, with the Yutu ("Jade Rabbit") rover.'],
    ['Chang\'e 5', 43.06, -51.92, 2020, 'Brought home Moon rocks in 2020, the first in 44 years.'],
    ['Chandrayaan-3', -69.37, 32.32, 2023, 'India\'s lander: the first near the Moon\'s south pole.'],
    ['Odysseus', -80.13, 1.44, 2024, 'The first private company to land on the Moon (Intuitive Machines), tipped on its side.'],
    ['Blue Ghost', 18.56, 61.81, 2025, 'Firefly\'s lander: a perfect touchdown in the Sea of Crises, March 2025.'],
  ].map(([name, lat, lon, year, text]) => ({ kind: 'moonsite', name, lat, lon, year, text }));
  const POLE = SG.radecToEqj(269.9949, 66.5392); // the Moon's north pole (approx.)
  const poleEnu = [0, 0, 0];
  SG.onSky.push((toEnu) => toEnu(POLE, poleEnu));

  function frame() {
    const moon = SG.planets.find(p => p.name === 'Moon'); if (!moon || !moon.distAu) return null;
    const { F } = SG.size(), r = Math.atan(1737.4 / (moon.distAu * AU_KM)) * F;
    if (r < 45) return null;
    const c = SG.project(moon.enu); if (!SG.onScreen(c, r)) return null;
    // screen direction of the Moon's north, from a point a little toward the pole
    const d = SG.dot(poleEnu, moon.enu), t = [poleEnu[0] - moon.enu[0] * d, poleEnu[1] - moon.enu[1] * d, poleEnu[2] - moon.enu[2] * d];
    const l = Math.hypot(t[0], t[1], t[2]) || 1, e = 0.003;
    const q = SG.project(SG.norm([moon.enu[0] + t[0] / l * e, moon.enu[1] + t[1] / l * e, moon.enu[2] + t[2] / l * e]));
    if (!q) return null;
    const an = Math.atan2(q[1] - c[1], q[0] - c[0]);
    const up = [Math.cos(an), Math.sin(an)], east = [Math.cos(an + Math.PI / 2), Math.sin(an + Math.PI / 2)]; // lunar east shows on the sky's west side
    const at = (lat, lon) => { const x = Math.cos(lat * DEG) * Math.sin(lon * DEG), y = Math.sin(lat * DEG); return [c[0] + r * (x * east[0] + y * up[0]), c[1] + r * (x * east[1] + y * up[1])]; };
    return { c, r, at, moon };
  }
  // maria go in the back layer so the phase shading (drawn with the planets) still darkens them
  SG.drawFront.push((ctx) => {
    if (!state.layers.labels) return;
    const f = frame(); if (!f) return;
    const { c, r, at } = f;
    ctx.save();
    ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, 7); ctx.clip();
    ctx.fillStyle = 'rgba(20, 22, 30, 0.22)';
    for (const [, lat, lon, rad] of MARIA) { const p = at(lat, lon), rr = r * Math.sin(rad * DEG); ctx.beginPath(); ctx.ellipse(p[0], p[1], rr * Math.max(0.35, Math.cos(lon * DEG)), rr, Math.atan2(at(lat, lon + 1)[1] - p[1], at(lat, lon + 1)[0] - p[0]), 0, 7); ctx.fill(); }
    ctx.restore();
    ctx.save(); ctx.font = `${r > 160 ? 12 : 10}px -apple-system, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (r > 110) { ctx.fillStyle = 'rgba(200, 210, 230, 0.75)'; for (const [n, lat, lon] of MARIA) { const p = at(lat, lon); ctx.fillText(n, p[0], p[1]); } }
    if (r > 180) { ctx.fillStyle = 'rgba(230, 220, 200, 0.7)'; for (const [n, lat, lon] of CRATERS) { const p = at(lat, lon); ctx.beginPath(); ctx.arc(p[0], p[1], 2, 0, 7); ctx.fill(); ctx.fillText(n, p[0], p[1] + 10); } }
    ctx.textAlign = 'left';
    for (const s of SITES) {
      const p = at(s.lat, s.lon); s.px = p;
      const apollo = s.name.startsWith('Apollo');
      ctx.fillStyle = apollo ? '#ffcf6e' : '#ff9fd0';
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 9); ctx.lineTo(p[0] + 6, p[1] - 7); ctx.lineTo(p[0], p[1] - 5); ctx.fill(); // little flag
      ctx.fillRect(p[0] - 0.5, p[1] - 9, 1, 9);
      if (r > 70 && (apollo || r > 130)) { ctx.fillStyle = apollo ? 'rgba(255, 215, 130, 0.95)' : 'rgba(255, 180, 220, 0.9)'; ctx.fillText(s.name, p[0] + 8, p[1] - 6); }
      SG.addVisible(s, p[0], p[1] - 5, 3);
    }
    ctx.restore();
  });
  SG.cards.moonsite = (s) => ({
    html: `<h2>🚩 ${esc(s.name)}</h2><div class="sub">Landed ${s.year} · ${Math.abs(s.lat).toFixed(1)}° ${s.lat >= 0 ? 'N' : 'S'}, ${Math.abs(s.lon).toFixed(1)}° ${s.lon >= 0 ? 'E' : 'W'} on the Moon</div>
      <p>${esc(s.text)}</p><p class="muted">No telescope on Earth can see what was left behind; the smallest things it could make out are about a kilometer across. But NASA's Lunar Reconnaissance Orbiter has photographed several landing sites from orbit, even the astronauts' footpaths.</p>
      <div class="cardActions"><a class="pill" href="https://en.wikipedia.org/wiki/${encodeURIComponent(s.name.replace(/ /g, '_'))}" target="_blank" rel="noopener">Wikipedia</a></div>`,
  });
  SITES.forEach(s => SG.addSearch(s, [s.name], 'Moon landing site', 1));
  SG.cardTargets.push((o) => o.kind === 'moonsite' ? SG.planets.find(p => p.name === 'Moon') : undefined);
})();

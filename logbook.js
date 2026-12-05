/* Stargaze — your stargazing log and badges. "✓ I saw it" on any card; everything stays on this phone. */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { state, esc } = SG;
  const KEY = 'stargaze-log';
  let log = []; try { log = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) {} };
  const keyOf = (o) => {
    if (!o) return null;
    if (o.kind === 'planet') return 'planet:' + o.name;
    if (o.kind === 'star') return o.name || o.desig ? 'star:' + (o.name || o.desig) : null;
    if (o.kind === 'dso') return 'dso:' + o.id;
    if (o.kind === 'con') return 'con:' + o.id;
    if (o.kind === 'sat') return 'sat:' + o.id;
    if (o.kind === 'satx') return (/starlink/i.test(o.name) ? 'starlink:' : 'satx:') + o.id;
    if (o.kind === 'plane') return 'plane:' + o.hex;
    if (o.kind === 'radiant') return 'shower:' + (o.id || o.name);
    if (o.kind === 'exohost') return 'exo:' + o.name;
    if (o.kind === 'probe') return 'probe:' + o.id;
    if (o.kind === 'moonsite') return 'moonsite:' + o.name;
    return null;
  };
  const has = (k) => log.some(e => e.k === k);
  const count = (prefix, f) => log.filter(e => e.k.startsWith(prefix) && (!f || f(e))).length;
  const ZODIAC = ['Ari', 'Tau', 'Gem', 'Cnc', 'Leo', 'Vir', 'Lib', 'Sco', 'Sgr', 'Cap', 'Aqr', 'Psc'];
  const PLANETS5 = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  const BADGES = [
    ['🌟', 'First light', 'Log your first sighting', () => [Math.min(1, log.length), 1]],
    ['🌙', 'Moon watcher', 'See the Moon', () => [+has('planet:Moon'), 1]],
    ['🪐', 'Planet hunter', 'All 5 planets you can see without a telescope', () => [PLANETS5.filter(p => has('planet:' + p)).length, 5]],
    ['🔭', 'Outer limits', 'Spot Uranus or Neptune (binoculars help)', () => [Math.min(1, +has('planet:Uranus') + +has('planet:Neptune')), 1]],
    ['🛰️', 'Station spotter', 'See the ISS or Tiangong fly over', () => [Math.min(1, count('sat:')), 1]],
    ['🚂', 'Starlink train', 'Spot a Starlink satellite', () => [Math.min(1, count('starlink:')), 1]],
    ['✈️', 'Not a star!', 'Identify a plane', () => [Math.min(1, count('plane:')), 1]],
    ['☄️', 'Shooting star', 'Watch a meteor shower', () => [Math.min(1, count('shower:')), 1]],
    ['🌌', 'Deep-sky diver', 'See a galaxy, nebula or cluster', () => [Math.min(1, count('dso:')), 1]],
    ['🏃', 'Messier marathon', '10 Messier objects', () => [Math.min(10, count('dso:M')), 10]],
    ['⭐', 'Star collector', '20 named stars', () => [Math.min(20, count('star:')), 20]],
    ['🗺️', 'Constellation collector', '10 constellations', () => [Math.min(10, count('con:')), 10]],
    ['♈', 'Around the zodiac', 'All 12 zodiac constellations', () => [ZODIAC.filter(z => has('con:' + z)).length, 12]],
    ['🦉', 'Night owl', 'Log something after midnight', () => [Math.min(1, log.filter(e => { const h = new Date(e.t).getHours(); return h >= 0 && h < 5; }).length), 1]],
    ['🌍', 'World traveler', 'Log sightings from 2 places 100+ km apart', () => [(() => { for (const a of log) for (const b of log) if (a.lat != null && b.lat != null && Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180)) > 0.9) return 1; return 0; })(), 1]],
    ['🪐', 'Alien worlds', 'See a star that has planets', () => [Math.min(1, count('exo:') + log.filter(e => e.exo).length), 1]],
  ];
  const earned = () => BADGES.filter(b => { const [n, of] = b[3](); return n >= of; }).map(b => b[1]);
  function toggle(o) {
    const k = keyOf(o); if (!k) return false;
    const before = earned();
    if (has(k)) { log = log.filter(e => e.k !== k); save(); return false; }
    log.unshift({ k, name: SG.displayName ? SG.displayName(o) : o.name, t: Date.now(), lat: +state.lat.toFixed(2), lon: +state.lon.toFixed(2), place: state.locLabel || '', exo: !!(o.kind === 'star' && SG.exoHostOf && SG.exoHostOf(o)) });
    save();
    const fresh = earned().filter(b => !before.includes(b));
    if (fresh.length) { const b = BADGES.find(x => x[1] === fresh[0]); SG.toast(`${b[0]} Badge earned: ${b[1]}!`, 3500); }
    else SG.toast('✓ Added to your stargazing log', 1500);
    return true;
  }
  SG.cardExtras.push((o) => {
    const k = keyOf(o); if (!k) return null;
    return { html: `<button class="pill${has(k) ? ' on' : ''}" data-saw>${has(k) ? '✓ Seen' : '👁 I saw it'}</button>`, bind: (el) => {
      const b = el.querySelector('[data-saw]'); if (b) b.onclick = () => { const on = toggle(o); b.classList.toggle('on', on); b.textContent = on ? '✓ Seen' : '👁 I saw it'; };
    } };
  });
  const insertAfter = (title, sec) => { const i = SG.explore.findIndex(s => s.title === title); SG.explore.splice(i >= 0 ? i + 1 : SG.explore.length, 0, sec); };
  insertAfter('For you', { title: 'My stargazing log', render: (el) => {
    const got = earned();
    el.innerHTML = `<p class="muted" style="margin:0 0 6px">Tap <b>👁 I saw it</b> on anything you spot for real. It's all kept on this phone.</p>
      <div class="badges">${BADGES.map(([e, n, d, f]) => { const [a, of] = f(); const ok = a >= of; return `<div class="badge${ok ? ' got' : ''}" title="${esc(d)}"><span class="be">${e}</span><b>${esc(n)}</b><span class="muted">${ok ? 'Earned!' : of > 1 ? `${a} of ${of}` : esc(d)}</span></div>`; }).join('')}</div>
      <p class="muted">${got.length} of ${BADGES.length} badges · ${log.length} sighting${log.length === 1 ? '' : 's'}</p>
      ${log.length ? `<ul class="xlist">${log.slice(0, 25).map(e => `<li><div class="l"><b>${esc(e.name || e.k)}</b><br><span class="muted">${new Date(e.t).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}${e.place ? ' · ' + esc(e.place) : ''}</span></div></li>`).join('')}</ul>` : ''}`;
  } });
})();

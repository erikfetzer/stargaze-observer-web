/* Stargaze — Latest discoveries.
 * Newest press releases from ESO, Hubble, Webb, NOIRLab and NASA (JPL & Science), filtered to space discoveries,
 * plus planets around other stars confirmed in the last two months (NASA Exoplanet Archive).
 * Each story links to its source; if a headline names something in our sky (M87, Vega, Jupiter…), there's a button to find it.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const { state, esc } = SG;
  const $ = (id) => document.getElementById(id);
  const PC_LY = 3.26156;
  let data = null, status = 'idle', showAll = false;
  const rerender = () => { if ($('explorePanel') && $('explorePanel').classList.contains('open')) SG.renderExplore(); };
  function load() {
    if (status !== 'idle') return; status = 'loading';
    SG.liveFeed('news', 3 * 3600000, '&v=4').then(d => { data = d; status = 'ok'; prepPlanets(); rerender(); }, () => { status = 'error'; rerender(); });
  }
  // new planets get sky positions so you can point at their stars
  const pts = [];
  SG.onSky.push((toEnu) => { for (const h of pts) toEnu(h.eqj, h.enu); });
  let hosts = [];
  function prepPlanets() {
    const by = {};
    for (const p of data.planets || []) {
      if (!isFinite(p.ra) || !isFinite(p.dec)) continue;
      const h = by[p.hostname] || (by[p.hostname] = { kind: 'exohost', name: p.hostname, ra: p.ra, dec: p.dec, dist: p.sy_dist, vmag: null, planets: [], eqj: SG.radecToEqj(p.ra, p.dec), enu: [0, 0, 0], fresh: true });
      h.planets.push(p); h.temperate = h.planets.filter(q => q.pl_eqt >= 175 && q.pl_eqt <= 320 && q.pl_rade > 0 && q.pl_rade < 2.5);
    }
    hosts = Object.values(by).sort((a, b) => (a.dist || 9e9) - (b.dist || 9e9));
    pts.length = 0; pts.push(...hosts); SG.updateSky();
  }
  const ago = (ms) => {
    const d = Math.floor((Date.now() - ms) / 86400000);
    return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} week${Math.round(d / 7) > 1 ? 's' : ''} ago` : new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  };
  const i = SG.explore.findIndex(s => s.title === 'Tonight');
  SG.explore.splice(i >= 0 ? i + 1 : 0, 0, { title: 'Latest discoveries', render: (el) => {
    load();
    if (status === 'loading' || status === 'idle') { el.innerHTML = '<p class="muted">Checking the observatories for news…</p>'; return; }
    if (status === 'error' || !data) { el.innerHTML = '<p class="muted">Couldn\'t load the news right now (offline?).</p>'; return; }
    const items = showAll ? data.items : data.items.slice(0, 8);
    const finds = items.map(n => SG.objectsIn ? SG.objectsIn(n.title + ' ' + (n.summary || '')) : []);
    const np = hosts.length, nPlanets = (data.planets || []).length;
    el.innerHTML = `<p class="muted" style="margin:0 0 8px">Fresh from the world's big observatories and space agencies. Tap a story to read it on their site.</p>
      <ul class="news">${items.map((n, k) => `<li>
        <a class="nw" href="${esc(n.link)}" target="_blank" rel="noopener">${n.img ? `<img src="${esc(n.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="noimg" aria-hidden="true">✦</span>'}
          <span class="nt"><b>${esc(n.title)}</b>${n.summary ? `<span class="ns">${esc(n.summary)}</span>` : ''}<span class="muted">${esc(n.source)} · ${ago(n.date)}</span></span></a>
        ${finds[k].length ? `<div class="nfind">${finds[k].map((o, j) => `<button class="pill" data-k="${k}" data-j="${j}">◎ Find ${esc(SG.displayName(o))}</button>`).join('')}</div>` : ''}
      </li>`).join('')}</ul>
      ${data.items.length > 8 ? `<button class="pill" data-more>${showAll ? 'Show fewer' : `Show ${data.items.length - 8} more`}</button>` : ''}
      ${nPlanets ? `<h4>New worlds: ${nPlanets} planet${nPlanets > 1 ? 's' : ''} announced in the last two months</h4>
        <ul class="xlist">${hosts.slice(0, 8).map((h, k) => { const alt = SG.enuToAzAlt(h.enu).alt; const ly = h.dist ? h.dist * PC_LY : null;
          return `<li data-h="${k}"><div class="l"><b>${esc(h.planets.map(p => p.pl_name).join(', '))}</b><br><span class="muted">${ly ? (ly < 100 ? ly.toFixed(1) : Math.round(ly).toLocaleString()) + ' light-years' : 'distance unknown'}${h.planets[0].discoverymethod ? ' · ' + esc(h.planets[0].discoverymethod.toLowerCase()) : ''}${h.temperate.length ? ' · <b style="color:#7fe0a0">maybe habitable</b>' : ''}</span></div><span class="r">${alt > 0 ? Math.round(alt) + '° up' : 'below horizon'}</span></li>`; }).join('')}</ul>
        <p class="muted" style="font-size:11px">Planets: NASA Exoplanet Archive. Most of these stars are far too faint to see, but you can point right at where they are.</p>` : ''}
      <p class="muted" style="font-size:11px">News: ESO, ESA/Hubble, ESA/Webb, NASA, NOIRLab, NRAO, ALMA, AAS Nova, the SETI Institute and the Royal Astronomical Society. Headlines and summaries belong to them.</p>`;
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const o = finds[+b.dataset.k][+b.dataset.j]; SG.closePanels(); SG.setTarget(o); SG.openCard(o); });
    const more = el.querySelector('[data-more]'); if (more) more.onclick = () => { showAll = !showAll; SG.renderExplore(); };
    el.querySelectorAll('[data-h]').forEach(li => li.onclick = () => { const h = hosts[+li.dataset.h]; SG.closePanels(); SG.setTarget(h); SG.openCard(h); });
  } });
})();

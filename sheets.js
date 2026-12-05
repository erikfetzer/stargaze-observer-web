/* Stargaze — swipe down to close. Every bottom sheet (Find, Explore, Layers, Time, Share, About) and the info card
 * gets a grab handle, and can be dragged down and flicked away. Tapping outside and the ✕ still work.
 * The drag only starts when the sheet is scrolled to the top (or you grab the handle), so scrolling inside never closes it.
 */
(() => {
  'use strict';
  const SG = window.SG; if (!SG) return;
  const sheets = [...document.querySelectorAll('.panel'), document.getElementById('card')].filter(Boolean);
  const isCard = (el) => el.id === 'card';
  const base = (el) => isCard(el) ? 'translate(-50%, 0)' : 'translateX(-50%)';
  const close = (el) => { if (isCard(el)) SG.closeCard(); else SG.closePanels(); };

  for (const el of sheets) {
    const h = document.createElement('div'); h.className = 'grab'; h.setAttribute('aria-hidden', 'true');
    el.insertBefore(h, el.firstChild);
    let y0 = 0, x0 = 0, t0 = 0, dy = 0, mode = null, lastY = 0, lastT = 0, v = 0, fromHandle = false;
    el.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { mode = 'no'; return; }
      const t = e.touches[0]; y0 = lastY = t.clientY; x0 = t.clientX; t0 = lastT = performance.now(); dy = 0; v = 0;
      fromHandle = h.contains(e.target) || (t.clientY - el.getBoundingClientRect().top) < 28;
      // never hijack sliders, text boxes or sideways-scrolling rows
      const tag = e.target.closest('input, textarea, select, .sc-surveys, .kpbars, [data-noswipe]');
      mode = tag ? 'no' : null;
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (mode === 'no' || mode === 'scroll') return;
      const t = e.touches[0], ddy = t.clientY - y0, ddx = t.clientX - x0;
      if (mode === null) {
        if (Math.abs(ddy) < 8 && Math.abs(ddx) < 8) return;
        // drag only if pulling down, mostly vertically, from the top of the sheet's scroll (or the handle)
        mode = (ddy > 0 && Math.abs(ddy) > Math.abs(ddx) * 1.2 && (el.scrollTop <= 0 || fromHandle)) ? 'drag' : 'scroll';
        if (mode !== 'drag') return;
        el.style.transition = 'none';
      }
      e.preventDefault();
      dy = Math.max(0, ddy);
      const now = performance.now(); v = (t.clientY - lastY) / Math.max(1, now - lastT); lastY = t.clientY; lastT = now;
      el.style.transform = `${base(el)} translateY(${dy}px)`;
      el.style.opacity = String(Math.max(0.35, 1 - dy / (el.offsetHeight * 1.4)));
    }, { passive: false });
    const end = () => {
      if (mode !== 'drag') { mode = null; return; }
      mode = null;
      el.style.transition = 'transform .22s ease-out, opacity .22s ease-out';
      if (dy > Math.min(120, el.offsetHeight * 0.3) || v > 0.6) {
        el.style.transform = `${base(el)} translateY(${el.offsetHeight + 40}px)`; el.style.opacity = '0';
        setTimeout(() => { close(el); el.style.transition = 'none'; el.style.transform = ''; el.style.opacity = ''; requestAnimationFrame(() => { el.style.transition = ''; }); }, 200);
      } else {
        el.style.transform = ''; el.style.opacity = '';
        setTimeout(() => { el.style.transition = ''; }, 230);
      }
    };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }
  // ---------- Back button / gesture closes what's open (Android back, browser back) ----------
  // While anything is open we keep one extra history entry; pressing Back pops it and closes the top thing
  // instead of leaving the app. The page's URL (and any share link in it) is never changed.
  const $ = (id) => document.getElementById(id);
  const isOpen = (id) => { const e = $(id); return !!e && e.classList.contains('open'); };
  const anyOpen = () => isOpen('card') || isOpen('tour') || isOpen('scope') || (SG.journeyActive && SG.journeyActive()) || sheets.some(el => !isCard(el) && el.classList.contains('open'));
  function closeTop() {
    if (isOpen('card')) SG.closeCard();
    else if (isOpen('scope')) $('scope').classList.remove('open');
    else if (isOpen('tour')) $('tour').classList.remove('open');
    else if (SG.journeyActive && SG.journeyActive()) SG.stopJourney();
    else SG.closePanels();
  }
  let pushed = false, ignorePop = false;
  function sync() {
    const open = anyOpen();
    if (open && !pushed) { history.pushState({ stargazeSheet: 1 }, ''); pushed = true; }
    else if (!open && pushed) { pushed = false; ignorePop = true; history.back(); }
  }
  window.addEventListener('popstate', () => {
    if (ignorePop) { ignorePop = false; return; }
    if (!pushed) return;
    pushed = false; closeTop();
    setTimeout(sync, 0); // something else still open (e.g. a sheet under the card): keep Back working for it
  });
  const mo = new MutationObserver(() => sync());
  const watch = () => ['card', 'tour', 'scope', 'jbar'].map($).concat(sheets).filter(Boolean).forEach(el => { if (!el.dataset.sgWatch) { el.dataset.sgWatch = '1'; mo.observe(el, { attributes: true, attributeFilter: ['class'] }); } });
  watch(); setInterval(watch, 2000); // tour / telescope / journey bar are created later

  // Escape closes the card first, then any open sheet
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || (SG.journeyActive && SG.journeyActive())) return;
    const card = document.getElementById('card');
    if (card && card.classList.contains('open')) SG.closeCard(); else SG.closePanels();
  });
})();
